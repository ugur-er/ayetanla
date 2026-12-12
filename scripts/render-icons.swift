// Ayetanla simgelerini üretir (K1 · Elif ve halka).
//
// Tasarım 170 birimlik bir karede tanımlıdır (merkez 0,0): üç parçalı halka
// (açık mavi, mavi, sarı), halkayı kesen beyaz elif sapı ve üstünde sarı üstün.
// macOS'un CoreGraphics'i ile çizilir; ek bağımlılık gerekmez.
//
// Kullanım: swift scripts/render-icons.swift assets
import AppKit
import CoreText
import CoreGraphics
import Foundation

let outDir = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "assets"

/// Renkler doğrudan sRGB'de tanımlanır; `CGColor(red:green:blue:)` genel RGB
/// uzayını kullandığı için PNG'de tonlar kayıyordu.
func rgb(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
  CGColor(
    colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
    components: [
      CGFloat((hex >> 16) & 0xFF) / 255,
      CGFloat((hex >> 8) & 0xFF) / 255,
      CGFloat(hex & 0xFF) / 255,
      alpha,
    ])!
}

/// Lacivert zemin (uygulamanın gece zemini; app.json'daki simge zeminiyle aynı)
let BACKGROUND = rgb(0x0E1526)
let BLUE = rgb(0x7FAAFF)
let DEEP_BLUE = rgb(0x3F73E8)
let YELLOW = rgb(0xFFCB57)
let LIGHT = rgb(0xF5F8FF)
let SPLASH_LIGHT = rgb(0xF5F8FF)

/// İşaret: 170 birimlik karede, merkez (0,0). `ctx` y aşağı doğru olacak şekilde çevrilmiş olmalı.
func drawMark(_ ctx: CGContext, cx: CGFloat, cy: CGFloat, unit: CGFloat) {
  ctx.saveGState()
  ctx.translateBy(x: cx, y: cy)
  ctx.scaleBy(x: unit, y: unit)

  // Halka: merkez (-12, 13), yarıçap 30, kalınlık 20; üç parça, aralar ~15°.
  let ring = CGPoint(x: -12, y: 13)
  ctx.setLineWidth(20)
  ctx.setLineCap(.butt)
  let deg = CGFloat.pi / 180
  let sweep = (55.0 / 30.0)  // radyan: 55 birim yay
  let segments: [(CGColor, CGFloat)] = [
    (BLUE, -90 * deg),
    (DEEP_BLUE, -90 * deg + 63.0 / 30.0),
    (YELLOW, -90 * deg + 126.0 / 30.0),
  ]
  for (color, start) in segments {
    ctx.setStrokeColor(color)
    ctx.beginPath()
    ctx.addArc(center: ring, radius: 30, startAngle: start, endAngle: start + sweep, clockwise: false)
    ctx.strokePath()
  }

  // Elif sapı: dolgu, sonra halkayı kesen zemin renginde kenar.
  let stem = CGPath(roundedRect: CGRect(x: 21, y: -53, width: 20, height: 108), cornerWidth: 10, cornerHeight: 10, transform: nil)
  ctx.addPath(stem)
  ctx.setFillColor(LIGHT)
  ctx.fillPath()
  ctx.addPath(stem)
  ctx.setStrokeColor(BACKGROUND)
  ctx.setLineWidth(7)
  ctx.strokePath()

  // Üstün: merkez (9, -63.5), 28×9, -25° eğik.
  ctx.saveGState()
  ctx.translateBy(x: 9, y: -63.5)
  ctx.rotate(by: -25 * deg)
  ctx.addPath(CGPath(roundedRect: CGRect(x: -14, y: -4.5, width: 28, height: 9), cornerWidth: 4.5, cornerHeight: 4.5, transform: nil))
  ctx.setFillColor(YELLOW)
  ctx.fillPath()
  ctx.restoreGState()

  ctx.restoreGState()
}

