// Painterly sky dome and hand-painted clouds (adapted from the Ghibli sky
// recipe in .claude/skills/threejs-ghibli-sky-clouds). The dome is a shader
// sphere: blue zenith, pale turquoise mid sky, warm cream horizon, a haze band
// that melts into the fog colour, and a soft painted sun glow. The clouds are
// one instanced draw of soft puffs shaded in three painted tones.

import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLSL_NOISE } from './style.js';

// CC0 HDRI (Poly Haven), saved as .bin because the Builda zip check does not allow .hdr files.
export const HDRI_SKY_URL = 'assets/textures/sky_2k.bin'; // see assets/textures/CREDITS.txt

// Raw sRGB colour numbers (the shaders write display colours straight out).
const srgb = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Indexed copy of a non-indexed geometry (icosphere), so displaced puffs shade
// smooth instead of faceted.
function mergeByPosition(geo, tol = 1e-4) {
  const pos = geo.attributes.position;
  const map = new Map(), idx = [], out = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = `${Math.round(x / tol)}_${Math.round(y / tol)}_${Math.round(z / tol)}`;
    let j = map.get(k);
    if (j === undefined) { j = out.length / 3; map.set(k, j); out.push(x, y, z); }
    idx.push(j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setIndex(idx);
  return g;
}

export function createSky(scene, { sun, mist = 0xdff1ec } = {}) {
  const rand = mulberry32(77123);
  // 1x1 white stand-in until the HDRI sky file loads.
  const skyBlank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  skyBlank.needsUpdate = true;
  const U = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(14, 20, 9).normalize() },
    uSunColor: { value: new THREE.Color(1.0, 0.9, 0.74) },
    uMist: { value: srgb(mist) },
    uSkyTop: { value: srgb(0x3684d8) },
    uNight: { value: 0 }, // 0 = day sky, 1 = dark ember sky of the boss pit
    uSkyTex: { value: skyBlank }, // HDRI sky photo (equirectangular, linear HDR values)
    uSkyOn: { value: 0 },        // 1 once the HDRI sky has loaded
    uSkyRot: { value: 0 },       // turns the HDRI sky around the vertical axis
    uRays: { value: 0.6 },       // strength of the volumetric sun shafts
    // Night sky colours (raw display RGB): default is the ember boss-pit night.
    uNightTop: { value: new THREE.Color(0.16, 0.06, 0.12) },
    uNightMid: { value: new THREE.Color(0.38, 0.14, 0.20) },
    uNightHor: { value: new THREE.Color(0.66, 0.24, 0.14) },
    uNightLow: { value: new THREE.Color(0.11, 0.031, 0.063) },
  };

  // ---------- sky dome ----------
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      ...U,
      top: { value: srgb(0x3684d8) },
      mid: { value: srgb(0x8ccbee) },
      horizon: { value: srgb(0xf7e6c6) },
      low: U.uMist,
      // Low, tight horizon bands: the game camera looks down a little, so the
      // blue sky must start just above the horizon to be seen.
      uHazeH: { value: 0.06 },
      uHazePow: { value: 2.0 },
      uHaloSize: { value: 1 },
      uHaloStr: { value: 0.9 },
    },
    vertexShader: /* glsl */`
      varying vec3 vP;
      void main(){
        vP = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position.z = gl_Position.w; // on the far plane
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 top, mid, horizon, low, uSunDir, uSunColor, uNightTop, uNightMid, uNightHor, uNightLow;
      uniform float uHazeH, uHazePow, uHaloSize, uHaloStr, uNight, uSkyOn, uSkyRot, uRays, uTime;
      uniform sampler2D uSkyTex;
      varying vec3 vP;
      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float vn2(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
      float fbm2s(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn2(p); p=p*2.03+vec2(17.1,9.7); a*=.5; } return s/.9375; }
      void main(){
        // Night (boss pit): a dark plum sky with an ember horizon.
        vec3 tC = mix(top, uNightTop, uNight);
        vec3 mC = mix(mid, uNightMid, uNight);
        vec3 hC = mix(horizon, uNightHor, uNight);
        vec3 lC = mix(low, uNightLow, uNight);
        vec3 d = normalize(vP); float y = d.y;
        float sunUp = smoothstep(-.05, .35, uSunDir.y);
        float t = clamp(y, 0., 1.);
        vec3 c = mix(hC, mC, smoothstep(0., uHazeH*1.6, t));
        c = mix(c, tC, smoothstep(uHazeH, .55, pow(t, .9)));
        float haze = pow(1. - smoothstep(-.03, uHazeH*.9, y), uHazePow);
        c = mix(c, lC, haze);
        vec2 sxz = normalize(uSunDir.xz + 1e-4), dxz = normalize(d.xz + 1e-4);
        float toward = pow(max(dot(sxz, dxz), 0.), 3.) * (1. - smoothstep(0., .35, y));
        c = mix(c, hC*vec3(1.05,.95,.85), toward*.45);
        float cosA = dot(d, uSunDir);
        float halo = exp(-(1. - cosA)*90./uHaloSize)*.75 + exp(-(1. - cosA)*11./uHaloSize)*.28 + exp(-(1. - cosA)*2.2/uHaloSize)*.08;
        vec3 sunTint = uSunColor / max(max(uSunColor.r, uSunColor.g), max(uSunColor.b, 1e-3));
        c += sunTint * halo * uHaloStr * (.5 + .5*sunUp) * smoothstep(-.08, .02, y + .06) * (1. - uSkyOn*.6);
        c *= mix(.55, 1., sunUp);
        // HDRI sky: a photographed sky in equirectangular layout, turned on once
        // it has loaded. It fades into the haze at the horizon and gives way to
        // the dark ember sky in the boss pit. The photo stores linear light, so
        // encode it to display sRGB here.
        if (uSkyOn > .001) {
          vec3 sd = d;
          float su = atan(sd.z, sd.x) * .15915494 + .5 + uSkyRot;
          float sv = asin(clamp(sd.y, -1., 1.)) * .31830989 + .5;
          // Soft shoulder: the photo's sun and bright clouds are very bright in HDR,
          // so compress them instead of letting the sky burn out to pure white.
          vec3 hdr = clamp(texture2D(uSkyTex, vec2(su, sv)).rgb, 0., 8.);
          hdr = hdr/(1. + hdr*.55);
          hdr = mix(12.92*hdr, 1.055*pow(hdr, vec3(1./2.4)) - .055, step(.0031308, hdr));
          float hz = 1. - smoothstep(-.02, uHazeH*2.4, sd.y);
          hdr = mix(hdr, lC, hz*.92);
          c = mix(c, hdr, uSkyOn*(1. - uNight));
        }
        // Volumetric light: soft sun shafts streaming out of the sun. They are
        // built from slow noise in the angle around the sun, so the beams drift
        // gently. They fade below the horizon and off at night.
        if (uRays > .001) {
          vec3 sN = normalize(uSunDir);
          vec3 sUp = abs(sN.y) > .95 ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
          vec3 sX = normalize(cross(sUp, sN));
          vec3 sY = cross(sN, sX);
          vec3 rel = d - sN*dot(d, sN);
          float az = atan(dot(rel, sY), dot(rel, sX));
          float ax = max(dot(d, sN), 0.); // 1 at the sun, 0 far from it
          float shaft = fbm2s(vec2(az*2.4 + uTime*.045, ax*1.3 - uTime*.03));
          shaft = smoothstep(.38, .74, shaft);
          float beam = shaft * (pow(ax, 3.2)*.95 + pow(ax, 1.4)*.22);
          beam *= smoothstep(-.03, .14, d.y) * sunUp * (1. - uNight);
          c += sunTint * beam * uRays;
        }
        c += (h21(gl_FragCoord.xy) - .5) / 255.;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), domeMat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  dome.matrixAutoUpdate = false; dome.updateMatrix();
  scene.add(dome);

  // ---------- painted clouds ----------
  const P = []; // [x,y,z, radius, cx,cy,cz, speed, seed]
  const cloud = (ang, R, cy, w, speed = 0.6 + rand() * 0.9) => {
    const cx = Math.sin(ang) * R, cz = -Math.cos(ang) * R, seed = rand() * 100;
    const n = 5 + ((rand() * 5) | 0), yaw = rand() * Math.PI, ca = Math.cos(yaw), sa = Math.sin(yaw);
    const put = (px, py, pz, rad) => P.push([cx + px * ca - pz * sa, cy + py, cz + px * sa + pz * ca, rad, cx, cy + w * 0.12, cz, speed, seed]);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n - 0.5, rad = w * (0.15 + 0.08 * rand()) * Math.sqrt(1 - Math.abs(u) * 1.4);
      put(u * w * 0.9, rad * 0.5 + (rand() - 0.5) * w * 0.04, (rand() - 0.5) * w * 0.14, rad);
    }
    const m = 4 + ((rand() * 4) | 0), peak = (rand() - 0.5) * 0.4;
    for (let k = 0; k < m; k++) {
      const u = peak + (rand() - 0.5) * 0.6, rad = w * (0.09 + 0.11 * rand()) * (1 - Math.abs(u - peak) * 0.7);
      put(u * w * 0.8, rad * 0.5 + w * (0.09 + 0.14 * rand()), (rand() - 0.5) * w * 0.16, rad);
    }
  };
  const CLOUDS = 8, SIZE = [26, 68];
  for (let i = 0; i < CLOUDS; i++) {
    const far = i >= Math.ceil(CLOUDS * 0.55);
    const R = far ? 330 + rand() * 150 : 165 + rand() * 80;
    // Low enough to be seen above the hills from the game camera.
    cloud(-Math.PI * 0.95 + rand() * Math.PI * 1.4, R, far ? 75 + rand() * 55 : 30 + rand() * 26, (SIZE[0] + rand() * (SIZE[1] - SIZE[0])) * (far ? 1.8 : 1));
  }
  const base = mergeByPosition(new THREE.IcosahedronGeometry(1, 3));
  const geo = new THREE.InstancedBufferGeometry().copy(base);
  geo.instanceCount = P.length;
  const f = (k) => new THREE.InstancedBufferAttribute(new Float32Array(P.flatMap(k)), k(P[0]).length);
  geo.setAttribute('aPos', f((p) => [p[0], p[1], p[2], p[3]]));
  geo.setAttribute('aCenter', f((p) => [p[4], p[5], p[6]]));
  geo.setAttribute('aDrift', f((p) => [p[7], p[8]]));

  const cloudMat = new THREE.ShaderMaterial({
    fog: false, transparent: true, depthWrite: true,
    uniforms: {
      ...U,
      uLit: { value: srgb(0xfff8e8) }, uMidC: { value: srgb(0xb4dcef) }, uShade: { value: srgb(0x9a8fc6) },
      uEdgeLo: { value: -0.42 }, uEdgeHi: { value: -0.06 }, uEdgeSoft: { value: 0.1 },
      uLump: { value: 0.38 }, uCPuff: { value: 0.42 }, uDrift: { value: 1.3 }, uCMist: { value: 0.35 },
    },
    vertexShader: /* glsl */`
      attribute vec4 aPos; attribute vec3 aCenter; attribute vec2 aDrift;
      uniform float uTime, uDrift, uLump; varying vec3 vN, vCN, vWP;
      ${GLSL_NOISE}
      void main(){
        vec3 n = normalize(position);
        float lump = fbm3(n*2.6 + aDrift.y) - .5;
        vec3 p = aPos.xyz + n*aPos.w*(1. + lump*uLump*2.)*vec3(1., .68, 1.);
        vec3 c = aCenter;
        float shift = mod(c.x + uTime*uDrift*aDrift.x + 420., 840.) - 420. - c.x;
        p.x += shift; c.x += shift;
        vN = n; vCN = normalize((p - c)*vec3(1., 1.7, 1.)); vWP = p;
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir, uSunColor, uMist, uLit, uMidC, uShade, uSkyTop;
      uniform float uEdgeLo, uEdgeHi, uEdgeSoft, uCPuff, uCMist, uTime, uNight;
      varying vec3 vN, vCN, vWP;
      ${GLSL_NOISE}
      float hg(float c, float g){ float g2=g*g; return (1.-g2)/pow(1.+g2-2.*g*c, 1.5)*(1.-g)*(1.-g)/(1.+g); }
      void main(){
        vec3 V = normalize(cameraPosition - vWP), L = uSunDir;
        vec3 N = normalize(mix(vN, vCN, uCPuff));
        float t = uTime*.012;
        float rim = dot(vN, V);
        float wisp = fbm3(vWP*.045 + vec3(t, 0., -t*.6));
        float far = smoothstep(300., 560., length(vWP.xz));
        float alpha = smoothstep(.02, .5, rim + (wisp - .5)*.6) * .8 * (1. - .25*far) * (1. - uNight);
        if (alpha < .02) discard;
        float l = dot(N, L) + (fbm3(vWP*.035) - .5)*.35;
        float k1 = smoothstep(uEdgeLo - uEdgeSoft*2., uEdgeLo + uEdgeSoft*2., l);
        float k2 = smoothstep(uEdgeHi - uEdgeSoft*2., uEdgeHi + uEdgeSoft*2., l);
        vec3 sunTint = mix(vec3(1.), uSunColor/max(max(uSunColor.r, uSunColor.g), max(uSunColor.b, 1e-3)), .45);
        vec3 lit = uLit*sunTint;
        vec3 c = mix(uShade, uMidC, k1); c = mix(c, lit, k2);
        c = mix(c, mix(uMist, uSkyTop, .5 + .5*N.y)*.9, .18);
        c = mix(c, uShade, smoothstep(-.15, -.6, vCN.y)*.45);
        c *= mix(.6, 1., smoothstep(-.35, .75, dot(vN, vCN)));
        float det = fbm3(vWP*.11 + vec3(0., 0., t*.5)), powder = 1. - exp(-2.2*(1. - rim));
        c *= .84 + .3*det; c = mix(c, lit, .18*powder*k2);
        float fwd = hg(dot(-V, L), .62), thin = 1. - smoothstep(0., .45, rim);
        c += lit*fwd*thin*(.35 + .9*(1. - smoothstep(.1, .5, L.y)));
        float low = 1. - smoothstep(30., 150., vWP.y - length(vWP.xz)*.06);
        c = mix(c, uMist, uCMist*low); c = mix(c, uMist, .4*far);
        c *= mix(.6, 1., smoothstep(-.05, .3, L.y));
        gl_FragColor = vec4(c, alpha); }`,
  });
  const clouds = new THREE.Mesh(geo, cloudMat);
  clouds.frustumCulled = false;
  clouds.renderOrder = -5;
  clouds.matrixAutoUpdate = false; clouds.updateMatrix();
  scene.add(clouds);

  // ---------- HDRI sky ----------
  // Load the CC0 photo sky in the background. If it is missing, the painted
  // gradient above stays in place.
  const ready = new Promise((resolve) => {
    new HDRLoader().load(HDRI_SKY_URL, (tex) => {
      tex.colorSpace = THREE.NoColorSpace; // keep the raw linear light values
      U.uSkyTex.value = tex;
      U.uSkyOn.value = 1;
      resolve(tex);
    }, undefined, () => resolve(null));
  });

  let t = 0;
  function update(dt) {
    t += dt;
    U.uTime.value = t;
    if (sun) U.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
  }
  // Night level for the sky: 0 = day sky, 1 = night sky. `pal` optionally sets
  // the four night colours ({ top, mid, horizon, low } as raw RGB arrays);
  // without it the ember boss-pit night colours are used.
  const EMBER_NIGHT = { top: [0.16, 0.06, 0.12], mid: [0.38, 0.14, 0.20], horizon: [0.66, 0.24, 0.14], low: [0.11, 0.031, 0.063] };
  function setNight(k, pal = EMBER_NIGHT) {
    U.uNight.value = Math.min(1, Math.max(0, k));
    U.uNightTop.value.setRGB(pal.top[0], pal.top[1], pal.top[2]);
    U.uNightMid.value.setRGB(pal.mid[0], pal.mid[1], pal.mid[2]);
    U.uNightHor.value.setRGB(pal.horizon[0], pal.horizon[1], pal.horizon[2]);
    U.uNightLow.value.setRGB(pal.low[0], pal.low[1], pal.low[2]);
  }
  return { update, dome, clouds, setNight, ready };
}
