// 光照圖烘焙：用顯示卡的光線追蹤，替每一格算「四面八方照進來的光」。
// 用法：bake <資料夾> <cab0..cab7|env> <取樣數>
import Foundation
import Metal

let src = """
#include <metal_stdlib>
#include <metal_raytracing>
using namespace metal; using namespace raytracing;
struct Texel { packed_float3 p, n, du, dv; uint i; };
struct Light { float4 c, u, v, n, e; int kind, group; float area; int pad; };   // 方片：u、v 半邊；圓管：u 半長、v.x 半徑
struct Args { uint start, count, first, spp, bounces, lights; float dx; uint seed; };
constant int2 CAT[3] = { int2(0, K1), int2(K1, K2), int2(K2, K3) };            // 日光燈｜招牌、燈箱、門外｜螢幕。K1–K3 從場景檔算

static uint pcg(thread uint &s) { uint x = s; s = s * 747796405u + 2891336453u; uint w = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return (w >> 22u) ^ w; }
static float rnd(thread uint &s) { return float(pcg(s) >> 8) * 0x1p-24f; }
static uint mixh(uint a) { a ^= a >> 16; a *= 0x7feb352du; a ^= a >> 15; a *= 0x846ca68bu; a ^= a >> 16; return a; }
static void basis(float3 n, thread float3 &t, thread float3 &b) { float s = n.z >= 0 ? 1.0f : -1.0f, a = -1.0f / (s + n.z), c = n.x * n.y * a; t = float3(1.0f + s * n.x * n.x * a, s * c, -s * n.x); b = float3(c, s + n.y * n.y * a, -n.y); }
static float3 cosine(float3 n, float2 r) { float3 t, b; basis(n, t, b); float m = sqrt(r.x), a = 6.2831853f * r.y; return normalize(t * (m * cos(a)) + b * (m * sin(a)) + n * sqrt(max(0.0f, 1.0f - r.x))); }

static float want(constant Light &l, float3 p) { float3 d = l.c.xyz - p; float d2 = dot(d, d); if (l.kind == 0 && dot(l.n.xyz, -d) <= 0) return 0; return l.area / (d2 + l.area * .5f); }
static float pick(constant Light *L, int2 c, float3 p, int k) { float s = 0, w = 0; for (int i = c.x; i < c.y; i++) { float q = want(L[i], p); s += q; if (i == k) w = q; } return s > 0 ? w / s : 0; }

struct Hit { int light; int mat; bool back; float3 p, n; bool miss; float dist; };
static Hit shoot(float3 o, float3 d, float tmax, instance_acceleration_structure, primitive_acceleration_structure);

kernel void bake(device const Texel *tx [[buffer(0)]], constant Args &A [[buffer(1)]], constant Light *L [[buffer(2)]], device const packed_float3 *pos [[buffer(3)]],
  device const int4 *meta [[buffer(4)]], constant float4 *alb [[buffer(5)]], device float4 *out [[buffer(6)]], primitive_acceleration_structure as [[buffer(7)]], uint id [[thread_position_in_grid]]) {
  uint t = A.start + id; device const Texel &x = tx[t]; float3 P0 = float3(x.p) + float3(A.dx, 0, 0), N0 = normalize(float3(x.n));
  float4 acc[5] = { float4(0), float4(0), float4(0), float4(0), float4(0) };
  uint h = mixh(x.i * 2654435761u + A.seed); float shift[10]; { uint s = h; for (int k = 0; k < 10; k++) shift[k] = rnd(s); }
  const float G[10] = { .9341725f, .8726781f, .8152317f, .7615669f, .7114345f, .6646023f, .6208529f, .5799834f, .5418043f, .5061384f }; // 十維低差異序列
  intersector<triangle_data> is; is.assume_geometry_type(geometry_type::triangle); is.force_opacity(forced_opacity::opaque);
  for (uint s = A.first; s < A.first + A.spp; s++) {
    float q[10]; for (int k = 0; k < 10; k++) q[k] = fract(shift[k] + float((ulong(s) * ulong(G[k] * 4294967296.0)) & 0xffffffffull) * 0x1p-32f);
    uint r = mixh(h ^ (s * 0x9E3779B9u)); int dim = 2;
    float3 n = N0, p = P0 + float3(x.du) * (q[0] - .5f) + float3(x.dv) * (q[1] - .5f) + n * 4e-4f, T = float3(1);
    for (uint b = 0; b < A.bounces; b++) {
      for (int c = 0; c < 3; c++) {                                              // 直接挑光源照
        float a0, a1, a2; if (b == 0 && c != 1) { a0 = q[dim]; a1 = q[dim + 1]; a2 = q[dim + 2]; dim += 3; } else { a0 = rnd(r); a1 = rnd(r); a2 = rnd(r); }
        float sum = 0; for (int i = CAT[c].x; i < CAT[c].y; i++) sum += want(L[i], p); if (sum <= 0) continue;
        float goal = a0 * sum, w = 0; int k = -1; for (int i = CAT[c].x; i < CAT[c].y; i++) { w = want(L[i], p); if (w <= 0) continue; k = i; goal -= w; if (goal <= 0) break; }
        constant Light &l = L[k]; float3 y, ln; float pdfA;
        if (l.kind == 0) { y = l.c.xyz + l.u.xyz * (a1 * 2 - 1) + l.v.xyz * (a2 * 2 - 1); ln = l.n.xyz; pdfA = 1 / l.area; }
        else { float3 axis = normalize(l.u.xyz), m = l.c.xyz + l.u.xyz * (a1 * 2 - 1), f = normalize((p - m) - axis * dot(p - m, axis)), g = cross(axis, f); float an = (a2 - .5f) * 3.1415927f; ln = f * cos(an) + g * sin(an); y = m + ln * l.v.x; pdfA = 2 / l.area; }
        float3 d = y - p; float d2 = dot(d, d), dist = sqrt(d2); d /= dist; float cs = dot(n, d), cl = dot(ln, -d); if (cs <= 0 || cl <= 1e-4f) continue;
        ray sr(p, d, 1e-4f, dist + .05f); auto hit = is.intersect(sr, as);
        bool see = l.group == 3 ? (hit.type == intersection_type::none || hit.distance > dist - .01f) : (hit.type != intersection_type::none && meta[hit.primitive_id].y == k) || (hit.type == intersection_type::none);
        if (!see) continue;
        float pl = w / sum * pdfA * d2 / cl, pb = cs / 3.1415927f, mw = pl * pl / (pl * pl + pb * pb); float3 e = T * (cs / 3.1415927f / pl * mw); if (b) e = min(e, .06f);
        if (l.group == 0) acc[0].xyz += e * l.e.xyz; else if (l.group == 1) acc[1].xyz += e * l.e.xyz; else if (l.group == 2) acc[2].xyz += e * l.e.xyz; else if (l.group == 3) acc[1].w += (e.x + e.y + e.z) / 3; else acc[3 + (k - K2) / 4][(k - K2) & 3] += (e.x + e.y + e.z) / 3;
      }
      float2 u = b == 0 ? float2(q[8], q[9]) : float2(rnd(r), rnd(r)); float3 d = cosine(n, u); ray rr(p, d, 1e-4f, 60); auto hit = is.intersect(rr, as);
      float cs = max(dot(n, d), 1e-4f), pb = cs / 3.1415927f; int k = -1; float3 y;
      if (hit.type == intersection_type::none) { constant Light &l = L[K2 - 1];   // 門外排在招牌、燈箱那組的最後
         float c = dot(l.n.xyz, d); if (c < 0) { float tt = dot(l.c.xyz - p, l.n.xyz) / c; y = p + d * tt; float3 q2 = y - l.c.xyz; if (tt > 0 && abs(dot(q2, l.u.xyz)) < dot(l.u.xyz, l.u.xyz) && abs(dot(q2, l.v.xyz)) < dot(l.v.xyz, l.v.xyz)) k = K2 - 1; } if (k < 0) break; }
      else { y = p + d * hit.distance; k = meta[hit.primitive_id].y; }
      if (k >= 0) {
        constant Light &l = L[k]; float d2 = distance_squared(y, p), cl, pdfA; if (l.kind == 0) { cl = dot(l.n.xyz, -d); pdfA = 1 / l.area; } else { float3 axis = normalize(l.u.xyz), m = y - l.c.xyz; cl = dot(normalize(m - axis * dot(m, axis)), -d); pdfA = 2 / l.area; }
        if (cl > 1e-4f) { int c = k < K1 ? 0 : k < K2 ? 1 : 2; float pl = pick(L, CAT[c], p, k) * pdfA * d2 / cl, mw = pb * pb / (pl * pl + pb * pb); float3 e = T * mw; if (b) e = min(e, .06f);
          if (l.group == 0) acc[0].xyz += e * l.e.xyz; else if (l.group == 1) acc[1].xyz += e * l.e.xyz; else if (l.group == 2) acc[2].xyz += e * l.e.xyz; else if (l.group == 3) acc[1].w += (e.x + e.y + e.z) / 3; else acc[3 + (k - K2) / 4][(k - K2) & 3] += (e.x + e.y + e.z) / 3; }
        break;
      }
      uint pr = hit.primitive_id; float3 A0 = pos[pr * 3], B0 = pos[pr * 3 + 1], C0 = pos[pr * 3 + 2], g = normalize(cross(B0 - A0, C0 - A0));
      if (dot(g, d) > 0) { if (b == 0) acc[0].w += 1; break; }
      if (meta[pr].x == 40 || meta[pr].x == 51) break;                            // 燈座貼著燈管，反光會變成滿牆亮點，不算
      T *= alb[meta[pr].x].xyz; if (b > 2) { float m = max(T.x, max(T.y, T.z)); if (rnd(r) > m) break; T /= m; }
      n = g; p = y + g * 3e-4f;
    }
  }
  for (int k = 0; k < 5; k++) out[t * 5 + k] += acc[k];
}

// ── 收尾：補洞、去亮點、去雜訊。五張四通道圖疊在一起放 ──
struct Fin { int size, step, pass, pad; };
static bool near(int2 q, int S) { return q.x >= 0 && q.y >= 0 && q.x < S && q.y < S; }
kernel void dilate(device const float4 *in [[buffer(0)]], device float4 *out [[buffer(1)]], device const uchar *okIn [[buffer(2)]], device uchar *okOut [[buffer(3)]], device const ushort *chart [[buffer(4)]], constant Fin &F [[buffer(5)]], uint2 id [[thread_position_in_grid]]) {
  int S = F.size, i = id.y * S + id.x; okOut[i] = okIn[i]; if (okIn[i] || !chart[i]) { for (int k = 0; k < 5; k++) out[i * 5 + k] = in[i * 5 + k]; return; }
  float4 sum[5] = { float4(0), float4(0), float4(0), float4(0), float4(0) }; float w = 0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { int2 q = int2(id) + int2(x, y); if (!near(q, S)) continue; int j = q.y * S + q.x; if (!okIn[j] || chart[j] != chart[i]) continue; float g = (x && y) ? .7f : 1; w += g; for (int k = 0; k < 5; k++) sum[k] += in[j * 5 + k] * g; }
  if (w > 0) okOut[i] = 1; for (int k = 0; k < 5; k++) out[i * 5 + k] = w > 0 ? sum[k] / w : float4(0);
}
kernel void firefly(device const float4 *in [[buffer(0)]], device float4 *out [[buffer(1)]], device const uchar *ok [[buffer(2)]], device const ushort *chart [[buffer(4)]], constant Fin &F [[buffer(5)]], uint2 id [[thread_position_in_grid]]) {
  int S = F.size, i = id.y * S + id.x; for (int k = 0; k < 5; k++) {
    float4 m = float4(0), a = in[i * 5 + k], second = float4(0); if (chart[i]) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (!x && !y) continue; int2 q = int2(id) + int2(x, y); if (!near(q, S)) continue; int j = q.y * S + q.x; if (chart[j] != chart[i] || !ok[j]) continue; float4 v = in[j * 5 + k]; second = max(second, min(m, v)); m = max(m, v); }
    out[i * 5 + k] = chart[i] ? min(a, second * 1.02f + 1e-7f) : a; }
}
kernel void atrous(device const float4 *in [[buffer(0)]], device float4 *out [[buffer(1)]], device const uchar *ok [[buffer(2)]], device const packed_float3 *nrm [[buffer(3)]], device const ushort *chart [[buffer(4)]], constant Fin &F [[buffer(5)]], constant float &sigma [[buffer(6)]], uint2 id [[thread_position_in_grid]]) {
  int S = F.size, i = id.y * S + id.x; if (!chart[i]) { for (int k = 0; k < 5; k++) out[i * 5 + k] = in[i * 5 + k]; return; }
  const float B[3] = { .375f, .25f, .0625f }; float3 n = float3(nrm[i]); bool hasN = dot(n, n) > .1f;
  for (int k = 0; k < 5; k++) { float4 c = in[i * 5 + k], sum = float4(0), w = float4(0); float lc = dot(c.xyz, float3(1. / 3)) + 1e-7f;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { int2 q = int2(id) + int2(x, y) * F.step; if (!near(q, S)) continue; int j = q.y * S + q.x; if (chart[j] != chart[i] || !ok[j]) continue; float3 m = float3(nrm[j]);
      float g = B[abs(x)] * B[abs(y)]; if (hasN && dot(m, m) > .1f) g *= pow(saturate(dot(n, m)), 24.0f); float4 v = in[j * 5 + k], e;
      if (k < 3) { float d = (dot(v.xyz, float3(1. / 3)) - lc) / (lc * sigma + 2e-6f); e = float4(exp(-d * d)); } else { float4 d = (v - c) / (c * sigma + 6e-5f); e = exp(-d * d); }
      sum += v * g * e; w += g * e; }
    out[i * 5 + k] = select(c, sum / max(w, 1e-9f), w > 1e-6f); }
}
"""
.replacingOccurrences(of: "struct Hit { int light; int mat; bool back; float3 p, n; bool miss; float dist; };\nstatic Hit shoot(float3 o, float3 d, float tmax, instance_acceleration_structure, primitive_acceleration_structure);\n", with: "")

