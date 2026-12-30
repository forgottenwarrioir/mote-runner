// Post-processing: screen-space distortion (gravitational lensing, shockwave
// ripples, dimensional tears), restrained chromatic aberration, a global
// tint / flash / darken / invert channel for ultimates, then bloom.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const MAX_DISTORT = 12;
export const DistortKind = Object.freeze({ LENS: 0, RIPPLE: 1, TEAR: 2 });

export const DistortionShader = {
  uniforms: {
    tDiffuse: { value: null },
    uCount: { value: 0 },
    uPts: { value: Array.from({ length: MAX_DISTORT }, () => new THREE.Vector4()) },
    uKind: { value: new Float32Array(MAX_DISTORT) },
    uPhase: { value: new Float32Array(MAX_DISTORT) },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    uTint: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFlash: { value: new THREE.Vector4(0, 0, 0, 0) },
    uDarken: { value: 0 },
    uInvert: { value: 0 },
    uChroma: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform int uCount;
    uniform vec4 uPts[${MAX_DISTORT}];
    uniform float uKind[${MAX_DISTORT}];
    uniform float uPhase[${MAX_DISTORT}];
    uniform float uAspect, uTime, uDarken, uInvert, uChroma;
    uniform vec4 uTint, uFlash;
    varying vec2 vUv;
    void main(){
      vec2 off = vec2(0.0);
      float chroma = uChroma;
      for (int i = 0; i < ${MAX_DISTORT}; i++){
        if (i >= uCount) break;
        vec4 P = uPts[i];
        vec2 d = vUv - P.xy; d.x *= uAspect;
        float r = length(d);
        vec2 n = r > 1e-5 ? d / r : vec2(0.0);
        float k = uKind[i];
        if (k < 0.5) {               // LENS: pinch + swirl toward a gravitational centre
          float f = smoothstep(P.z, 0.0, r);
          off += n * f * f * P.w * P.z * 0.6;
          float sw = f * f * P.w * 2.5;
          vec2 rd = vec2(d.x * cos(sw) - d.y * sin(sw), d.x * sin(sw) + d.y * cos(sw));
          off += (rd - d) * 0.5;
          chroma += f * P.w * 0.5;
        } else if (k < 1.5) {        // RIPPLE: travelling refraction ring
          float R = uPhase[i] * P.z;
          float w = P.z * 0.07 + 0.004;
          float band = exp(-pow((r - R) / w, 2.0));
          off += n * band * P.w * 0.035;
          chroma += band * P.w * 0.4;
        } else {                     // TEAR: jagged angular shearing (reality break)
          float a = atan(d.y, d.x);
          float f = smoothstep(P.z, P.z * 0.2, r);
          float jag = floor(a * 6.0 / 3.14159 + uTime * 0.5);
          float s = fract(sin(jag * 91.7) * 4375.5) - 0.5;
          off += vec2(-n.y, n.x) * s * f * P.w * 0.06 + n * sin(r * 40.0 - uTime * 10.0) * f * P.w * 0.006;
          chroma += f * P.w;
        }
      }
      off.x /= uAspect;
      vec2 uv = vUv + off;
      vec2 cd = (vUv - 0.5) * min(chroma, 1.5) * 0.006;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + cd).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - cd).b;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col *= 1.0 - uDarken * (1.0 - smoothstep(0.7, 2.0, lum));   // darken the world, keep emissive VFX
      col = mix(col, uTint.rgb * (0.4 + lum), uTint.a);
      col = mix(col, vec3(1.0) - clamp(col, 0.0, 1.0), uInvert);
      col += uFlash.rgb * uFlash.a;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, { bloom = true } = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const distortion = new ShaderPass(DistortionShader);
  composer.addPass(distortion);
  let bloomPass = null;
  if (bloom) {
    bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.85, 0.55, 0.82);
    composer.addPass(bloomPass);
  }
  composer.addPass(new OutputPass());
  return { composer, distortion, bloomPass };
}
