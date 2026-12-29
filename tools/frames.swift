// 把影片拆回一格一格的 jpg：frames <影片.mp4> <資料夾>
import AVFoundation
import CoreImage
import ImageIO

let args = CommandLine.arguments; guard args.count == 3 else { print("用法：frames 影片.mp4 資料夾"); exit(1) }
try! FileManager.default.createDirectory(atPath: args[2], withIntermediateDirectories: true)
let asset = AVURLAsset(url: URL(fileURLWithPath: args[1])), done = DispatchSemaphore(value: 0); var track: AVAssetTrack?
Task { track = try? await asset.loadTracks(withMediaType: .video).first; done.signal() }; done.wait()
guard let track else { print("讀不到影片：\(args[1])"); exit(1) }
let reader = try! AVAssetReader(asset: asset), output = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]); reader.add(output); reader.startReading()
let context = CIContext(), space = CGColorSpace(name: CGColorSpace.sRGB)!; var n = 0
while let sample = output.copyNextSampleBuffer() { autoreleasepool {
  guard let buffer = CMSampleBufferGetImageBuffer(sample), let image = context.createCGImage(CIImage(cvPixelBuffer: buffer), from: CGRect(x: 0, y: 0, width: CVPixelBufferGetWidth(buffer), height: CVPixelBufferGetHeight(buffer)), format: .RGBA8, colorSpace: space) else { return }
  let file = URL(fileURLWithPath: String(format: "%@/%04d.jpg", args[2], n)); let out = CGImageDestinationCreateWithURL(file as CFURL, "public.jpeg" as CFString, 1, nil)!
  CGImageDestinationAddImage(out, image, [kCGImageDestinationLossyCompressionQuality: 0.95] as CFDictionary); CGImageDestinationFinalize(out); n += 1 } }
print("\(args[1]) → \(n) 格", reader.status == .completed ? "完成" : "失敗 \(String(describing: reader.error))")