let args = CommandLine.arguments, dir = args[1], what = args[2], spp = Int(args[3])!
let scene = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: dir + "scene.json"))) as! [String: Any]
let dev = MTLCreateSystemDefaultDevice()!, queue = dev.makeCommandQueue()!
func file(_ n: String) -> MTLBuffer { let d = try! Data(contentsOf: URL(fileURLWithPath: dir + n), options: .alwaysMapped); return d.withUnsafeBytes { dev.makeBuffer(bytes: $0.baseAddress!, length: d.count, options: .storageModeShared)! } }
let pos = file("tri-pos.bin"), meta = file("tri-meta.bin"), tris = scene["tris"] as! Int

struct Light { var c, u, v, n, e: SIMD4<Float>; var kind, group: Int32; var area: Float; var pad: Int32 }
func v4(_ a: Any?) -> SIMD4<Float> { let d = (a as! [NSNumber]).map { $0.floatValue }; return SIMD4(d[0], d[1], d[2], 0) }
let lights: [Light] = (scene["lights"] as! [[String: Any]]).map { l in
  let u = v4(l["u"]), v = v4(l["v"]), n = v4(l["n"]), len = { (a: SIMD4<Float>) in (a * a).sum().squareRoot() }, kind = l["kind"] as! Int
  return Light(c: v4(l["c"]), u: u, v: v, n: n / len(n), e: l["e"] == nil ? SIMD4(1, 1, 1, 0) : v4(l["e"]), kind: Int32(kind), group: Int32(l["group"] as! Int), area: kind == 0 ? 4 * len(u) * len(v) : 2 * Float.pi * v.x * 2 * len(u), pad: 0) }
