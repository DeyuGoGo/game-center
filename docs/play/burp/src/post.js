// 畫面後製：墨線、遮蔽、泛光、遠景失焦、調色、印刷網點與撞擊速度線。
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });

// 深度的二次變化在平面上剛好是零，只有輪廓和轉角會跳出來。
const INK = `varying vec2 vUv; uniform sampler2D tScene; uniform sampler2D tDepth; uniform vec2 px; uniform float near; uniform float far; uniform float pixel; uniform vec2 focus;
  float dist( float d ){ return near * far / ( far - d * ( far - near ) ); }
  void main(){
    vec2 dx = vec2( px.x, 0. ), dy = vec2( 0., px.y );
    float c = texture2D( tDepth, vUv ).x;
    vec4 d = vec4( texture2D( tDepth, vUv - dx ).x, texture2D( tDepth, vUv + dx ).x, texture2D( tDepth, vUv - dy ).x, texture2D( tDepth, vUv + dy ).x );
    float cz = dist( c );
    float close = dist( min( c, min( min( d.x, d.y ), min( d.z, d.w ) ) ) );
    vec2 bend = vec2( d.x + d.y - 2. * c, d.z + d.w - 2. * c ) * ( far - near ) / ( near * far ) * cz / pixel;
    float outer = max( - bend.x, - bend.y ), inner = max( bend.x, bend.y );
    float line = .4 * smoothstep( 1., 2.6, outer ) + .6 * smoothstep( 4., 11., outer );
    float shine = smoothstep( 1.2, 2.6, inner ) * ( 1. - smoothstep( 14., 40., close ) );
    float keep = min( texture2D( tScene, vUv ).a, min( min( texture2D( tScene, vUv - dx ).a, texture2D( tScene, vUv + dx ).a ), min( texture2D( tScene, vUv - dy ).a, texture2D( tScene, vUv + dy ).a ) ) );
    gl_FragColor = vec4( line * step( .985, keep ) * ( 1. - smoothstep( 24., 62., close ) ), smoothstep( focus.x, focus.y, cz ), shine * step( .985, keep ), 1. );
  }`;

const BRIGHT = `varying vec2 vUv; uniform sampler2D tMap; uniform float threshold;
  void main(){ vec3 c = min( texture2D( tMap, vUv ).rgb, vec3( 6. ) ); float l = max( c.r, max( c.g, c.b ) ); gl_FragColor = vec4( c * smoothstep( threshold, threshold + .55, l ), 1. ); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 px;
  void main(){ vec4 s = texture2D( tMap, vUv ) * 4.; s += texture2D( tMap, vUv + px ) + texture2D( tMap, vUv - px ) + texture2D( tMap, vUv + vec2( px.x, - px.y ) ) + texture2D( tMap, vUv - vec2( px.x, - px.y ) ); gl_FragColor = s / 8.; }`;
const UP = `varying vec2 vUv; uniform sampler2D tMap; uniform sampler2D tSame; uniform vec2 px; uniform float mixIn;
  void main(){ vec4 s = texture2D( tMap, vUv + vec2( - px.x * 2., 0. ) ) + texture2D( tMap, vUv + vec2( px.x * 2., 0. ) ) + texture2D( tMap, vUv + vec2( 0., px.y * 2. ) ) + texture2D( tMap, vUv - vec2( 0., px.y * 2. ) );
    s += 2. * ( texture2D( tMap, vUv + px ) + texture2D( tMap, vUv - px ) + texture2D( tMap, vUv + vec2( px.x, - px.y ) ) + texture2D( tMap, vUv - vec2( px.x, - px.y ) ) ); gl_FragColor = s / 12. * mixIn + texture2D( tSame, vUv ); }`;
// 先把遠景連同「失焦程度」一起存，模糊時清楚的前景才不會暈出去。
const FAR = `varying vec2 vUv; uniform sampler2D tMap; uniform sampler2D tInk;
  void main(){ float k = texture2D( tInk, vUv ).g; gl_FragColor = vec4( min( texture2D( tMap, vUv ).rgb, vec3( 4. ) ) * k, k ); }`;

