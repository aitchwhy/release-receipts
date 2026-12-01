#!/usr/bin/env python3
"""Assemble the demo video from per-scene recordings and narration.

Usage: python3 -I scripts/video/assemble.py <scene-dir> <out.mp4>

<scene-dir> holds scene-01.webm (or .png for a still card) and scene-01.mp3 (optional
narration) for each scene. Each scene's picture is held on its last frame until its
narration ends plus a short breath, then all scenes are joined into one 1920x1080
H.264/AAC MP4 for YouTube.
"""
import json
import pathlib
import subprocess
import sys

BREATH = 0.5  # seconds of picture after the narration ends
W, H, FPS = 1920, 1080, 30


def duration(path: pathlib.Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout
    return float(json.loads(out)["format"].get("duration") or 0)


def build_scene(pic: pathlib.Path, audio: pathlib.Path | None, out: pathlib.Path) -> float:
    narration = duration(audio) if audio else 0.0
    scale = f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=white,fps={FPS},format=yuv420p"
    if pic.suffix == ".png":
        length = max(narration + BREATH, 3.0)
        vin = ["-loop", "1", "-t", f"{length:.2f}", "-i", str(pic)]
        vf = scale
    else:
        clip = duration(pic)
        length = max(clip, narration + BREATH)
        vin = ["-i", str(pic)]
        vf = f"{scale},tpad=stop_mode=clone:stop_duration={max(0.0, length - clip):.2f}"
    ain = ["-i", str(audio)] if audio else ["-f", "lavfi", "-t", f"{length:.2f}", "-i", "anullsrc=r=48000:cl=stereo"]
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", *vin, *ain, "-vf", vf,
         "-af", f"apad=whole_dur={length:.2f},aresample=48000",
         "-t", f"{length:.2f}", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
         "-c:a", "aac", "-b:a", "192k", "-ac", "2", str(out)],
        check=True,
    )
    return length


def main() -> None:
    scene_dir, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    work = scene_dir / "_built"
    work.mkdir(exist_ok=True)
    pics = sorted([p for p in scene_dir.glob("scene-*") if p.suffix in (".webm", ".mp4", ".png")])
    parts, total = [], 0.0
    for pic in pics:
        audio = pic.with_suffix(".mp3")
        part = work / f"{pic.stem}.mp4"
        total += build_scene(pic, audio if audio.exists() else None, part)
        parts.append(part)
        print(f"{pic.name}: {total:6.1f}s")
    listing = work / "list.txt"
    listing.write_text("".join(f"file '{p.resolve()}'\n" for p in parts))
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing),
                    "-c", "copy", "-movflags", "+faststart", str(out)], check=True)
    print(f"wrote {out} ({total:.1f}s)")
    if total >= 300:
        sys.exit("too long: Codegeist videos must be under 5 minutes")


if __name__ == "__main__":
    main()