let ends = [lights.filter { $0.group < 1 }.count, lights.filter { $0.group < 4 }.count, lights.count]; precondition(lights.enumerated().allSatisfy { $1.group < 1 ? $0 < ends[0] : $1.group < 4 ? $0 >= ends[0] && $0 < ends[1] : $0 >= ends[1] }, "光源要照組別排好")
let lightBuf = dev.makeBuffer(bytes: lights, length: MemoryLayout<Light>.stride * lights.count)!
let albedo = (try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: dir + "albedo.json"))) as! [[NSNumber]]).map { SIMD4<Float>($0[0].floatValue, $0[1].floatValue, $0[2].floatValue, 0) }
let albBuf = dev.makeBuffer(bytes: albedo, length: 16 * albedo.count)!

let geo = MTLAccelerationStructureTriangleGeometryDescriptor(); geo.vertexBuffer = pos; geo.vertexStride = 12; geo.vertexFormat = .float3; geo.triangleCount = tris
let desc = MTLPrimitiveAccelerationStructureDescriptor(); desc.geometryDescriptors = [geo]
let sizes = dev.accelerationStructureSizes(descriptor: desc), accel = dev.makeAccelerationStructure(size: sizes.accelerationStructureSize)!, scratch = dev.makeBuffer(length: sizes.buildScratchBufferSize, options: .storageModePrivate)!
do { let cb = queue.makeCommandBuffer()!, e = cb.makeAccelerationStructureCommandEncoder()!; e.build(accelerationStructure: accel, descriptor: desc, scratchBuffer: scratch, scratchBufferOffset: 0); e.endEncoding(); cb.commit(); cb.waitUntilCompleted() }

