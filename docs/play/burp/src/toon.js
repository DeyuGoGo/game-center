// 卡通上色：直接改 three.js 標準材質的受光公式，全場景一次換成兩階明暗。
import * as THREE from 'three';

const C = THREE.ShaderChunk;
const swap = (chunk, from, to) => {
  if (!C[chunk].includes(from)) throw new Error(`three.js 的 ${chunk} 改版了，卡通上色接不上`);
  C[chunk] = C[chunk].replace(from, to);
};

// 全場景共用：太陽方向、輪廓光兩側的顏色、主角在鏡頭座標的位置（w 是要不要看穿遮擋物）。
export const light = { sun: { value: new THREE.Vector3(0, 1, 0) }, rimA: { value: new THREE.Color('#ffffff') }, rimB: { value: new THREE.Color('#ffffff') }, rim: { value: 0.4 }, see: { value: new THREE.Vector4(0, 0, -1, 0) } };

// 會擋到鏡頭的東西用網點化掉：dotted 是網點，tooNear 是貼到鏡頭前、又不是主角本人的程度。
const VEIL = `uniform vec4 seeAt;
  float dotted(){ vec2 a = floor( gl_FragCoord.xy * .5 ), b = floor( gl_FragCoord.xy ); return fract( a.x * .5 + a.y * a.y * .75 ) * .25 + fract( b.x * .5 + b.y * b.y * .75 ) + .03; }
  float tooNear( float from, float to ){ float d = 1. / gl_FragCoord.w; return ( 1. - smoothstep( from, to, d ) ) * step( d, - seeAt.z - .8 ) * seeAt.w; }`;
C.lights_pars_begin = `float toonKey = 1.0; float toonLit = 0.0; float toonEdge = 0.0;
#if defined( PAINT ) || defined( SEE ) || defined( FIGURE )
  ${VEIL}
#endif
#ifdef PAINT
  uniform sampler2D brushMap;
  float brush( vec3 x ){ vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); vec2 pair = textureLod( brushMap, ( i.xy + vec2( 37., 17. ) * i.z + f.xy + .5 ) / 256., 0. ).yx; return mix( pair.x, pair.y, f.z ); }
#endif
${C.lights_pars_begin}`;
// 邊緣取樣會把頂點顏色外插成負值，乘方後會變成亮點，先夾住。
C.color_fragment += '\ndiffuseColor.rgb = max( diffuseColor.rgb, vec3( 0.0 ) );';
// 不會動的場景加手繪感：大塊筆觸、直向雨痕、貼近地面的髒污。
C.normal_fragment_maps += `
#if defined( PAINT ) || defined( SEE )
  vec3 paintAt = cameraPosition - transpose( mat3( viewMatrix ) ) * vViewPosition;
#endif
#ifdef PAINT
  float upward = abs( dot( normal, mat3( viewMatrix ) * vec3( 0., 1., 0. ) ) );
  float strokes = smoothstep( .38, .62, brush( paintAt * vec3( 1.1, 1.6, 1.1 ) + brush( paintAt * 3.7 ) * .9 ) ) - .5;
  float streaks = smoothstep( .45, .8, brush( paintAt * vec3( 5.5, .45, 5.5 ) ) ) * ( 1. - upward );
  float grime = ( 1. - smoothstep( .05, 1.5, paintAt.y + strokes * .5 ) ) * ( 1. - upward );
  diffuseColor.rgb *= 1. + strokes * .11 - streaks * .1;
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( .62, .58, .68 ), grime * .62 );
  diffuseColor.rgb *= mix( vec3( 1. ), strokes > 0. ? vec3( 1.03, 1., .96 ) : vec3( .96, .99, 1.05 ), .8 );
#endif
#if defined( PAINT ) || defined( SEE )
  // 擋在鏡頭和主角之間的東西，用網點挖一個洞；車子貼到鏡頭前就整片化掉。
  float seeHole = 0.;
  if ( seeAt.w > 0. && - vViewPosition.z > seeAt.z + .75 && paintAt.y > .3 ) {
    vec2 off = ( vViewPosition.xy * seeAt.z / vViewPosition.z - seeAt.xy ) / vec2( .66, 1.1 );
    seeHole = ( 1. - smoothstep( .72, 1.12, length( off ) ) ) * seeAt.w;
    #ifdef SEE
      seeHole = max( seeHole, tooNear( 1.7, 3.2 ) );
    #endif
    if ( seeHole * .9 > dotted() ) discard;
  }
#endif
#ifdef FIGURE
  if ( tooNear( .9, 1.8 ) * .95 > dotted() ) discard;
#endif`;
swap('lights_fragment_begin', 'IncidentLight directLight;', 'IncidentLight directLight; toonKey = 0.0;');
// 照不到的點光源直接跳過，省下整段反光計算。
swap('lights_fragment_begin', 'RE_Direct( directLight, geometryPosition', 'if ( directLight.visible ) RE_Direct( directLight, geometryPosition');
// 陽光（第一盞平行光）切成硬邊；補光只切一半；點光源維持柔和。
swap('lights_fragment_begin', 'directionalLight = directionalLights[ i ];', 'directionalLight = directionalLights[ i ]; toonKey = float( UNROLLED_LOOP_INDEX == 0 ) * 0.5 + 0.5;');
swap('lights_physical_pars_fragment', `	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;`, `	float rawNL = dot( geometryNormal, directLight.direction );
	#ifdef FIGURE
		float hard = smoothstep( 0.04, 0.11, rawNL );
		float dotNL = toonKey > 0.75 ? mix( 0.14, 0.86, hard ) : toonKey > 0.25 ? mix( 0.42, 1.0, smoothstep( 0.02, 0.1, rawNL ) ) : 0.35 + 0.35 * rawNL;
	#else
		float hard = smoothstep( 0.0, 0.07, rawNL );
		float dotNL = toonKey > 0.75 ? hard * ( 0.8 + 0.2 * rawNL ) : saturate( rawNL );
	#endif
	#ifdef FIGURE
		if ( toonKey > 0.75 ) toonEdge = ( 1.0 - smoothstep( 0.0, 0.16, abs( rawNL - 0.03 ) ) ) * saturate( directLight.color.r );
	#endif
	if ( toonKey > 0.75 ) toonLit = hard * saturate( max( directLight.color.r, directLight.color.b ) );
	vec3 irradiance = dotNL * directLight.color;`);
