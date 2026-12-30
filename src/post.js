// Lightweight post-processing for desktop: bright-pass bloom on hot and
// emissive pixels, then a soft colour grade, vignette and fine grain.
// The scene is drawn into an MSAA render target, blurred at half resolution
// and put together in one final pass. Phones skip this and draw straight
// to the screen (see createPost({ enabled })).

import * as THREE from 'three';

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const BRIGHT = /* glsl */`
  uniform sampler2D tScene; uniform vec2 uTexel; uniform float uThreshold, uKnee;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    c += texture2D(tScene, vUv + uTexel * vec2(1.5, 0.5)).rgb;
    c += texture2D(tScene, vUv + uTexel * vec2(-1.5, -0.5)).rgb;
    c += texture2D(tScene, vUv + uTexel * vec2(-0.5, 1.5)).rgb;
    c += texture2D(tScene, vUv + uTexel * vec2(0.5, -1.5)).rgb;
    c *= 0.2;
    float l = max(c.r, max(c.g, c.b));
    float k = smoothstep(uThreshold, uThreshold + uKnee, l);
    gl_FragColor = vec4(c * k, 1.0);
  }
`;

const BLUR = /* glsl */`
  uniform sampler2D tDiffuse; uniform vec2 uDir;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;
    c += (texture2D(tDiffuse, vUv + uDir * 1.3846).rgb + texture2D(tDiffuse, vUv - uDir * 1.3846).rgb) * 0.316216;
    c += (texture2D(tDiffuse, vUv + uDir * 3.2308).rgb + texture2D(tDiffuse, vUv - uDir * 3.2308).rgb) * 0.070270;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const COMPOSITE = /* glsl */`
  uniform sampler2D tScene, tBloom, tOverlay; uniform vec2 uRes, uTexel;
  uniform float uTime, uBloom, uVignette, uGrain, uSat, uContrast, uSharpen, uTemp;
  uniform vec3 uLift, uGamma, uGain;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    // DLSS-style sharpening (RCAS): recover detail lost to lower-resolution rendering.
    // Sharpen edges based on local contrast so flat areas stay smooth.
    if (uSharpen > 0.0) {
      vec3 up = texture2D(tScene, vUv + vec2(0.0, uTexel.y)).rgb;
      vec3 down = texture2D(tScene, vUv - vec2(0.0, uTexel.y)).rgb;
      vec3 left = texture2D(tScene, vUv - vec2(uTexel.x, 0.0)).rgb;
      vec3 right = texture2D(tScene, vUv + vec2(uTexel.x, 0.0)).rgb;
      vec3 minC = min(c, min(min(up, down), min(left, right)));
      vec3 maxC = max(c, max(max(up, down), max(left, right)));
      vec3 contrast = maxC - minC;
      float sharpen = uSharpen * (0.6 + 0.4 * (1.0 - smoothstep(0.0, 0.3, max(contrast.r, max(contrast.g, contrast.b)))));
      vec3 edge = c * 4.0 - (up + down + left + right);
      c = clamp(c + edge * sharpen, 0.0, 1.0);
    }
    vec3 b = texture2D(tBloom, vUv).rgb;
    c += b * uBloom;
    // Colour grade: white balance, then lift / gamma / gain
    // (lift = shadows, gain = highlights, gamma = mid tones).
    c *= vec3(1.0 + uTemp, 1.0, 1.0 - uTemp * 0.9);
    c = max(c, 0.0) * uGain + uLift * (1.0 - clamp(c, 0.0, 1.0));
    c = pow(max(c, 0.0), 1.0 / uGamma);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, uSat);
    // Gentle S-curve: a little more depth in the mid tones.
    vec3 s = c * c * (3.0 - 2.0 * c);
    c = mix(c, s, uContrast - 1.0);
    // Split tone: cool lift in the shadows, warm light in the highlights.
    c *= mix(vec3(0.97, 0.99, 1.035), vec3(1.035, 1.0, 0.955), smoothstep(0.0, 0.75, l));
    // Soft vignette keeps the eye on the runner.
    vec2 q = vUv - 0.5;
    c *= 1.0 - uVignette * smoothstep(0.18, 0.82, dot(q, q) * 2.4);
    // Fine grain hides banding in the sky gradient.
    float g = fract(sin(dot(vUv * uRes + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    c += g * uGrain;
    // Composite unsharpened overlay (sprites, UI billboards) on top without sharpening.
    vec4 ov = texture2D(tOverlay, vUv);
    c = mix(c, ov.rgb, ov.a);
    gl_FragColor = vec4(max(c, 0.0), 1.0);
    #include <colorspace_fragment>
  }
`;

export function createPost(renderer, scene, camera, { enabled = true, msaa = true } = {}) {
  const state = {
    enabled, bloom: 0.5, threshold: 0.66, knee: 0.3, vignette: 0.26, grain: 0.03, saturation: 1.02, contrast: 1.07, sharpen: 0.35,
    // Colour grade: warm highlights (temperature), cool lifted shadows, slightly warm highlights.
    temperature: 0.035, lift: [0.0, 0.004, 0.016], gain: [1.035, 1.0, 0.965], gamma: [1.0, 1.0, 1.0],
  };
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(quadGeo, null);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);

  let W = 2, H = 2;
  const rtOpts = { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  // Scene target. It is rebuilt without MSAA if the first check shows that the
  // GPU/browser cannot draw the world into a multisampled target (see checkPicture).
  const makeSceneTarget = (withMsaa) => {
    const rt = new THREE.WebGLRenderTarget(2, 2, {
      depthBuffer: true, stencilBuffer: false, generateMipmaps: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: withMsaa ? 2 : 0,
    });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    rt.setSize(W, H);
    return rt;
  };
  let rtScene = makeSceneTarget(msaa);
  const rtA = new THREE.WebGLRenderTarget(2, 2, rtOpts);
  const rtB = new THREE.WebGLRenderTarget(2, 2, rtOpts);
  const rtOverlay = new THREE.WebGLRenderTarget(2, 2, { ...rtOpts, depthBuffer: true });
  rtOverlay.texture.colorSpace = THREE.SRGBColorSpace;

  const mk = (frag, uniforms) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const brightMat = mk(BRIGHT, { tScene: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: state.threshold }, uKnee: { value: state.knee } });
  const blurMat = mk(BLUR, { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } });
  const compMat = mk(COMPOSITE, {
    tScene: { value: null }, tBloom: { value: null }, tOverlay: { value: null }, uRes: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() },
    uTime: { value: 0 }, uBloom: { value: state.bloom }, uVignette: { value: state.vignette },
    uGrain: { value: state.grain }, uSat: { value: state.saturation }, uContrast: { value: state.contrast },
    uSharpen: { value: 0.35 },
    uTemp: { value: state.temperature },
    uLift: { value: new THREE.Vector3(...state.lift) }, uGamma: { value: new THREE.Vector3(...state.gamma) }, uGain: { value: new THREE.Vector3(...state.gain) },
  });

  function setSize(w, h) {
    const pr = renderer.getPixelRatio();
    W = Math.max(2, Math.floor(w * pr));
    H = Math.max(2, Math.floor(h * pr));
    rtScene.setSize(W, H);
    rtOverlay.setSize(W, H);
    const bw = Math.max(2, W >> 1), bh = Math.max(2, H >> 1);
    rtA.setSize(bw, bh);
    rtB.setSize(bw, bh);
    compMat.uniforms.uRes.value.set(W, H);
    compMat.uniforms.uTexel.value.set(1 / W, 1 / H);
  }

  const passes = {
    bright() {
      brightMat.uniforms.tScene.value = rtScene.texture;
      brightMat.uniforms.uTexel.value.set(1 / W, 1 / H);
      brightMat.uniforms.uThreshold.value = state.threshold;
      quad.material = brightMat;
      renderer.setRenderTarget(rtA);
      renderer.render(quadScene, quadCam);
    },
    blur(src, dst, dx, dy) {
      blurMat.uniforms.tDiffuse.value = src.texture;
      blurMat.uniforms.uDir.value.set(dx / src.width, dy / src.height);
      quad.material = blurMat;
      renderer.setRenderTarget(dst);
      renderer.render(quadScene, quadCam);
    },
    composite() {
      compMat.uniforms.tScene.value = rtScene.texture;
      compMat.uniforms.tBloom.value = rtA.texture;
      compMat.uniforms.tOverlay.value = rtOverlay.texture;
      compMat.uniforms.uTime.value = state.time || 0;
      compMat.uniforms.uBloom.value = state.bloom;
      compMat.uniforms.uVignette.value = state.vignette;
      compMat.uniforms.uGrain.value = state.grain;
      compMat.uniforms.uSat.value = state.saturation;
      compMat.uniforms.uContrast.value = state.contrast;
      compMat.uniforms.uSharpen.value = state.sharpen;
      compMat.uniforms.uTemp.value = state.temperature;
      compMat.uniforms.uLift.value.fromArray(state.lift);
      compMat.uniforms.uGamma.value.fromArray(state.gamma);
      compMat.uniforms.uGain.value.fromArray(state.gain);
      quad.material = compMat;
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCam);
    },
  };

  // ---- picture check ----
  // Some GPU/driver/browser setups do not draw the world into a render target:
  // the canvas then shows only one flat colour (the background) while nothing
  // else appears and no error is raised. For the first frames a few pixels near
  // the centre of the canvas are read. That spot is inside the vignette-free
  // middle, so a flat picture differs there only by the film grain (about +-4
  // per channel). If the picture stays flat, the scene target is rebuilt
  // without MSAA first; if it is still flat, post-processing turns itself off
  // and the game draws straight to the screen (like ?nopost).
  const PROBE_POINTS = [
    [0.5, 0.5], [0.32, 0.5], [0.68, 0.5], [0.5, 0.32], [0.5, 0.68],
    [0.37, 0.37], [0.63, 0.37], [0.37, 0.63], [0.63, 0.63],
  ];
  const FLAT_SPREAD = 48; // largest colour spread (0-255) a flat, grainy picture can have
  const FLAT_FRAMES = 45; // about 0.75 s at 60 fps
  const probe = { active: enabled, flat: 0, checks: 0, px: new Uint8Array(4), read: [] };
  const info = { mode: enabled ? (msaa ? 'msaa' : 'plain') : 'off', switched: false, checks: 0, read: [] };

  function canvasIsFlat() {
    const gl = renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (w < 8 || h < 8) return false;
    let lo = 255, hi = 0;
    probe.read.length = 0;
    for (const [u, v] of PROBE_POINTS) {
      const x = Math.min(w - 1, Math.max(0, Math.floor(u * w)));
      const y = Math.min(h - 1, Math.max(0, Math.floor(v * h)));
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe.px);
      for (let c = 0; c < 3; c++) {
        const val = probe.px[c];
        probe.read.push(val);
        if (val < lo) lo = val;
        if (val > hi) hi = val;
      }
    }
    info.read = probe.read.slice();
    return hi - lo <= FLAT_SPREAD;
  }

  function checkPicture() {
    if (!probe.active) return;
    probe.checks += 1;
    info.checks = probe.checks;
    if (!canvasIsFlat()) {
      probe.flat = 0;
      probe.active = false; // the world is visible: post-processing works here
      return;
    }
    probe.flat += 1;
    if (probe.flat < FLAT_FRAMES) return;
    probe.flat = 0;
    if (rtScene.samples > 0) {
      console.warn('[post] canvas is one flat colour with MSAA; rebuilding the scene target without MSAA');
      rtScene.dispose();
      rtScene = makeSceneTarget(false);
      info.mode = 'plain';
      info.switched = true;
      return;
    }
    console.warn('[post] canvas is still one flat colour; drawing without post-processing');
    probe.active = false;
    state.enabled = false;
    info.mode = 'off';
    info.switched = true;
  }

  function render(time = 0) {
    state.time = time;
    // Move sprites and UI billboards to layer 1 (no sharpening) so they skip the sharpen pass.
    // New sprites created during gameplay are picked up here each frame.
    scene.traverse(obj => {
      if (obj.isSprite && !obj.layers.test({ mask: 2 })) {
        obj.layers.enable(1);
        obj.layers.disable(0);
      }
      // Per-object opt-out: set userData.noSharpen = true to skip sharpening.
      if (obj.isMesh && obj.userData && obj.userData.noSharpen && !obj.layers.test({ mask: 2 })) {
        obj.layers.enable(1);
        obj.layers.disable(0);
      }
    });
    if (!state.enabled) {
      camera.layers.set(0);
      camera.layers.enable(1);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    try {
      // Render the full scene (meshes + sprites) to rtScene. Sprites are on layer 1
      // and are included here; they get a light sharpen pass which is acceptable.
      camera.layers.set(0);
      camera.layers.enable(1);
      renderer.setRenderTarget(rtScene);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(scene, camera);

      // Clear the overlay render target to transparent so the composite doesn't
      // block the scene where there are no sprites/UI.
      renderer.setRenderTarget(rtOverlay);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.setClearColor(0x000000, 1);

      camera.layers.set(0);
      camera.layers.enable(1);

      passes.bright();
      // One ping-pong blur round: cheaper, still a soft glow.
      for (let i = 0; i < 1; i++) {
        const spread = i === 0 ? 1 : 1.8;
        passes.blur(rtA, rtB, spread, 0);
        passes.blur(rtB, rtA, 0, spread);
      }
      passes.composite();
      checkPicture();
    } catch (err) {
      // Post-processing failed (e.g. MSAA render target unsupported on this GPU).
      // Disable and draw straight to the screen so the game stays visible.
      console.warn('[post] post-processing failed, disabling:', err);
      state.enabled = false;
      camera.layers.set(0);
      camera.layers.enable(1);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  }

  return { state, setSize, render, info, get rtScene() { return rtScene; } };
}