let lib: MTLLibrary; do { lib = try dev.makeLibrary(source: ends.enumerated().map { "#define K\($0 + 1) \($1)\n" }.joined() + src, options: nil) } catch { print(error); exit(1) }
let pipe = try! dev.makeComputePipelineState(function: lib.makeFunction(name: "bake")!)
struct Args { var start, count, first, spp, bounces, lights: UInt32; var dx: Float; var seed: UInt32 }

let isEnv = what == "env", cabI = isEnv ? 0 : Int(what.dropFirst(3))!, texels = file(isEnv ? "texels-env.bin" : "texels-cab\(cabI).bin"), n = isEnv ? scene["envTexels"] as! Int : (scene["cabTexels"] as! [Int])[cabI], dx = isEnv ? Float(0) : (scene["cabX"] as! [NSNumber])[cabI].floatValue
let out = dev.makeBuffer(length: n * 80, options: .storageModeShared)!; memset(out.contents(), 0, n * 80)
let t0 = Date(); var perPass = 2, chunk = 1 << 17, done = 0
while done < spp {
  let s = min(perPass, spp - done); var start = 0
  while start < n {
    let c = min(chunk, n - start); var a = Args(start: UInt32(start), count: UInt32(c), first: UInt32(done), spp: UInt32(s), bounces: 7, lights: UInt32(lights.count), dx: dx, seed: UInt32(cabI * 7919 + (isEnv ? 104729 : 0)))
    let cb = queue.makeCommandBuffer()!, e = cb.makeComputeCommandEncoder()!; e.setComputePipelineState(pipe)
    e.setBuffer(texels, offset: 0, index: 0); e.setBytes(&a, length: MemoryLayout<Args>.stride, index: 1); e.setBuffer(lightBuf, offset: 0, index: 2); e.setBuffer(pos, offset: 0, index: 3); e.setBuffer(meta, offset: 0, index: 4); e.setBuffer(albBuf, offset: 0, index: 5); e.setBuffer(out, offset: 0, index: 6); e.setAccelerationStructure(accel, bufferIndex: 7)
    e.dispatchThreads(MTLSize(width: c, height: 1, depth: 1), threadsPerThreadgroup: MTLSize(width: min(64, pipe.maxTotalThreadsPerThreadgroup), height: 1, depth: 1)); e.endEncoding(); let q = Date(); cb.commit(); cb.waitUntilCompleted()
    if cb.status == .error { print("GPU 錯誤", cb.error!); exit(1) }
    let dt = Date().timeIntervalSince(q); start += c; if dt > 0.25 && chunk > 4096 { chunk /= 2 } else if dt < 0.08 && chunk < 1 << 20 { chunk *= 2 }
  }
  done += s
}
let p = out.contents().bindMemory(to: Float.self, capacity: n * 20), kk = 1 / Float(spp); for i in 0..<(n * 20) { p[i] *= kk }
let tBake = Date().timeIntervalSince(t0)