/// Boyutlu, y-aşağı bir tuval açar; çizim bitince PNG olarak yazar.
func render(_ name: String, size: Int, _ draw: (CGContext, CGFloat) -> Void) {
  let space = CGColorSpace(name: CGColorSpace.sRGB)!
  let ctx = CGContext(
    data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: space,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.setAllowsAntialiasing(true)
  ctx.setShouldAntialias(true)
  ctx.translateBy(x: 0, y: CGFloat(size))
  ctx.scaleBy(x: 1, y: -1)
  draw(ctx, CGFloat(size))
  let image = ctx.makeImage()!
  let rep = NSBitmapImageRep(cgImage: image)
  let data = rep.representation(using: .png, properties: [:])!
  let url = URL(fileURLWithPath: outDir).appendingPathComponent(name)
  try! data.write(to: url)
  print("yazıldı:", url.path, "\(size)×\(size)")
}

func roundedTile(_ ctx: CGContext, _ s: CGFloat, inset: CGFloat) {
  let rect = CGRect(x: inset, y: inset, width: s - 2 * inset, height: s - 2 * inset)
  let r = rect.width * (38.0 / 170.0)
  ctx.addPath(CGPath(roundedRect: rect, cornerWidth: r, cornerHeight: r, transform: nil))
  ctx.setFillColor(BACKGROUND)
  ctx.fillPath()
}

// 1) Ana simge (iOS, web, eski Android): siyah, tam kare; köşeleri sistem keser.
render("icon.png", size: 1024) { ctx, s in
  ctx.setFillColor(BACKGROUND)
  ctx.fill(CGRect(x: 0, y: 0, width: s, height: s))
  drawMark(ctx, cx: s / 2, cy: s / 2, unit: s / 170)
}

// 2) Android uyarlanabilir simge ön katmanı: 108dp tuvalin ortadaki 72dp'si görünür.
//    Zemin rengi app.json'da siyah; burada yalnızca işaret, şeffaf zeminde.
render("android-icon-foreground.png", size: 1024) { ctx, s in
  drawMark(ctx, cx: s / 2, cy: s / 2, unit: (s * 72 / 108) / 170)
}

// 3) Açılış ekranı: yuvarlatılmış siyah kare + işaret, şeffaf köşeler
//    (açık ve koyu açılış zemininde de durur).
render("splash-icon.png", size: 1024) { ctx, s in
  roundedTile(ctx, s, inset: 0)
  drawMark(ctx, cx: s / 2, cy: s / 2, unit: s / 170)
}

// 4) Web sekmesi simgesi.
render("favicon.png", size: 64) { ctx, s in
  roundedTile(ctx, s, inset: 0)
  drawMark(ctx, cx: s / 2, cy: s / 2, unit: s / 170)
}

// Ön izleme (repo dışı): yuvarlak maske denemesi.
if CommandLine.arguments.count > 2 {
  let previewDir = CommandLine.arguments[2]
  let space = CGColorSpace(name: CGColorSpace.sRGB)!
  let size = 512
  let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.translateBy(x: 0, y: CGFloat(size))
  ctx.scaleBy(x: 1, y: -1)
  let s = CGFloat(size)
  ctx.setFillColor(SPLASH_LIGHT)
  ctx.fill(CGRect(x: 0, y: 0, width: s, height: s))
  // yuvarlak maske: 108dp tuvalin 72dp çaplı dairesi
  let d = s * 0.9
  ctx.addEllipse(in: CGRect(x: (s - d) / 2, y: (s - d) / 2, width: d, height: d))
  ctx.clip()
  ctx.setFillColor(BACKGROUND)
  ctx.fill(CGRect(x: 0, y: 0, width: s, height: s))
  drawMark(ctx, cx: s / 2, cy: s / 2, unit: d / 170)
  let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: previewDir).appendingPathComponent("preview-round.png"))
  print("ön izleme yazıldı")
}

// Play Store görselleri (repo içinde store/): 512×512 simge ve 1024×500
// tanıtım görseli. Kullanım: AYETANLA_STORE_DIR=store swift scripts/render-icons.swift assets
if let storeDir = ProcessInfo.processInfo.environment["AYETANLA_STORE_DIR"] {
  try? FileManager.default.createDirectory(atPath: storeDir, withIntermediateDirectories: true)
  let space = CGColorSpace(name: CGColorSpace.sRGB)!

  func writePNG(_ ctx: CGContext, _ name: String) {
    let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
    let url = URL(fileURLWithPath: storeDir).appendingPathComponent(name)
    try! rep.representation(using: .png, properties: [:])!.write(to: url)
    print("yazıldı:", url.path)
  }

  // Uygulamanın yazı tipleri (Montserrat başlık, Inter metin).
  for path in [
    "node_modules/@expo-google-fonts/montserrat/800ExtraBold/Montserrat_800ExtraBold.ttf",
    "node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf",
  ] {
    var error: Unmanaged<CFError>?
    if !CTFontManagerRegisterFontsForURL(URL(fileURLWithPath: path) as CFURL, .process, &error) {
      print("yazı tipi yüklenemedi:", path)
    }
  }

  /// Metni sol üstten `top` kadar aşağıdaki taban çizgisine yazar (CG koordinatı y yukarı).
  func drawText(_ ctx: CGContext, _ text: String, font name: String, size: CGFloat, color: CGColor, x: CGFloat, baseline top: CGFloat, height: CGFloat) {
    let font = CTFontCreateWithName(name as CFString, size, nil)
    let attributes: [NSAttributedString.Key: Any] = [
      NSAttributedString.Key(kCTFontAttributeName as String): font,
      NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
    ]
    let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attributes))
    ctx.saveGState()
    ctx.textMatrix = .identity
    ctx.textPosition = CGPoint(x: x, y: height - top)
    CTLineDraw(line, ctx)
    ctx.restoreGState()
  }

  // 512×512 simge: koyu tam kare (Play köşeleri kendisi yuvarlar).
  let iconSize = 512
  let icon = CGContext(data: nil, width: iconSize, height: iconSize, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  icon.translateBy(x: 0, y: CGFloat(iconSize))
  icon.scaleBy(x: 1, y: -1)
  icon.setFillColor(BACKGROUND)
  icon.fill(CGRect(x: 0, y: 0, width: iconSize, height: iconSize))
  drawMark(icon, cx: CGFloat(iconSize) / 2, cy: CGFloat(iconSize) / 2, unit: CGFloat(iconSize) / 170)
  writePNG(icon, "play-icon-512.png")

  // 1024×500 tanıtım görseli: simgeyle aynı koyu zemin, solda işaret, sağda ad ve slogan.
  let W = 1024, H = 500
  let banner = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  banner.setFillColor(BACKGROUND)
  banner.fill(CGRect(x: 0, y: 0, width: W, height: H))
  banner.saveGState()
  banner.translateBy(x: 0, y: CGFloat(H))
  banner.scaleBy(x: 1, y: -1)
  drawMark(banner, cx: 250, cy: 250, unit: 300 / 170)
  banner.restoreGState()
  let h = CGFloat(H)
  drawText(banner, "Ayetanla", font: "Montserrat-ExtraBold", size: 92, color: LIGHT, x: 456, baseline: 232, height: h)
  drawText(banner, "Okuyabildiğin âyetleri", font: "Inter-Medium", size: 30, color: rgb(0xA3B1CF), x: 460, baseline: 300, height: h)
  drawText(banner, "artık anla", font: "Inter-Medium", size: 30, color: BLUE, x: 460, baseline: 344, height: h)
  writePNG(banner, "play-feature-graphic.png")
}
