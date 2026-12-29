// 「開始玩」那顆按鈕：把一顆六公分的街機大鈕擺在店裡的日光燈底下算出來。彈起、按下各一張，紅的、黃的各一組。
// 用法：push <輸出資料夾> <邊長> <取樣數>
import Foundation
import Metal

let src = """
#include <metal_stdlib>
using namespace metal;
struct Args { uint size, spp, seed; float down; packed_float3 color; float pad; };
static uint pcg(thread uint &s) { uint x = s; s = s * 747796405u + 2891336453u; uint w = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return (w >> 22u) ^ w; }
static float rnd(thread uint &s) { return float(pcg(s) >> 8) * 0x1p-24f; }
static float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.f) / k; return max(a, b) + h * h * k * .25f; }
static float poly(float2 p, constant float2 *v, int n) { float d = dot(p - v[0], p - v[0]), s = 1; for (int i = 0, j = n - 1; i < n; j = i, i++) { float2 e = v[j] - v[i], w = p - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0.f, 1.f); d = min(d, dot(b, b)); bool3 c = bool3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(!c)) s = -s; } return s * sqrt(d); }
constant float2 RING[6] = { float2(.815f, -.2f), float2(.985f, -.2f), float2(.985f, .035f), float2(.905f, .165f), float2(.845f, .175f), float2(.815f, .15f) };
// 外圈（1）、按鍵（2）、面板（0）
static float2 map(float3 p, float down) {
  float r = length(p.xz); float ring = poly(float2(r, p.y), RING, 6) - .018f;
  float top = .47f - down * .235f; float key = smax(smax(r - .765f, length(p - float3(0, top - 2.3f, 0)) - 2.3f, .13f), -p.y - .3f, .01f);
  float deck = max(p.y, .79f - r); float2 h = float2(deck, 0); if (ring < h.x) h = float2(ring, 1); if (key < h.x) h = float2(key, 2); float well = p.y + .28f; if (well < h.x) h = float2(well, 3); return h;
}
static float3 normal(float3 p, float down) { float2 e = float2(6e-4f, -6e-4f); return normalize(e.xyy * map(p + e.xyy, down).x + e.yyx * map(p + e.yyx, down).x + e.yxy * map(p + e.yxy, down).x + e.xxx * map(p + e.xxx, down).x); }
static float march(float3 o, float3 d, float down, float far) { float t = 0; for (int i = 0; i < 160; i++) { float h = map(o + d * t, down).x; if (h < 1.5e-4f) return t; t += h * .85f; if (t > far) return -1; } return t; }
// 店裡：天花板兩支日光燈、綠牆、對面螢幕的光
static float3 room(float3 d) {
  float3 c = mix(float3(.030f, .046f, .038f), float3(.085f, .10f, .09f), smoothstep(-.1f, .9f, d.y)); c += float3(.26f, .20f, .13f) * smoothstep(.75f, 1.f, dot(d, normalize(float3(.55f, .30f, .75f))));
  if (d.y > .02f) { float2 q = d.xz / d.y - float2(-.34f, -.50f); float x = abs(q.x), y = abs(q.y); float box = smoothstep(.185f, .165f, x) * smoothstep(.80f, .76f, y), tube = smoothstep(.040f, .026f, abs(x - .085f)) * smoothstep(.74f, .71f, y); c += float3(1.f, 1.02f, .97f) * (box * 1.2f + tube * 60.f); }
  return c;
}
static void basis(float3 n, thread float3 &t, thread float3 &b) { float s = n.z >= 0 ? 1.f : -1.f, a = -1.f / (s + n.z), c = n.x * n.y * a; t = float3(1.f + s * n.x * n.x * a, s * c, -s * n.x); b = float3(c, s + n.y * n.y * a, -n.y); }
kernel void draw(constant Args &A [[buffer(0)]], device float4 *out [[buffer(1)]], uint2 id [[thread_position_in_grid]]) {
  uint s = id.x * 1973u + id.y * 9277u * A.size + A.seed * 26699u; pcg(s); float4 sum = 0, back = 0; const float T = .50f; float3 F = -float3(0, cos(T), sin(T)), U = float3(0, sin(T), -cos(T)), R = float3(1, 0, 0);
  for (uint k = 0; k < A.spp; k++) {
    float2 q = (float2(id) + float2(rnd(s), rnd(s))) / float(A.size) * 2 - 1; q.y = -q.y; float3 o = R * q.x * 1.25f + U * (q.y * 1.25f + .115f) - F * 4, d = F, w = 1, c = 0; bool deck = false; float lit = 0;
    for (int b = 0; b < 6; b++) {
      float t = march(o, d, A.down, 9); if (t < 0) { c += w * min(room(d), b ? float3(9) : float3(99)); break; }
      float3 p = o + d * t, n = normal(p, A.down); float m = map(p, A.down).y; if (b == 0 && m == 0) { deck = true; }   // 面板本身不畫，只留影子
      float3 alb = m == 0 ? float3(.5f) : m == 3 ? float3(.01f) : float3(A.color) * (m == 1 ? .86f : 1.f); float rough = m == 1 ? .13f : .075f; o = p + n * 6e-4f;
      float F0 = m == 0 || m == 3 ? 0 : .045f + .955f * pow(1 - max(dot(n, -d), 0.f), 5.f);
      if (rnd(s) < F0) { float a = rough * rough, u1 = rnd(s), u2 = rnd(s) * 6.2831853f, ct = sqrt((1 - u1) / (1 + (a * a - 1) * u1)), st = sqrt(max(0.f, 1 - ct * ct)); float3 x, y; basis(n, x, y); float3 h = normalize(x * st * cos(u2) + y * st * sin(u2) + n * ct); d = reflect(d, h); if (dot(d, n) <= 0) break; }
      else { float u1 = rnd(s), u2 = rnd(s) * 6.2831853f, r = sqrt(u1); float3 x, y; basis(n, x, y); d = normalize(x * r * cos(u2) + y * r * sin(u2) + n * sqrt(max(0.f, 1 - u1))); w *= alb; }
      if (b > 2) { float g = max(w.x, max(w.y, w.z)); if (g < 1e-3f || rnd(s) > g) break; w /= g; }
    }
    if (deck) { lit = dot(c, float3(.333f)); back += float4(lit, 1, 0, 0); } else sum += float4(min(c, 8.f), 1);
  }
  uint i = (id.y * A.size + id.x) * 2; out[i] += sum / float(A.spp); out[i + 1] += back / float(A.spp);
}
"""
struct Args { var size, spp, seed: UInt32; var down: Float; var r, g, b, pad: Float }
let dir = CommandLine.arguments[1], S = Int(CommandLine.arguments[2])!, spp = Int(CommandLine.arguments[3])!, dev = MTLCreateSystemDefaultDevice()!, q = dev.makeCommandQueue()!
let lib: MTLLibrary; do { lib = try dev.makeLibrary(source: src, options: nil) } catch { print(error); exit(1) }
let pipe = try! dev.makeComputePipelineState(function: lib.makeFunction(name: "draw")!)
for (name, c) in [("red", SIMD3<Float>(0.74, 0.016, 0.008)), ("yellow", SIMD3<Float>(0.86, 0.42, 0.010))] { for down in [Float(0), 1] {
  let out = dev.makeBuffer(length: S * S * 32, options: .storageModeShared)!; memset(out.contents(), 0, S * S * 32); let n = max(1, spp / 32)
  for i in 0..<n { var a = Args(size: UInt32(S), spp: 32, seed: UInt32(i + 1), down: down, r: c.x, g: c.y, b: c.z, pad: 0); let cb = q.makeCommandBuffer()!, e = cb.makeComputeCommandEncoder()!; e.setComputePipelineState(pipe); e.setBytes(&a, length: MemoryLayout<Args>.stride, index: 0); e.setBuffer(out, offset: 0, index: 1); e.dispatchThreads(MTLSize(width: S, height: S, depth: 1), threadsPerThreadgroup: MTLSize(width: 16, height: 16, depth: 1)); e.endEncoding(); cb.commit(); cb.waitUntilCompleted(); if let err = cb.error { print(err); exit(1) } }
  let p = out.contents().bindMemory(to: Float.self, capacity: S * S * 8); for i in 0..<(S * S * 8) { p[i] /= Float(n) }
  try! Data(bytes: out.contents(), count: S * S * 32).write(to: URL(fileURLWithPath: "\(dir)/push-\(name)-\(down > 0 ? "down" : "up").bin"))
} }
