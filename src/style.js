// Stylised semi-realistic look, shared by the whole game.
// One onBeforeCompile helper adds gentle banded light (kept subtle, so PBR
// normal/roughness maps still read), a warm shadow fill, a soft sunlit rim,
// fine brush mottling and small roughness break-up so surfaces never look
// plastic. Shaders keep three's shadows, fog, instancing, textures and tone
// mapping. Foliage (grass tufts, flowers) can also sway in the wind.

import * as THREE from 'three';

export const STYLE = {
  uTime: { value: 0 },
  uSunLum: { value: 2.3 },
  uBands: { value: 4 },
  uSoft: { value: 0.32 },
  uToonMix: { value: 0.4 },
  uRim: { value: 0.2 },
  uRimColor: { value: new THREE.Color(0xffe6b8) },
  uShadowFill: { value: new THREE.Color(0xa8b6d8) },
  uShadowFillK: { value: 0.1 },
  uWind: { value: 1 },
  uSway: { value: 1 },
  uFlutter: { value: 0.03 },
};

// The sun's brightness, so the shadow fill knows what "full sun" means.
export function styleSetSun(sun) {
  const c = sun.color;
  STYLE.uSunLum.value = Math.max(1e-3, (c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722) * sun.intensity);
}

// Wind clock for swaying foliage.
export function styleSetTime(t) {
  STYLE.uTime.value = t;
}

// Ambient occlusion contact spots on the ground: x, z, radius, strength.
// The world fills the nearest spots; ground materials darken around them.
export const AO = {
  uAOProps: { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 0, 0)) },
};

// Value noise with no divisions (no Inf specks). Shared with the sky clouds.
export const GLSL_NOISE = /* glsl */`
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
  float fbm2(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,9.7); a*=.5; } return s/.97; }
  float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); vec3 u=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),u.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),u.x), u.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),u.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),u.x), u.y), u.z); }
  float fbm3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.07+vec3(11.3,7.1,5.9); a*=.5; } return s/.9375; }`;

const GLSL_WIND = /* glsl */`
  vec3 windOffset(vec3 wp, float w, float fw){
    float t = uTime;
    float gust = .55 + .45*sin(t*.35 + wp.x*.05)*sin(t*.23 + wp.z*.07);
    float sway = sin(t*1.6 + wp.x*.55 + wp.z*.35) + .35*sin(t*3.7 + wp.x*1.9 - wp.z*1.3);
    vec3 o = vec3(.55, 0., .35)*sway*gust*w*uSway;
    float fl = sin(t*6.3 + wp.x*7.1 + wp.y*4.3 + wp.z*5.7)*(.55 + .45*sin(t*2.9 + wp.z*3.1 + wp.x*1.7));
    o += vec3(.5, .8, .5)*fl*fw*uFlutter*(.4 + .6*gust);
    return o*uWind; }`;

const PARS = /* glsl */`
  uniform float uPuff, uBands, uSoft, uToonMix, uRim, uShadowFillK, uSunLum;
  uniform vec3 uRimColor, uShadowFill;`;

// Injected after lights_physical_pars_fragment (needs PhysicalMaterial and RE_Direct_Physical).
const GLSL_LIT = /* glsl */`
  float toonRamp(float x){ float n = max(uBands, 1.); float s = pow(x, .85)*n; float f = floor(s);
    float t = smoothstep(.5-uSoft, .5+uSoft, fract(s)); return mix(x, clamp((f+t)/n, 0., 1.), uToonMix); }
  float gLit = 0.; // NdotL x shadow of the sun, read by the fill pass
  void RE_Direct_Toon(const in IncidentLight dl, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gcn, const in PhysicalMaterial m, inout ReflectedLight rl){
    float ndl = saturate(dot(gn, dl.direction));
    gLit = max(gLit, ndl*saturate(dot(dl.color, vec3(.2126,.7152,.0722))/max(uSunLum, 1e-3)));
    IncidentLight tl = dl;
    #ifdef G_TOON
      tl.color *= clamp(toonRamp(ndl)/max(ndl, 1e-3), 0., 4.); // RE_Direct re-applies the cosine, so the band replaces it
    #endif
    RE_Direct_Physical(tl, gp, gn, gv, gcn, m, rl);
  }`;