// 攤回圖上
let S = scene[isEnv ? "envSize" : "cabSize"] as! Int, chart = file(isEnv ? "charts-env.bin" : "charts-cab\(cabI).bin")
var A = dev.makeBuffer(length: S * S * 80, options: .storageModeShared)!, B = dev.makeBuffer(length: S * S * 80, options: .storageModeShared)!, okA = dev.makeBuffer(length: S * S, options: .storageModeShared)!, okB = dev.makeBuffer(length: S * S, options: .storageModeShared)!, nrm = dev.makeBuffer(length: S * S * 12, options: .storageModeShared)!
memset(A.contents(), 0, S * S * 80); memset(okA.contents(), 0, S * S); memset(nrm.contents(), 0, S * S * 12)
do { let a = A.contents().bindMemory(to: SIMD4<Float>.self, capacity: S * S * 5), o = out.contents().bindMemory(to: SIMD4<Float>.self, capacity: n * 5), ok = okA.contents().bindMemory(to: UInt8.self, capacity: S * S), t = texels.contents(), nn = nrm.contents().bindMemory(to: Float.self, capacity: S * S * 3)
  for j in 0..<n { let i = Int(t.load(fromByteOffset: j * 52 + 48, as: UInt32.self)); for k in 0..<3 { nn[i * 3 + k] = t.load(fromByteOffset: j * 52 + 12 + k * 4, as: Float.self) }; if o[j * 5].w > 0.3 { continue }; ok[i] = 1; for k in 0..<5 { a[i * 5 + k] = o[j * 5 + k] }; a[i * 5].w = 0 } }