const FINISH = `varying vec2 vUv; uniform sampler2D tScene; uniform sampler2D tInk; uniform sampler2D tBloom; uniform sampler2D tFar; uniform sampler2D tAO;
  uniform vec2 px; uniform vec2 cell; uniform float ao; uniform float bloom; uniform float exposure; uniform float time; uniform float vignette; uniform float impact; uniform float danger; uniform float dots; uniform float saturation; uniform float calm; uniform vec3 shade; uniform vec3 lift; uniform float aspect;
  float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
  vec3 graded( vec2 uv ){
    vec3 c = texture2D( tScene, uv ).rgb;
    c *= mix( vec3( .5, .46, .62 ), vec3( 1. ), mix( 1., texture2D( tAO, uv ).r, ao ) );
    vec2 q = px * .5;
    vec3 lines = ( texture2D( tInk, uv + q ).rgb + texture2D( tInk, uv - q ).rgb + texture2D( tInk, uv + vec2( q.x, - q.y ) ).rgb + texture2D( tInk, uv - vec2( q.x, - q.y ) ).rgb ) * .25;
    // 凸邊提亮、輪廓壓黑，就是手繪場景的「亮邊＋墨線」。
    c = mix( c, c * 1.35 + vec3( .035, .032, .03 ), smoothstep( .1, .7, lines.b ) * ( 1. - lines.r ) );
    c *= mix( vec3( 1. ), vec3( .11, .085, .16 ), smoothstep( .04, .6, lines.r ) * .92 );
    vec4 blur = texture2D( tFar, uv );
    c = mix( c, blur.rgb / max( blur.a, .001 ), texture2D( tInk, uv ).g * smoothstep( .02, .3, blur.a ) );
    return c + texture2D( tBloom, uv ).rgb * bloom;
  }
  void main(){
    vec2 p = ( vUv - .5 ) * vec2( aspect, 1. ); float r = length( p );
    float split = impact * .008;
    vec3 c = impact > .01 ? vec3( graded( vUv + p * split ).r, graded( vUv ).g, graded( vUv - p * split ).b ) : graded( vUv );
    c *= exposure;
    c = c / pow( 1. + pow( c, vec3( 5. ) ), vec3( .2 ) );
    float l = dot( c, vec3( .25, .6, .15 ) );
    // 場景的彩度壓低一些，人物和發光的招牌才會跳出來。
    c = mix( vec3( l ), c, saturation * mix( 1., calm, texture2D( tScene, vUv ).a * ( 1. - smoothstep( .75, 1., l ) ) ) );
    c = mix( c, c * c * ( 3. - 2. * c ), .28 );
    c = c * mix( shade, vec3( 1. ), smoothstep( .0, .5, l ) ) + lift * ( 1. - smoothstep( 0., .35, l ) );
    float edge = smoothstep( .42, 1.15, r ) * vignette;
    c *= 1. - edge * .5;
    vec2 g = mat2( .7071, - .7071, .7071, .7071 ) * gl_FragCoord.xy / cell.x;
    float dotSize = sqrt( clamp( edge * dots + danger * smoothstep( .3, 1., r ) * .6, 0., .8 ) ) * .62;
    float dotMask = smoothstep( dotSize + .07, dotSize - .07, length( fract( g ) - .5 ) ) * step( .05, dotSize );
    c = mix( c, mix( c * .5, vec3( .9, .18, .05 ), danger * .75 ), dotMask * .6 );
    if( impact > .01 ){
      float a = atan( p.y, p.x ) * 26.; float ray = step( .5, h( vec2( floor( a ), floor( time * 24. ) ) ) ) * smoothstep( .22 + .5 * h( vec2( floor( a ), 3. ) ), .9, r );
      c = mix( c, vec3( step( .32, l ) ), smoothstep( .82, .9, impact ) );
      c = mix( c, vec3( 1. ), ray * min( 1., impact * 1.6 ) );
    }
    gl_FragColor = vec4( max( c, vec3( 0. ) ), 1. );
    #include <colorspace_fragment>
    gl_FragColor.rgb += ( h( gl_FragCoord.xy + fract( time ) * 61. ) - .5 ) * .012;
  }`;

