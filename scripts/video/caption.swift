// Renders a caption band or an end card to PNG (this ffmpeg build has no text filters).
// Usage: swift scripts/video/caption.swift band "<text>" out.png
//        swift scripts/video/caption.swift card "<title>" "<line>" "<line>" out.png
import AppKit

let args = CommandLine.arguments
let mode = args[1]
let out = URL(fileURLWithPath: args.last!)
let (w, h): (Int, Int) = mode == "band" ? (1920, 180) : (1920, 1080)

let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8,
                           samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                           colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

let navy = NSColor(srgbRed: 0x17 / 255, green: 0x2B / 255, blue: 0x4D / 255, alpha: 1)
navy.setFill()
NSRect(x: 0, y: 0, width: w, height: h).fill()

func draw(_ text: String, size: CGFloat, weight: NSFont.Weight, color: NSColor, in rect: NSRect) {
	let p = NSMutableParagraphStyle()
	p.alignment = .center
	p.lineBreakMode = .byWordWrapping
	let attrs: [NSAttributedString.Key: Any] = [
		.font: NSFont.systemFont(ofSize: size, weight: weight), .foregroundColor: color, .paragraphStyle: p,
	]
	let s = NSAttributedString(string: text, attributes: attrs)
	let bound = s.boundingRect(with: NSSize(width: rect.width, height: rect.height), options: [.usesLineFragmentOrigin])
	let y = rect.minY + (rect.height - bound.height) / 2
	s.draw(with: NSRect(x: rect.minX, y: y, width: rect.width, height: bound.height), options: [.usesLineFragmentOrigin])
}

if mode == "band" {
	draw(args[2], size: 40, weight: .medium, color: .white, in: NSRect(x: 110, y: 10, width: w - 220, height: h - 20))
} else {
	draw(args[2], size: 96, weight: .bold, color: .white, in: NSRect(x: 100, y: 560, width: w - 200, height: 160))
	draw(args[3], size: 48, weight: .regular, color: .white, in: NSRect(x: 100, y: 430, width: w - 200, height: 100))
	draw(args[4], size: 36, weight: .regular, color: NSColor(white: 0.8, alpha: 1), in: NSRect(x: 100, y: 300, width: w - 200, height: 80))
}
NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: out)