struct Fin { var size, step, pass, pad: Int32 }
func stage(_ name: String, _ step: Int, _ sigma: Float = 0, _ times: Int = 1) {
  let ps = try! dev.makeComputePipelineState(function: lib.makeFunction(name: name)!)
  for k in 0..<times { var f = Fin(size: Int32(S), step: Int32(step), pass: Int32(k), pad: 0), sg = sigma; let cb = queue.makeCommandBuffer()!, e = cb.makeComputeCommandEncoder()!; e.setComputePipelineState(ps)
    e.setBuffer(A, offset: 0, index: 0); e.setBuffer(B, offset: 0, index: 1); e.setBuffer(okA, offset: 0, index: 2); e.setBuffer(name == "dilate" ? okB : nrm, offset: 0, index: 3); e.setBuffer(chart, offset: 0, index: 4); e.setBytes(&f, length: 16, index: 5); e.setBytes(&sg, length: 4, index: 6)
    e.dispatchThreads(MTLSize(width: S, height: S, depth: 1), threadsPerThreadgroup: MTLSize(width: 16, height: 16, depth: 1)); e.endEncoding(); cb.commit(); cb.waitUntilCompleted(); if cb.status == .error { print("GPU 錯誤", name, cb.error!); exit(1) }
    swap(&A, &B); if name == "dilate" { swap(&okA, &okB) } } }
stage("firefly", 1); stage("dilate", 1, 0, 24)
let noise = 2.2 / Float(spp).squareRoot(); for (i, st) in [1, 2, 4].enumerated() { stage("atrous", st, max(0.02, noise) * (i == 0 ? 1.6 : 1)) }

// 存成半精度浮點：S×S×20
var half = [Float16](repeating: 0, count: S * S * 20); do { let a = A.contents().bindMemory(to: Float.self, capacity: S * S * 20); for i in 0..<(S * S * 20) { half[i] = Float16(min(a[i] * 64, 60000)) } }
try! half.withUnsafeBytes { try Data($0).write(to: URL(fileURLWithPath: dir + "atlas-\(what).bin")) }
print(what, n, "格", spp, "次", String(format: "%.1f 秒，連收尾 %.1f 秒", tBake, Date().timeIntervalSince(t0)))
