#!/usr/bin/env python3
"""Assemble the demo video from real window captures, narration and caption bands.

Usage: python3 -I scripts/video/assemble.py <build-dir> <out.mp4>

Reads media/scenes.json. Each scene shows its frames (window captures of the app, title
bar cropped, optional masks) in order, timed by weight across the scene's narration.
<build-dir> holds the narration (scene-01.0.mp3, ...) from narrate.sh; caption bands and
the end card are rendered there with caption.swift. Output: 1920x1080 H.264/AAC MP4.
"""
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
MEDIA = ROOT / "media"
W, H, FPS = 1920, 1080, 30
APP_H = 900  # the app picture sits above a 180 px caption band
LEAD, GAP, TAIL = 0.4, 0.35, 0.8
BG = "0xF4F5F7"


def run(*cmd: str) -> None:
    subprocess.run(cmd, check=True)


def duration(path: pathlib.Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
                         check=True, capture_output=True, text=True).stdout
    return float(json.loads(out)["format"]["duration"])


def size(path: pathlib.Path) -> tuple[int, int]:
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                          "-of", "csv=p=0", str(path)], check=True, capture_output=True, text=True).stdout
    w, h = out.strip().split(",")
    return int(w), int(h)


def frame_filter(src: pathlib.Path, masks: list[list[float]], box: list[float] | None) -> str:
    """Crop the window title bar, paint masks white, outline the clicked control, fit into the app area."""
    w, h = size(src)
    top = round(h * 0.03)
    f = [f"crop={w}:{h - top}:0:{top}"]
    for x, y, mw, mh in masks:
        f.append(f"drawbox=x={round(x * w)}:y={round(y * h) - top}:w={round(mw * w)}:h={round(mh * h)}:color=white:t=fill")
    if box:
        x, y, bw, bh = box
        f.append(f"drawbox=x={round(x * w)}:y={round(y * h) - top}:w={round(bw * w)}:h={round(bh * h)}:color=0xE2483D:t={max(4, w // 400)}")
    f.append(f"scale=-2:{APP_H}:flags=lanczos")
    f.append(f"pad={W}:{H}:(ow-iw)/2:0:color={BG}")
    return ",".join(f)


def frame_starts(frames: list[dict], line_starts: list[float], total: float) -> list[float]:
    """Start time of each frame (plus the scene end). A frame with "at": [line, offset] starts
    that many seconds into that narration line, so the picture changes with the words;
    otherwise frames share the scene by weight "w"."""
    if all("at" in f for f in frames[1:]):
        starts = [0.0] + [line_starts[f["at"][0]] + f["at"][1] for f in frames[1:]]
    else:
        weight = sum(f["w"] for f in frames)
        starts, t = [], 0.0
        for f in frames:
            starts.append(t)
            t += total * f["w"] / weight
    return starts + [total]


def build_scene(scene: dict, build: pathlib.Path, out: pathlib.Path) -> float:
    sid = scene["id"]
    lines = [build / f"{sid}.{i}.mp3" for i in range(len(scene["lines"]))]
    lens = [duration(p) for p in lines]
    total = LEAD + sum(lens) + GAP * (len(lens) - 1) + TAIL

    line_starts, t = [], LEAD
    for d in lens:
        line_starts.append(t)
        t += d + GAP

    # Captions: one band per line, shown from its start until the next line starts.
    cues, t = [], LEAD
    for i, (text, d) in enumerate(zip(scene["lines"], lens)):
        band = build / f"{sid}.{i}.png"
        run("swift", str(ROOT / "scripts/video/caption.swift"), "band", text, str(band))
        end = t + d + (GAP if i < len(lens) - 1 else TAIL)
        cues.append((band, t, end))
        t += d + GAP

    inputs: list[str] = []
    graph: list[str] = []
    if "card" in scene:
        card = build / f"{sid}.card.png"
        run("swift", str(ROOT / "scripts/video/caption.swift"), "card", *scene["card"], str(card))
        inputs += ["-loop", "1", "-t", f"{total:.3f}", "-i", str(card)]
        graph.append(f"[0]fps={FPS},format=yuv420p[base]")
        cues = []
        n = 1
    else:
        frames = scene["frames"]
        starts = frame_starts(frames, line_starts, total)
        for i, fr in enumerate(frames):
            src = MEDIA / fr["src"]
            d = starts[i + 1] - starts[i]
            inputs += ["-loop", "1", "-t", f"{d:.3f}", "-i", str(src)]
            graph.append(f"[{i}]{frame_filter(src, fr.get('mask', []), fr.get('box'))},fps={FPS},format=yuv420p,setsar=1[f{i}]")
        graph.append("".join(f"[f{i}]" for i in range(len(frames))) + f"concat=n={len(frames)}:v=1:a=0[base]")
        n = len(frames)
    last = "base"
    for j, (band, start, end) in enumerate(cues):
        inputs += ["-loop", "1", "-t", f"{total:.3f}", "-i", str(band)]
        graph.append(f"[{last}][{n + j}]overlay=0:{APP_H}:enable='between(t,{start:.3f},{end:.3f})'[v{j}]")
        last = f"v{j}"
    # Narration: lead-in silence, lines with gaps.
    a0 = n + len(cues)
    delays, t = [], LEAD
    for i, p in enumerate(lines):
        inputs += ["-i", str(p)]
        ms = round(t * 1000)
        graph.append(f"[{a0 + i}]aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms}[a{i}]")
        delays.append(f"[a{i}]")
        t += lens[i] + GAP
    graph.append("".join(delays) + f"amix=inputs={len(lines)}:normalize=0,apad,atrim=0:{total:.3f},"
                 "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[aout]")
    run("ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(graph),
        "-map", f"[{last}]", "-map", "[aout]", "-t", f"{total:.3f}", "-r", str(FPS),
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", str(out))
    return total


def main() -> None:
    build, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    scenes = json.loads((MEDIA / "scenes.json").read_text())
    work = build / "_built"
    work.mkdir(parents=True, exist_ok=True)
    parts, total = [], 0.0
    for scene in scenes:
        part = work / f"{scene['id']}.mp4"
        total += build_scene(scene, build, part)
        parts.append(part)
        print(f"{scene['id']}: ends at {total:6.1f}s")
    listing = work / "list.txt"
    listing.write_text("".join(f"file '{p.resolve()}'\n" for p in parts))
    run("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing),
        "-c", "copy", "-movflags", "+faststart", str(out))
    print(f"wrote {out} ({total:.1f}s)")
    if total >= 240:
        sys.exit("too long: keep the demo under 4 minutes")


if __name__ == "__main__":
    main()
