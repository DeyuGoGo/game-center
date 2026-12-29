import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, SRGBColorSpace, Texture, ClampToEdgeWrapping, Vector3 } from 'three';

export async function geometry(url, head, instances = 0) {
  const buf = await (await fetch(url)).arrayBuffer(), n = head.count, [a, b, c, d, e] = head.off;
  const g = instances ? new InstancedBufferGeometry() : new BufferGeometry();
  const pos = new BufferAttribute(new Uint16Array(buf, a, n * 4), 4, true); g.setAttribute('position', pos); g.setAttribute('pos4', pos); g.setAttribute('normal', new BufferAttribute(new Int8Array(buf, b, n * 4), 4, true));
  g.setAttribute('uv', new BufferAttribute(new Uint16Array(buf, c, n * 2), 2, true)); g.setAttribute('uv1', new BufferAttribute(new Uint16Array(buf, d, n * 2), 2, true));
  g.setIndex(new BufferAttribute(head.wide ? new Uint32Array(buf, e, head.index) : new Uint16Array(buf, e, head.index), 1));
  if (instances) { g.setAttribute('inst', new InstancedBufferAttribute(new Float32Array(Array.from({ length: instances }, (_, i) => i)), 1)); g.instanceCount = instances; }
  head.groups.forEach(([from, count], i) => count && g.addGroup(from, count, i)); g.userData = { lo: new Vector3(...head.lo), span: new Vector3(...head.hi).sub(new Vector3(...head.lo)), uv: [head.u0, head.u1 - head.u0] }; return g;
}
const decode = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const b = await r.blob(); try { return await createImageBitmap(b, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i; } };
export async function texture(url, { srgb = false, repeat = false, mips = false, aniso = 1, one = false } = {}) {
  const t = new Texture(await decode(url)); t.flipY = false; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = mips; t.anisotropy = aniso; if (one) t.format = RedFormat; t.needsUpdate = true; t.onUpdate = () => { t.image.close?.(); t.onUpdate = null; }; return t;   // 進了顯示卡就把記憶體那份放掉
}
