// Subject cut-out with Apple's Vision framework (runs locally, nothing is uploaded).
// usage: swift tools/cutout.swift <in.jpg> <out.png> [x y]
// Picks the person instance under the point (x, y in 0..1, top-left origin; default: the largest instance)
// and writes the original pixels with that person's soft mask as alpha. Image size is unchanged.
import Foundation
import Vision
import CoreImage
import CoreImage.CIFilterBuiltins

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: cutout in out [x y]"); exit(2) }
let inURL = URL(fileURLWithPath: args[1]), outURL = URL(fileURLWithPath: args[2])
let handler = VNImageRequestHandler(url: inURL)
let req = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([req])
guard let obs = req.results?.first else { print("no subject found"); exit(1) }

let inst = obs.instanceMask
CVPixelBufferLockBaseAddress(inst, .readOnly)
let w = CVPixelBufferGetWidth(inst), h = CVPixelBufferGetHeight(inst), rb = CVPixelBufferGetBytesPerRow(inst)
let base = CVPixelBufferGetBaseAddress(inst)!.assumingMemoryBound(to: UInt8.self)
var counts = [Int: Int]()
for y in 0..<h { for x in 0..<w { let v = Int(base[y * rb + x]); if v > 0 { counts[v, default: 0] += 1 } } }
var chosen = counts.max(by: { $0.value < $1.value })!.key
if args.count >= 5, let px = Double(args[3]), let py = Double(args[4]) {
  let v = Int(base[Int(py * Double(h - 1)) * rb + Int(px * Double(w - 1))])
  if v > 0 { chosen = v }
}
CVPixelBufferUnlockBaseAddress(inst, .readOnly)
print("instances \(counts.keys.sorted()) chosen \(chosen) (\(counts[chosen]!) px)")

let mask = try obs.generateScaledMaskForImage(forInstances: IndexSet(integer: chosen), from: handler)
let image = CIImage(contentsOf: inURL, options: [.applyOrientationProperty: true])!
let m = CIImage(cvPixelBuffer: mask)
let blend = CIFilter.blendWithMask()
blend.inputImage = image
blend.backgroundImage = CIImage.empty().cropped(to: image.extent)
blend.maskImage = m
let out = blend.outputImage!.cropped(to: image.extent)
try CIContext().writePNGRepresentation(of: out, to: outURL, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
print("wrote \(outURL.path)")