// Patch one MeshStandardMaterial. Options:
//   toon  - painted light bands        rim  - soft warm rim glow on outlines
//   fill  - warm fill in the shadows   brush - painted colour mottling (world objects)
//   bump  - procedural normal mapping strength from the same noise (0 = off)
//   ao    - ambient occlusion strength (0 = off): darkens noise crevices
//   aoContact - also darken the ground around the nearest objects (AO.uAOProps)
//   wind / flutter - GLSL weight expressions for foliage sway (world space)
export function toonify(mat, o = {}) {
  const opts = { toon: true, rim: true, fill: true, ...o };
  const key = JSON.stringify(opts);
  mat.customProgramCacheKey = () => 'painted:' + key;
  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, renderer) => {
    if (opts.uniforms) Object.assign(sh.uniforms, opts.uniforms);
    Object.assign(sh.uniforms, STYLE);
    sh.uniforms.uPuff = sh.uniforms.uPuff || { value: 0 }; // unused by default; keeps PARS valid
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uWind, uSway, uFlutter; varying vec3 vWPos; varying vec3 vLocal;
        ${GLSL_NOISE} ${GLSL_WIND}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLocal = position;`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix*mvPosition;
        #endif
        vec4 wPos = modelMatrix*mvPosition;
        ${opts.wind || opts.flutter ? `wPos.xyz += windOffset(wPos.xyz, ${opts.wind || '0.'}, ${opts.flutter || '0.'});` : ''}
        vWPos = wPos.xyz;
        mvPosition = viewMatrix*wPos;
        gl_Position = projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>', `
        #if defined( USE_SHADOWMAP ) || defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
          vec4 worldPosition = wPos;
        #endif`);
    if (opts.uniforms) Object.assign(sh.uniforms, opts.uniforms);
    if (opts.aoContact) sh.uniforms.uAOProps = AO.uAOProps;
    const aoN = Number(opts.ao) || 0;
    if (!sh.fragmentShader.includes('#include <common>')) return;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${opts.toon ? '#define G_TOON' : ''}
      ${opts.aoContact ? `uniform vec4 uAOProps[${AO.uAOProps.value.length}];` : ''}
      uniform float uTime; varying vec3 vWPos; varying vec3 vLocal; ${PARS} ${GLSL_NOISE}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        ${GLSL_LIT}`)
      .replace('#include <lights_fragment_begin>',
        THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,', 'RE_Direct_Toon( directLight,'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          ${opts.fill !== false ? 'reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb)*uShadowFill*uShadowFillK*(1. - gLit)*PI;' : ''}
          ${opts.rim ? `#if NUM_DIR_LIGHTS > 0
            float rimF = pow(1. - saturate(dot(normal, geometryViewDir)), 3.)*uRim*(.3 + .7*saturate(dot(normal, directionalLights[0].direction) + .3));
            reflectedLight.indirectDiffuse += uRimColor*rimF*(.4 + diffuseColor.rgb);
          #endif` : ''}
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opts.brush ? `{ float b1 = fbm2(vWPos.xz*.35 + vWPos.y*.21); float b2 = vn(vWPos.xz*1.1 + vWPos.y*.8);
          diffuseColor.rgb *= .9 + .18*b1 + .05*b2; }` : ''}
        ${aoN > 0 ? `{ // Ambient occlusion: darken noise crevices, and the ground where objects meet it.
          float aon = fbm2(vWPos.xz*1.0 + vWPos.y*0.55)*0.6 + vn3(vWPos*2.5)*0.4;
          float aoF = mix(1., smoothstep(.24, .72, aon), ${aoN.toFixed(3)});
          ${opts.aoContact ? `for (int i = 0; i < ${AO.uAOProps.value.length}; i++) {
            vec4 pr = uAOProps[i]; float rr = max(pr.z, 0.001);
            float pd = length(vWPos.xz - pr.xy);
            aoF *= 1. - pr.w * (1. - smoothstep(rr*.3, rr, pd));
          }` : ''}
          diffuseColor.rgb *= aoF; }` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${opts.rough === false ? '' : 'roughnessFactor = clamp(roughnessFactor * (.84 + .32*vn3(vWPos*2.3)), 0.04, 1.);'}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${opts.bump ? `{ // Procedural normal mapping: bump the surface normal by the slope of a noise height field.
          float gh = fbm2(vWPos.xz * 1.0 + vWPos.y * 0.55) * 0.6 + vn3(vWPos * 2.5) * 0.4;
          vec3 gDPx = dFdx(-vViewPosition), gDPy = dFdy(-vViewPosition);
          float gDHx = dFdx(gh), gDHy = dFdy(gh);
          vec3 gR1 = cross(gDPy, normal), gR2 = cross(normal, gDPx);
          float gDet = dot(gDPx, gR1);
          vec3 gGrad = sign(gDet) * (gDHx * gR1 + gDHy * gR2);
          normal = normalize(abs(gDet) * normal - ${Number(opts.bump).toFixed(3)} * gGrad);
        }` : ''}`);
    if (prevCompile) prevCompile(sh, renderer);
  };
  return mat;
}

// Patch every unique standard material under a scene object (world, runner).
export function toonifyTree(root, o = {}) {
  const seen = new Set();
  root.traverse((obj) => {
    const mat = obj.material;
    if (!mat || seen.has(mat)) return;
    seen.add(mat);
    if (Array.isArray(mat)) return;
    if (mat.isMeshStandardMaterial) toonify(mat, typeof o === 'function' ? o(mat, obj) : o);
  });
  return root;
}