swap('lights_physical_pars_fragment', '	reflectedLight.directSpecular += irradiance * BRDF_GGX_Multiscatter( directLight.direction, geometryViewDir, geometryNormal, material );', `	#ifndef FIGURE
		vec3 shine = BRDF_GGX_Multiscatter( directLight.direction, geometryViewDir, geometryNormal, material );
		// 亮塊有硬邊也有上限，磨亮的地板才不會爆成一團白光。
		reflectedLight.directSpecular += irradiance * min( shine, vec3( 0.22 ) ) * mix( 1.0, smoothstep( 0.12, 0.2, max( shine.r, shine.g ) ), step( 0.75, toonKey ) );
	#endif`);
// 暗部不是變灰，而是更濃：同一個顏色再疊一次自己。
C.lights_fragment_end += `
	#ifdef FIGURE
		float ambient = dot( reflectedLight.indirectDiffuse, vec3( 0.3, 0.55, 0.15 ) ); float own = max( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ), 0.004 );
		reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, ambient / own * diffuseColor.rgb, 0.45 ) * mix( pow( max( diffuseColor.rgb, vec3( 0.02 ) ), vec3( 0.36 ) ), vec3( 1.0 ), toonLit );
		reflectedLight.indirectDiffuse = max( reflectedLight.indirectDiffuse, diffuseColor.rgb * 0.34 + vec3( 0.006, 0.005, 0.012 ) );
		reflectedLight.indirectSpecular *= 0.0;
	#else
		reflectedLight.indirectDiffuse *= mix( pow( max( diffuseColor.rgb, vec3( 0.03 ) ), vec3( 0.16 ) ), vec3( 1.0 ), toonLit );
	#endif`;