const LEVELS = 5;
export function createPost(renderer, scene, camera, ao) {
  const quad = new FullScreenQuad();
  const half = (depth = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...depth });
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
  const inkTarget = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const downs = Array.from({ length: LEVELS }, () => half());
  const ups = Array.from({ length: LEVELS - 1 }, () => half());
  const far = [half(), half(), half()];
  const ink = pass({ tScene: main.texture, tDepth: main.depthTexture, px: new THREE.Vector2(), near: 0.1, far: 100, pixel: 0.001, focus: new THREE.Vector2(40, 90) }, INK);
  const bright = pass({ tMap: null, threshold: 1.2 }, BRIGHT);
  const down = pass({ tMap: null, px: new THREE.Vector2() }, DOWN);
  const up = pass({ tMap: null, tSame: null, px: new THREE.Vector2(), mixIn: 0.85 }, UP);
  const farPass = pass({ tMap: main.texture, tInk: inkTarget.texture }, FAR);
  const finish = pass({ tScene: main.texture, tInk: inkTarget.texture, tBloom: ups[0].texture, tFar: far[2].texture, tAO: ao.pdRenderTarget.texture, px: new THREE.Vector2(), cell: new THREE.Vector2(6, 6), ao: 1, bloom: 0.5, exposure: 1, time: 0, vignette: 1, impact: 0, danger: 0, dots: 0, saturation: 1.1, calm: 0.76, shade: new THREE.Color('#ffffff'), lift: new THREE.Color('#000000'), aspect: 1 }, FINISH);
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); quad.render(renderer); };
  const size = (t, w, h) => t.setSize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));

  const resize = (w, h) => {
    [main, inkTarget].forEach((t) => size(t, w, h));
    downs.forEach((t, i) => size(t, w / 2 ** (i + 1), h / 2 ** (i + 1)));
    ups.forEach((t, i) => size(t, w / 2 ** (i + 1), h / 2 ** (i + 1)));
    size(far[0], w / 2, h / 2); size(far[1], w / 4, h / 4); size(far[2], w / 2, h / 2);
    [ink, finish].forEach((m) => m.uniforms.px.value.set(1 / w, 1 / h));
    finish.uniforms.aspect.value = w / h;
    finish.uniforms.cell.value.setScalar(Math.max(4, h / 150));
  };
  const half2 = (t, k) => new THREE.Vector2(k / t.width, k / t.height);
  const shrink = (from, to) => { down.uniforms.tMap.value = from.texture; down.uniforms.px.value.copy(half2(from, 1)); draw(down, to); };
  const grow = (from, same, to, k) => { Object.assign(up.uniforms, { tMap: { value: from.texture }, tSame: { value: same }, px: { value: half2(from, 0.5) }, mixIn: { value: k } }); draw(up, to); };
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;

  const render = () => {
    const auto = renderer.autoClear;
    renderer.setRenderTarget(main);
    renderer.render(scene, camera);
    renderer.autoClear = false;
    ink.uniforms.near.value = camera.near; ink.uniforms.far.value = camera.far;
    ink.uniforms.pixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / main.height;
    draw(ink, inkTarget);
    if (ao.enabled) {
      [ao.gtaoMaterial, ao.pdMaterial].forEach((m) => { m.uniforms.tDepth.value = main.depthTexture; });
      ao.render(renderer, null, null);
    }
    finish.uniforms.ao.value = ao.enabled ? 1 : 0;
    bright.uniforms.tMap.value = main.texture;
    draw(bright, downs[0]);
    for (let i = 1; i < LEVELS; i += 1) shrink(downs[i - 1], downs[i]);
    for (let i = LEVELS - 2; i >= 0; i -= 1) grow(i === LEVELS - 2 ? downs[LEVELS - 1] : ups[i + 1], downs[i].texture, ups[i], 0.9);
    draw(farPass, far[0]);
    shrink(far[0], far[1]);
    grow(far[1], blank, far[2], 1);
    draw(finish, null);
    renderer.autoClear = auto;
  };
  return { render, resize, look: finish.uniforms, focus: ink.uniforms.focus.value, bright: bright.uniforms.threshold };
}
