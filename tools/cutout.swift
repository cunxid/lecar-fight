// Subject cutout via macOS Vision (VNGenerateForegroundInstanceMaskRequest).
// Usage: swift tools/cutout.swift <in-image> <out.png> [cx cy]
// cx/cy: optional face-center fractions (0..1); when given, keeps ONLY the subject
// instance under that point (falls back to all instances if none is there).
// Writes a full-resolution RGBA PNG with the background removed (real silhouette).
import Foundation
import Vision
import CoreImage
import AppKit

guard CommandLine.arguments.count >= 3 else {
    FileHandle.standardError.write("usage: cutout <in> <out.png> [cx cy]\n".data(using: .utf8)!)
    exit(2)
}
let inURL = URL(fileURLWithPath: CommandLine.arguments[1])
let outURL = URL(fileURLWithPath: CommandLine.arguments[2])
let cxArg = CommandLine.arguments.count >= 5 ? Double(CommandLine.arguments[3]) : nil
let cyArg = CommandLine.arguments.count >= 5 ? Double(CommandLine.arguments[4]) : nil

guard let ciImage = CIImage(contentsOf: inURL) else {
    FileHandle.standardError.write("cannot read \(inURL.path)\n".data(using: .utf8)!)
    exit(1)
}

let request = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: ciImage, options: [:])
do { try handler.perform([request]) } catch {
    FileHandle.standardError.write("vision failed: \(error)\n".data(using: .utf8)!)
    exit(1)
}
guard let result = request.results?.first, !result.allInstances.isEmpty else {
    FileHandle.standardError.write("no foreground instance found\n".data(using: .utf8)!)
    exit(3)
}
var instances = result.allInstances
if let cx = cxArg, let cy = cyArg, result.allInstances.count > 1 {
    // pick the instance whose mask covers the face point (mask is top-left origin)
    let mask = result.instanceMask
    CVPixelBufferLockBaseAddress(mask, .readOnly)
    let mw = CVPixelBufferGetWidth(mask), mh = CVPixelBufferGetHeight(mask)
    let rowBytes = CVPixelBufferGetBytesPerRow(mask)
    let base = CVPixelBufferGetBaseAddress(mask)!.assumingMemoryBound(to: UInt8.self)
    let px = min(mw - 1, max(0, Int(cx * Double(mw))))
    let py = min(mh - 1, max(0, Int(cy * Double(mh))))
    var label = Int(base[py * rowBytes + px])
    if label == 0 { // probe a small neighborhood if the exact point is background
        outer: for dy in stride(from: -mh/20, through: mh/20, by: max(1, mh/60)) {
            for dx in stride(from: -mw/20, through: mw/20, by: max(1, mw/60)) {
                let qx = min(mw - 1, max(0, px + dx)), qy = min(mh - 1, max(0, py + dy))
                let l = Int(base[qy * rowBytes + qx])
                if l != 0 { label = l; break outer }
            }
        }
    }
    CVPixelBufferUnlockBaseAddress(mask, .readOnly)
    if label != 0 && result.allInstances.contains(label) {
        instances = IndexSet(integer: label)
    }
}
let masked: CVPixelBuffer
do {
    masked = try result.generateMaskedImage(ofInstances: instances,
                                            from: handler, croppedToInstancesExtent: false)
} catch {
    FileHandle.standardError.write("mask failed: \(error)\n".data(using: .utf8)!)
    exit(1)
}
let outCI = CIImage(cvPixelBuffer: masked)
let ctx = CIContext()
guard let cg = ctx.createCGImage(outCI, from: outCI.extent) else { exit(1) }
let rep = NSBitmapImageRep(cgImage: cg)
guard let png = rep.representation(using: .png, properties: [:]) else { exit(1) }
try! png.write(to: outURL)
print("ok \(cg.width)x\(cg.height) -> \(outURL.lastPathComponent)")