swap('opaque_fragment', 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
	#ifdef FIGURE
		// 人物再亮也留得住膚色和布料的顏色，不會被燈照到發白。
		float peak = max( max( outgoingLight.r, outgoingLight.g ), outgoingLight.b );
		if ( peak > 0.72 ) outgoingLight *= ( 0.72 + 0.34 * ( 1.0 - exp( ( 0.72 - peak ) * 1.7 ) ) ) / peak;
		// 明暗交界多一道更濃更暖的邊，皮膚才像透光。
		outgoingLight *= mix( vec3( 1.0 ), vec3( 1.05, 0.84, 0.86 ), toonEdge * 0.5 * smoothstep( 0.0, 0.12, diffuseColor.r - diffuseColor.b * 0.96 ) );
		vec3 rimView = normalize( vViewPosition );
		float rimEdge = smoothstep( 0.6, 0.72, 1.0 - saturate( dot( normal, rimView ) ) ) * smoothstep( -0.6, 0.35, normal.y );
		outgoingLight += rimEdge * toonRim * mix( toonRimA, toonRimB, smoothstep( -0.25, 0.25, normal.x ) ) * ( 0.5 + 0.5 * diffuseColor.rgb ) * ( 1.0 - 0.6 * dot( diffuseColor.rgb, vec3( 0.333 ) ) ); // 淺色頭髮的邊緣光收弱，才不會糊成白光
	#endif
	gl_FragColor = vec4( outgoingLight, diffuseColor.a );
	#if defined( NO_INK ) || defined( FIGURE )
		gl_FragColor.a = 0.0;
	#elif defined( OPAQUE ) && ( defined( PAINT ) || defined( SEE ) )
		if ( seeHole > 0. ) gl_FragColor.a = 0.0;
	#endif`);
swap('shadowmap_pars_fragment', 'return mix( 1.0, shadow, shadowIntensity );', 'return mix( 1.0, smoothstep( 0.18, 0.82, shadow ), shadowIntensity );');
// 人物整個人只取一點判斷在不在陰影裡，臉上才不會有髒髒的鋸齒影子。
swap('shadowmap_vertex', '			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );', `			#ifdef FIGURE
				shadowWorldPosition = vec4( modelMatrix[ 3 ].xyz + vec3( 0.0, 1.15, 0.0 ) + toonSun * 1.05, 1.0 );
			#else
				shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			#endif`);

// 人物材質：沒有反光，只有兩階明暗和邊緣光。
export function figureMaterial(options = {}, extra) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, ...options });
  m.defines.FIGURE = '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { toonSun: light.sun, toonRimA: light.rimA, toonRimB: light.rimB, toonRim: light.rim, seeAt: light.see });
    s.vertexShader = `uniform vec3 toonSun;\n${s.vertexShader}`;
    s.fragmentShader = `uniform vec3 toonRimA; uniform vec3 toonRimB; uniform float toonRim;\n${s.fragmentShader}`;
    extra?.(s);
  };
  m.customProgramCacheKey = () => `figure${extra ?? ''}`;
  return m;
}

// 墨線外殼：把模型沿法線撐開一點、只畫背面，近看線條粗細固定。
export function inkMaterial(width = 1, tint = 'vec3( 0.2, 0.14, 0.2 )') {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  m.defines = { NO_INK: '' };
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 inkNormal = normalize( normalMatrix * objectNormal );
      mvPosition.xyz += inkNormal * clamp( - mvPosition.z, 1.2, 9.0 ) * ${(0.00074 * width).toFixed(6)};
      gl_Position = projectionMatrix * mvPosition;`);
    s.uniforms.seeAt = light.see;
    s.fragmentShader = `${VEIL}\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>\nif ( tooNear( .9, 1.8 ) * .95 > dotted() ) discard;\ndiffuseColor.rgb = pow( diffuseColor.rgb, vec3( 1.5 ) ) * ${tint} + vec3( 0.006, 0.003, 0.012 );`);
  };
  m.customProgramCacheKey = () => `ink${width}${tint}`;
  return m;
}

// 筆觸用的雜訊圖：綠色通道是紅色通道位移後的樣子，取一次就等於上下兩層。
const brushMap = (() => {
  const N = 256; const value = Uint8Array.from({ length: N * N }, (_, i) => (Math.sin(i * 12.9898 + Math.floor(i / N) * 78.233) * 43758.5453 % 1 + 1) % 1 * 255); const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) data.set([value[y * N + x], value[((y - 17 + N) % N) * N + ((x - 37 + N) % N)], 0, 255], (y * N + x) * 4);
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { value: t };
})();

// 同一個材質的另一個版本，每個只做一份：PAINT 是不會動的手繪場景，SEE 是會動、但擋到人要能看穿的車。
const variant = (define) => { const done = new WeakMap(); return (material) => {
  if (!material.isMeshStandardMaterial || (define === 'PAINT' && material.transparent)) return material;
  if (!done.has(material)) {
    const m = material.clone();
    m.defines = { ...material.defines, [define]: '' };
    m.onBeforeCompile = (s) => { s.uniforms.brushMap = brushMap; s.uniforms.seeAt = light.see; };
    // 發光強度會隨時間變，兩份材質要一起動。
    Object.defineProperty(m, 'emissiveIntensity', { get: () => material.emissiveIntensity, set: (v) => { material.emissiveIntensity = v; } });
    done.set(material, m);
  }
  return done.get(material);
}; };
export const paint = variant('PAINT');
export const seeThrough = variant('SEE');
export const noInk = (m) => { m.defines = { ...m.defines, NO_INK: '' }; return m; };
