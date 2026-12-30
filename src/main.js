// Mote Runner: a small 3D browser game in three.js.
// Survive endless waves (swarms) of zombies and skeletons in the plain field.
// Every wave sends more enemies, and they get tougher, faster and mixed with
// more archers and brutes as the waves go up. Kill a wave to earn bonus points
// and get one heart back.

import * as THREE from 'three';
import { loadCharacter } from './character/character.js';
import { createCharacter } from './character.js';
import { createKnight } from './knight.js';
import { createWeaponSystem } from './weapons/index.js';
import { createWorld, FIELD_RADIUS, PIT_WALK_RADIUS } from './world.js';
import { createPit } from './pit.js';
import { createEnemies, randomType, waveTable } from './enemies.js';
import { BOSSES } from './creatures.js';
import { bossForWave } from './bosses.js';
import { createVfx, PICKUP_VFX, HIT_VFX, DUST_VFX, makeGlowTexture } from './vfx.js';
import { createSkills, rollChoices, SKILLS, ACTIVE_SKILLS, PASSIVE_SKILLS, skillWeight } from './skills.js';
import { createSky } from './sky.js';
import { styleSetSun, styleSetTime } from './style.js';
import { initTextures } from './textures.js';
import { createPost } from './post.js';
import { createAbilityFx } from './abilities/vfx-bridge.js';
import { preloadModels } from './creature-models.js';
import { createBossFx } from './boss-fx.js';
preloadModels();   // Blender boss models load in the background
import { loadAchievements, saveAchievements, beginRun, endRun, recordDeath,
  recordEnemyKill, recordBossKill, recordWaveClear, recordPlayerLevel,
  recordAbilityUnlock, recordUltimateUse, recordDamageTaken, setPlayerHpRatio,
  tick, popNotification, getStats, getTotalPoints, getProgressPct,
  getAchievement, getAllAchievements, ULTIMATE_IDS } from './achievements.js';
import {
  unlockAudio, playJump, playLand, playWaveStart, playWaveClear,
  playSlash, playSpin, playHit, playEnemyDie, playHurt,
  playFire, playFireBoom, playZap, playNova, playBlade, playCast,
  playLevelUp, playSkillPick, playBossIntro, playBossRoar, playBossDie, playBossSound,
  setVolume,
} from './audio.js';
import { initAchievementsUI, renderAchievementsNow, setRewardGranter, setCloseHandler } from './achievements-ui.js';

// First thing in the entry script: tell the Builda host that the game is alive.
// In a plain browser window.Builda does not exist, so this does nothing.
try { window.Builda?.runtime?.ready(); } catch {}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- renderer, scene, camera ----------
const canvas = document.getElementById('game');

// ---------- on-screen diagnostics ----------
// If anything throws, show it on screen so it isn't mistaken for a blank canvas.
const errBox = document.createElement('div');
errBox.style.cssText = 'position:fixed;inset:0;z-index:50;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;background:rgba(0,0,0,0.75);font-family:system-ui,sans-serif;padding:24px;text-align:center;display:none;';
errBox.innerHTML = '<div style="font-size:20px;font-weight:700;margin-bottom:12px;">Game error</div><pre id="gameErr" style="font-size:13px;line-height:1.4;max-width:90%;white-space:pre-wrap;word-break:break-word;"></pre>';
document.body.appendChild(errBox);
function showError(msg) {
  errBox.style.display = 'flex';
  document.getElementById('gameErr').textContent = String(msg);
  console.error(msg);
}
window.addEventListener('error', (e) => showError(`JS error: ${e.message}\n${e.filename}:${e.lineno}:${e.colno}`));
window.addEventListener('unhandledrejection', (e) => showError(`Unhandled promise rejection: ${e.reason}`));
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  showError('WebGL context lost — your GPU/driver may not support this renderer. Try the ?nopost URL or update your graphics driver.');
}, false);
canvas.addEventListener('webglcontextrestored', () => { errBox.style.display = 'none'; });
// Phones and tablets get a lighter setup: a lower pixel ratio and a smaller shadow map.
// The resolution also steps down by itself if the frame rate drops (see updateQuality).
const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const smallScreen = Math.min(window.screen?.width || 9999, window.screen?.height || 9999) <= 1000;
const mobile = isTouchDevice || smallScreen;
const quality = { mobile, scale: 1, min: mobile ? 0.6 : 0.75 };
const MAX_PIXEL_RATIO = mobile ? 1.25 : 1.25; // cap pixel ratio: fewer pixels to shade on desktop, stay smooth on mobile
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // PCF shadows (PCFSoft is deprecated in r182 and falls back)
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86; // natural, slightly darker tone
initTextures(renderer);

const SKY_FOG = 0xdff1ec; // warm pale haze that the painted sky melts into
const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY_FOG);
scene.fog = new THREE.Fog(SKY_FOG, 320, 1180);
const bossFx = createBossFx(scene);   // per-boss elemental particles, arcs and darkness

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 3.7, -6.8);
camera.lookAt(0, 1.45, 0);
camera.layers.enable(1); // layer 1 = sprites / UI billboards (no sharpening)

// Fit the canvas to the visible screen. Phones fire resize for the URL bar,
// rotation and the on-screen keyboard, so listen to the visual viewport too.
function applySize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO) * quality.scale;
  renderer.setPixelRatio(Math.max(0.5, dpr));
  renderer.setSize(w, h);
  post.setSize(w, h);
  // Adaptive sharpening: sharpen more when rendering at lower resolution.
  post.state.sharpen = Math.min(0.7, 0.35 / Math.max(0.5, quality.scale));
}
window.addEventListener('resize', applySize);
window.addEventListener('orientationchange', () => setTimeout(applySize, 150));
if (window.visualViewport) window.visualViewport.addEventListener('resize', applySize);

// Drop the render resolution in steps when the frame rate is low, and raise it
// again when there is spare power. This keeps phones smooth without a settings menu.
const perf = { acc: 0, frames: 0, cool: 0 };
function updateQuality(rawDt) {
  if (rawDt <= 0 || rawDt > 0.5) return; // skip pauses and tab switches
  perf.acc += rawDt;
  perf.frames += 1;
  perf.cool = Math.max(0, perf.cool - rawDt);
  if (perf.acc < 1.5) return;
  const fps = perf.frames / perf.acc;
  perf.acc = 0;
  perf.frames = 0;
  if (fps < 42 && quality.scale > quality.min) {
    quality.scale = Math.max(quality.min, quality.scale - 0.15);
    applySize();
  } else if (fps > 57 && quality.scale < 1 && perf.cool <= 0) {
    quality.scale = Math.min(1, quality.scale + 0.1);
    applySize();
    perf.cool = 6;
  }
}

// ---------- lights ----------
// Sky fill: a soft hemisphere light plus the sky environment map added below.
const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x7d7048, 0.72);
scene.add(hemi);

// Soft fill light from the opposite side of the sun, so the dark side of
// characters and props still shows detail instead of going pure black.
const fill = new THREE.DirectionalLight(0xb8d4ff, 0.55);
fill.position.set(-12, 10, -8);
fill.castShadow = false;
scene.add(fill);

const sun = new THREE.DirectionalLight(0xfff1d8, 2.75);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024); // smaller shadow map: cheaper shadow pass
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 60;
sun.shadow.camera.left = -18;
sun.shadow.camera.right = 18;
sun.shadow.camera.top = 18;
sun.shadow.camera.bottom = -18;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.045; // keeps the big cave arch faces free of shadow acne
// Soft shadows: three's PCF shadow filter samples a disk around each shadow
// point; a larger radius widens the soft edge of the shadow.
sun.shadow.radius = mobile ? 3 : 6;
scene.add(sun);
scene.add(sun.target);
const SUN_OFFSET = new THREE.Vector3(14, 20, 9);

// ---------- world, character, effects ----------
const world = createWorld(scene);
let rig;
function characterFileFor(variant) {
  return variant === 'skinny' ? 'wizard_skinny.glb' : 'wizard_buff.glb';
}
(async function initCharacter() {
  // Let the saved settings finish loading before picking the variant.
  await Promise.resolve();
  if (settings.character === 'original') {
    rig = createOriginalRig();
  } else if (settings.character === 'knight') {
    rig = createKnightRig();
  } else {
    rig = await loadCharacter({ file: characterFileFor(settings.character), weapon: 'sword' });
  }
  scene.add(rig.root);
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.y = 0;
  rig.setWeapon('sword');
  initWeaponSystem();
})();
const vfx = createVfx(scene, { reducedMotion });
const enemies = createEnemies(scene);
const sky = createSky(scene, { sun, mist: SKY_FOG });
styleSetSun(sun);
const pit = createPit(scene, world); // the obsidian pit (boss arena); hidden until a boss arrives
const camObstacles = world.obstacles.concat(pit.camBlockers); // camera blockers: also the pit pillars while a boss is up

// ---------- boss arrival: the forest turns into the obsidian pit ----------
// Every boss wave starts with the "Forest to obsidian pit" change (pit.js +
// world.setPit): the land sinks into lava, the pit rises, the sky goes dark.
// The boss comes out when the pit is ready, the fight is in the pit, and the
// forest returns when the boss falls.
const PIT_IN_TIME = 5.0;    // seconds: forest -> lava pit
const PIT_OUT_TIME = 3.6;   // seconds: lava pit -> forest again
const PIT_PULL_TIME = 1.5;  // seconds to bring the runner into the pit
const pitT = { m: 0, dir: 0, pull: 0, r0: 0, limit: Infinity };
let pitReturnAfterWave = null; // wave after which the pit reverts to forest (1 wave after a boss)
function sm01(t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }

// How far the runner and the creatures can go: the whole map, or the pit floor during a boss.
function fieldRadiusNow() { return pitT.m > 0 ? PIT_WALK_RADIUS : FIELD_RADIUS; }

const PIT_DAY = {
  fog: new THREE.Color(SKY_FOG), fogNear: 320, fogFar: 1180,
  sun: new THREE.Color(0xfff1d8), sunI: 2.75,
  hemiSky: new THREE.Color(0xcfe2ff), hemiGnd: new THREE.Color(0x7d7048), hemiI: 0.72,
  fill: new THREE.Color(0xb8d4ff), fillI: 0.55, env: 0.5,
};
const PIT_NIGHT = {
  fog: new THREE.Color(0x1c0810), fogNear: 70, fogFar: 560,
  sun: new THREE.Color(0xff7a50), sunI: 2.2,
  hemiSky: new THREE.Color(0x8a5a8a), hemiGnd: new THREE.Color(0x551508), hemiI: 0.85,
  fill: new THREE.Color(0xff6a3a), fillI: 0.3, env: 0.16,
};
// Night mode (Settings): a clean blue night for the forest. The boss pit keeps
// its own dark ember night on top of it.
const NIGHT_MODE = {
  fog: new THREE.Color(0x070c17), fogNear: 70, fogFar: 560,
  sun: new THREE.Color(0x7f9cf0), sunI: 0.62,
  hemiSky: new THREE.Color(0x22304f), hemiGnd: new THREE.Color(0x0a0f18), hemiI: 0.34,
  fill: new THREE.Color(0x4258a0), fillI: 0.16, env: 0.07,
};
const NIGHT_SKY = { top: [0.012, 0.026, 0.07], mid: [0.03, 0.055, 0.13], horizon: [0.075, 0.11, 0.2], low: [0.02, 0.035, 0.07] };
const NIGHT_EXPOSURE = 0.74; // Night mode also lowers the overall exposure, so the scene is really dark
const PIT_SKY = { top: [0.16, 0.06, 0.12], mid: [0.38, 0.14, 0.20], horizon: [0.66, 0.24, 0.14], low: [0.11, 0.031, 0.063] };
const _skyPal = { top: [0, 0, 0], mid: [0, 0, 0], horizon: [0, 0, 0], low: [0, 0, 0] };
// The sky and lights: k = 0 is day, k = 1 is the ember boss-pit night. With the
// Night mode setting on, day becomes the blue night first.
function applyPitLook(k) {
  const m = settings.night ? 1 : 0;
  const mixC = (out, day, nm, pit) => out.copy(day).lerp(nm, m).lerp(pit, k);
  const mixN = (day, nm, pit) => { const b = day + (nm - day) * m; return b + (pit - b) * k; };
  mixC(scene.fog.color, PIT_DAY.fog, NIGHT_MODE.fog, PIT_NIGHT.fog);
  scene.background.copy(scene.fog.color);
  scene.fog.near = mixN(PIT_DAY.fogNear, NIGHT_MODE.fogNear, PIT_NIGHT.fogNear);
  scene.fog.far = mixN(PIT_DAY.fogFar, NIGHT_MODE.fogFar, PIT_NIGHT.fogFar);
  mixC(sun.color, PIT_DAY.sun, NIGHT_MODE.sun, PIT_NIGHT.sun);
  sun.intensity = mixN(PIT_DAY.sunI, NIGHT_MODE.sunI, PIT_NIGHT.sunI);
  mixC(hemi.color, PIT_DAY.hemiSky, NIGHT_MODE.hemiSky, PIT_NIGHT.hemiSky);
  mixC(hemi.groundColor, PIT_DAY.hemiGnd, NIGHT_MODE.hemiGnd, PIT_NIGHT.hemiGnd);
  hemi.intensity = mixN(PIT_DAY.hemiI, NIGHT_MODE.hemiI, PIT_NIGHT.hemiI);
  mixC(fill.color, PIT_DAY.fill, NIGHT_MODE.fill, PIT_NIGHT.fill);
  fill.intensity = mixN(PIT_DAY.fillI, NIGHT_MODE.fillI, PIT_NIGHT.fillI);
  scene.environmentIntensity = mixN(PIT_DAY.env, NIGHT_MODE.env, PIT_NIGHT.env);
  for (const key of ['top', 'mid', 'horizon', 'low']) {
    const a = NIGHT_SKY[key], b = PIT_SKY[key], o = _skyPal[key];
    o[0] = a[0] + (b[0] - a[0]) * k; o[1] = a[1] + (b[1] - a[1]) * k; o[2] = a[2] + (b[2] - a[2]) * k;
  }
  sky.setNight(Math.max(k, m), _skyPal);
  styleSetSun(sun);
}

// Start the forest -> pit change and pull the runner into the arena.
function startPitTransition() {
  if (pitT.m >= 1) return;
  pitT.dir = 1;
  pitT.r0 = Math.hypot(player.pos.x, player.pos.z);
  pitT.pull = 0;
  pitT.limit = Math.max(PIT_WALK_RADIUS, pitT.r0);
  addTrauma(0.25);
}
// The boss is down: the forest returns.
function endPitTransition() {
  if (pitT.m <= 0) return;
  pitT.dir = -1;
  pitT.limit = Infinity;
}
// Straight back to the forest (new run, back to the menu).
function resetPit() {
  pitT.m = 0; pitT.dir = 0; pitT.limit = Infinity; pitT.pull = 0; pitT.r0 = 0;
  pitReturnAfterWave = null;
  pit.setProgress(0);
  applyPitLook(0);
}
function updatePit(dt) {
  if (pitT.dir !== 0) {
    pitT.m = Math.min(1, Math.max(0, pitT.m + pitT.dir * dt / (pitT.dir > 0 ? PIT_IN_TIME : PIT_OUT_TIME)));
    if ((pitT.dir > 0 && pitT.m >= 1) || (pitT.dir < 0 && pitT.m <= 0)) pitT.dir = 0;
    pit.setProgress(pitT.m);
    applyPitLook(pit.night);
  }
  if (pitT.limit !== Infinity) {
    pitT.pull += dt;
    const k = sm01(pitT.pull / PIT_PULL_TIME);
    pitT.limit = PIT_WALK_RADIUS + Math.max(0, pitT.r0 - PIT_WALK_RADIUS) * (1 - k);
    if (pitT.pull >= PIT_PULL_TIME) pitT.limit = Infinity; // inside the pit now: the pit ring holds the runner
  }
}

// Image-based lighting: turn the sky into an environment map, so metal,
// glossy and wet surfaces reflect the sky and shadows get a soft sky fill.
// It starts from the painted sky, then is rebuilt from the HDRI sky photo once
// that file has loaded.
let envRT = null;
function buildEnv(hdrTex) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    let rt;
    if (hdrTex) {
      rt = pmrem.fromEquirectangular(hdrTex);
    } else {
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(sky.dome.geometry, sky.dome.material));
      rt = pmrem.fromScene(envScene, 0, 0.1, 1000);
    }
    if (envRT) envRT.dispose();
    envRT = rt;
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
  } catch {
    // Without an environment map the game still looks fine in direct light.
  }
}
buildEnv(null);
sky.ready.then((tex) => { if (tex) { buildEnv(tex); applyPitLook(pit.night); } });

// Desktop post pipeline: bloom on emissive and hot pixels, colour grade and vignette.
// Phones draw straight to the screen to keep the frame rate up.
const noPost = location.search.includes('nopost');
let post;
try {
  post = createPost(renderer, scene, camera, { enabled: !mobile && !noPost, msaa: !noPost });
} catch {
  // Post-processing init failed (e.g. MSAA render target unsupported on this GPU).
  // Fall back to drawing straight to the screen so the game stays playable.
  post = { state: { enabled: false }, setSize() {}, render() {} };
}
applySize();

const PLAYER_RADIUS = 0.45;
const RUN_SPEED = 6.8;
const TURN_SPEED = 2.8; // how fast A and D turn the runner, in radians per second
const ACCEL = 14;
const GRAVITY = -24;
const JUMP_V = 8.4;
const PLAYER_MAX_HP = 5;

// ---------- wave (swarm) rules ----------
const FIRST_BREAK = 1.2;  // short pause after the first input before wave 1
const WAVE_BREAK = 3.0;   // rest between waves
const MAX_WAVE_ALIVE = 18; // never more than this many enemies on the field at once

// Each wave: more enemies, spawned faster, with more health and speed. The creature
// mix unlocks new kinds as waves go up (see waveTable), and every 10th wave is a
// boss wave (wave 5, 15, 25 ... and every 10 waves after that, with no end).
function waveConfig(n) {
  const boss = bossForWave(n); // { id, cycle } on boss waves, otherwise null
  return {
    // Boss waves send a smaller escort, plus the one boss.
    total: boss ? 6 + n : 10 + 2 * (n - 1),
    maxAlive: Math.min(9 + n, MAX_WAVE_ALIVE),         // enemies alive at once (the boss counts as one)
    spawnEvery: Math.max(0.18, 0.8 - 0.06 * (n - 1)),  // seconds between spawns; keeps getting faster
    hpMul: 1 + 0.15 * (n - 1),                         // +15% health per wave (no upper limit)
    speedMul: Math.min(1.55, 1 + 0.06 * (n - 1)),      // +6% speed per wave, up to +55%
    table: waveTable(n),                               // creature mix for this wave
    boss,                                              // boss to summon, or null
    bonus: 20 * n + (boss ? 100 * boss.cycle : 0),     // score for clearing the wave
  };
}

const waveSys = {
  wave: 0,              // waves cleared or in progress
  state: 'intermission', // 'intermission' | 'active'
  breakTimer: FIRST_BREAK,
  remaining: 0,         // enemies of this wave not spawned yet
  spawnTimer: 0,
  spawnEvery: 1,
  maxAlive: 10,
  hpMul: 1,
  speedMul: 1,
  table: waveTable(1),
  bonus: 0,
  boss: null,
  introT: 0,            // seconds left of a boss arrival (the pit is forming)
};

// ---------- game state ----------
const player = {
  pos: new THREE.Vector3(0, 0, 0),
  vel: new THREE.Vector3(0, 0, 0),
  vy: 0,
  grounded: true,
  facing: 0,
  coyote: 0,
  jumpBuf: 0,
  hp: PLAYER_MAX_HP,
  invuln: 0,
  slowT: 0,      // seconds left of the frost slow
  slowMul: 1,    // speed multiplier while slowed
  poisonT: 0,    // seconds left of poison
  poisonTick: 0, // time to the next poison tick
};

// ---------- Champions: unlockable characters ----------
// The first one is the original runner. The knight opens after wave 10, the buff wizard after wave 20.
const CHAMPIONS = [
  {
    id: 'original',
    name: 'Original Runner',
    icon: '🏃',
    description: 'The standard runner. A balanced fighter with solid melee and ranged capabilities. Unlocked by default.',
    unlocked: true,
    model: null, // uses createCharacter()
  },
  {
    id: 'knight',
    name: 'Knight',
    icon: '🛡️',
    description: 'A steel-armoured knight with a red plume and cape, a sword and a shield. Takes 5% less damage. Unlocked after clearing wave 10.',
    unlocked: false,
    model: 'knight', // uses createKnight()
  },
  {
    id: 'buff',
    name: 'Buff Wizard',
    icon: '💪',
    description: 'A muscular wizard with enhanced strength. Spells deal 10% more damage. Unlocked after clearing wave 20.',
    unlocked: false,
    model: 'wizard_buff.glb',
  },
];
function championById(id) {
  return CHAMPIONS.find((c) => c.id === id) || null;
}
function knightUnlocked() {
  const k = championById('knight');
  return !!(k && k.unlocked);
}

// ---------- wizard unlock state (unlocked after clearing wave 20) ----------
let wizardUnlocked = false;
try { wizardUnlocked = localStorage.getItem('mote-runner-wizard-unlocked') === '1'; } catch {}
function saveWizardUnlocked() {
  try { localStorage.setItem('mote-runner-wizard-unlocked', '1'); } catch {}
}
// Champion unlock persistence
function loadChampionUnlocks() {
  try {
    const v = JSON.parse(localStorage.getItem('mote-runner-champion-unlocks'));
    if (v && typeof v === 'object') {
      for (const c of CHAMPIONS) {
        if (v[c.id] === true) c.unlocked = true;
      }
    }
  } catch {}
}
function saveChampionUnlocks() {
  try {
    const v = {};
    for (const c of CHAMPIONS) v[c.id] = c.unlocked;
    localStorage.setItem('mote-runner-champion-unlocks', JSON.stringify(v));
  } catch {}
}
// If wizard was already unlocked, buff champion should be unlocked too
if (wizardUnlocked) {
  const buffChamp = CHAMPIONS.find((c) => c.id === 'buff');
  if (buffChamp) buffChamp.unlocked = true;
}
loadChampionUnlocks();
// A saved Buff Wizard champion unlock also opens the wizard characters in Settings.
if (!wizardUnlocked && championById('buff')?.unlocked) wizardUnlocked = true;

// ---------- saved settings (changed in the lobby) ----------
const SETTINGS_KEY = 'mote-runner-settings';
function loadSettings() {
  const out = { volume: 100, shake: true, night: false, mouseSens: 100, cameraMode: 'free', character: 'original' };
  try {
    const v = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    if (v && typeof v === 'object') {
      if (Number.isFinite(v.volume)) out.volume = Math.max(0, Math.min(100, Math.round(v.volume)));
      if (typeof v.shake === 'boolean') out.shake = v.shake;
      if (typeof v.night === 'boolean') out.night = v.night;
      if (Number.isFinite(v.mouseSens)) out.mouseSens = Math.max(25, Math.min(300, Math.round(v.mouseSens)));
      if (v.cameraMode === 'follow' || v.cameraMode === 'free') out.cameraMode = v.cameraMode;
      if (v.character === 'original') out.character = 'original';
      else if (v.character === 'knight' && knightUnlocked()) out.character = 'knight';
      else if (wizardUnlocked && (v.character === 'buff' || v.character === 'skinny')) out.character = v.character;
    }
  } catch {
    // Old value or blocked storage. Use the defaults.
  }
  return out;
}
function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    saveAchievements();
  } catch {
    // Storage may be blocked. Settings still work for this session.
  }
}
const settings = loadSettings(); // { volume: 0-100, shake: boolean, mouseSens: 25-300 percent, cameraMode: 'free' | 'follow', character: 'original' | 'knight' | 'buff' | 'skinny', weapon }
// Phones and tablets also start in free look. Dragging a finger on the field turns the camera.
applyPitLook(0); // a saved Night mode setting applies from the first frame

// ---------- character perks ----------
// Knight: takes 5% less damage. Buff Wizard (both wizard models): spells deal 10% more damage.
const CHARACTER_PERKS = {
  knight: { damageTaken: 0.95 },
  buff: { spellDamage: 1.1 },
  skinny: { spellDamage: 1.1 },
};
function characterPerk() { return CHARACTER_PERKS[settings.character] || null; }
/** Multiplier for damage from spells (the skill system). */
function spellDamageMul() { return characterPerk()?.spellDamage ?? 1; }
/** Multiplier for damage the player takes. */
function damageTakenMul() { return characterPerk()?.damageTaken ?? 1; }
loadAchievements();

const grantedRewards = new Set();
export function grantAchievementReward(id) {
  if (grantedRewards.has(id)) return;
  grantedRewards.add(id);
}
setRewardGranter(grantAchievementReward);

const state = {
  phase: 'lobby', // 'lobby' | 'ready' | 'playing' | 'levelup' | 'paused' | 'lost'
  time: 0,
  score: 0,
  best: loadBest(), // { score, wave }
  trauma: 0,
  t: 0,
  hitStop: 0,
};

// ---------- experience, levels and skills ----------
// XP to go from `level` to the next level: 18, 30, 42, 54 ...
function xpForLevel(level) {
  return 18 + 12 * (level - 1);
}

const progress = { level: 1, xp: 0, xpNeed: xpForLevel(1), pending: 0 };
const SKILL_SOUNDS = {
  fire: playFire, fireboom: playFireBoom, zap: playZap, nova: playNova,
  blade: playBlade, meteor: playFireBoom, cast: playCast,
};
function playSound(name) {
  const fn = SKILL_SOUNDS[name];
  if (fn) fn();
}
// New ability effects (src/abilities/vfx). The old built-in ability visuals live in
// their own group and are hidden as soon as the new effects have loaded.
const abilityFx = createAbilityFx({ renderer, scene, camera, enemies, player, groundAt: (x, z) => world.heightAt(x, z) });
const legacySkillFx = new THREE.Group();
legacySkillFx.name = 'legacySkillFx';
scene.add(legacySkillFx);
const skills = createSkills(legacySkillFx, {
  player,
  enemies,
  vfx,
  abilityFx,
  fieldRadius: FIELD_RADIUS,
  groundAt: (x, z) => world.heightAt(x, z),
  hitEnemy: (e, dmg, kx, kz) => hitEnemy(e, dmg * spellDamageMul(), kx, kz),
  sound: playSound,
  addTrauma,
  reducedMotion,
});

// Wrap skill add / ultimate use so achievements can track unlocks, levels and
// usage without touching skills.js internals.
const _origSkillsAdd = skills.add;
skills.add = (id) => {
  const lvl = _origSkillsAdd(id);
  if (lvl > 0) recordAbilityUnlock(id, lvl);
  return lvl;
};
const _origSkillsActivateUltimate = skills.activateUltimate;
skills.activateUltimate = (id) => {
  recordUltimateUse(id);
  return _origSkillsActivateUltimate(id);
};

// ---------- Unique Weapons pack (weapons, chests, collection, weapon HUD) ----------
let weapons = null;
let weaponsMenuOpen = false;
let weaponsMenuPhase = null;

function initWeaponSystem() {
  if (weapons || !rig) return;
  try {
    weapons = createWeaponSystem({
      player, ground: (x, z) => world.heightAt(x, z), scene, renderer, rig, enemies, abilityFx,
      hitEnemy: (e, dmg, kx, kz) => hitEnemy(e, dmg, kx, kz),
      heal: () => { if (player.hp < PLAYER_MAX_HP) { player.hp = Math.min(PLAYER_MAX_HP, player.hp + 1); updateHud(); } },
      addTrauma: (a) => addTrauma(a),
      hitStop: (t) => { state.hitStop = Math.max(state.hitStop, t); },
      phase: () => state.phase,
      inLobby: () => state.phase === 'lobby',
      canAct: () => canAct(),
      openMenu: openWeaponsMenu,
      closeMenu: closeWeaponsMenu,
      showBanner: (text, ms) => showBanner(text, ms),
      reducedMotion,
      fieldRadius: FIELD_RADIUS,
      obstacles: world.obstacles,
    });
    rig.setWeapon('sword');
  } catch (err) {
    console.error('[weapons] failed to start', err);
    weapons = null;
  }
}

// The collection and the chest show cover the screen; the fight waits while they are open.
function openWeaponsMenu() {
  if (weaponsMenuOpen) return;
  weaponsMenuOpen = true;
  weaponsMenuPhase = state.phase;
  unlockMouse();
  keys.clear();
  if (state.phase === 'lobby') {
    mainMenuEl.classList.add('hidden');
    settingsPageEl.classList.add('hidden');
    achievementsPageEl.classList.add('hidden');
    championsPageEl.classList.add('hidden');
    lobbyEl.classList.add('hidden');
  } else if (state.phase === 'playing' || state.phase === 'ready') {
    state.phase = 'paused';
    hidePause();
  }
}
function closeWeaponsMenu() {
  if (!weaponsMenuOpen) return;
  weaponsMenuOpen = false;
  const back = weaponsMenuPhase;
  weaponsMenuPhase = null;
  if (back === 'lobby') {
    showMainMenu();
  } else {
    state.phase = back || 'playing';
    if (back === 'ready' || back === 'playing') lockMouse();
  }
}

function loadBest() {
  try {
    const v = JSON.parse(localStorage.getItem('mote-runner-best'));
    if (v && Number.isFinite(v.score) && v.score > 0) return { score: v.score, wave: v.wave || 0 };
  } catch {
    // Old saved value or blocked storage. Start from zero.
  }
  return { score: 0, wave: 0 };
}

function saveBest(best) {
  try {
    localStorage.setItem('mote-runner-best', JSON.stringify(best));
  } catch {
    // Storage may be blocked. The game still works.
  }
}

// ---------- HUD ----------
const waveNumEl = document.getElementById('waveNum');
const waveInfoEl = document.getElementById('waveInfo');
const timerEl = document.getElementById('timer');
const scoreEl = document.getElementById('score');
const winEl = document.getElementById('win');
const winTitleEl = document.getElementById('winTitle');
const winBigEl = document.getElementById('winBig');
const winStatsEl = document.getElementById('winStats');
const winBestEl = document.getElementById('winBest');
const levelEl = document.getElementById('levelNum');
const xpFillEl = document.getElementById('xpFill');
const chipsEl = document.getElementById('skillChips');
const luEl = document.getElementById('levelup');
const cardsEl = document.getElementById('skillCards');
const luSubEl = document.getElementById('luSub');
const luHintEl = document.getElementById('luHint');
const confirmHintEl = document.getElementById('confirmHint');
const luConfirmEl = document.getElementById('luConfirm');
const confirmCardEl = document.getElementById('confirmCard');
const confirmIconEl = document.getElementById('confirmIcon');
const confirmNameEl = document.getElementById('confirmName');
const confirmQEl = document.getElementById('confirmQ');
const confirmNowEl = document.getElementById('confirmNow');
const confirmYesEl = document.getElementById('confirmYes');
const confirmNoEl = document.getElementById('confirmNo');
const hotbarEl = document.getElementById('hotbar');
let currentChoices = [];
let pendingChoice = null; // the card picked in the level-up choice, waiting for a yes
let hotbarSlots = [];
confirmYesEl.addEventListener('click', () => confirmSkill());
confirmNoEl.addEventListener('click', () => cancelSkill());
buildHotbar();
const bannerEl = document.getElementById('banner');
const hintEl = document.getElementById('hint');
const heartsEl = document.getElementById('hearts');
const heartSpans = [];
for (let i = 0; i < PLAYER_MAX_HP; i++) {
  const s = document.createElement('span');
  s.textContent = '♥';
  heartsEl.appendChild(s);
  heartSpans.push(s);
}
let hintTimer = 0;
function scheduleHintFade() {
  clearTimeout(hintTimer);
  hintEl.classList.remove('fade');
  hintTimer = setTimeout(() => hintEl.classList.add('fade'), 9000);
}
let bannerTimer = 0;
function showBanner(text, ms = 1600) {
  bannerEl.textContent = text;
  bannerEl.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), ms);
}

// ---------- boss presentation ----------
const bossBarEl = document.getElementById('bossBar');
const bossNameEl = document.getElementById('bossName');
const bossSubEl = document.getElementById('bossSub');
const bossFillEl = document.getElementById('bossFill');
const bossIntroEl = document.getElementById('bossIntro');
const bossIntroNameEl = document.getElementById('bossIntroName');
const bossIntroSubEl = document.getElementById('bossIntroSub');
const flashEl = document.getElementById('flash');
let flashTimer = 0;
let bossState = null; // { e, def, cycle, wave, dead }
let bossIntroTimer = 0;
let bossDeadTimer = 0;
const hexColor = (n) => '#' + (n || 0).toString(16).padStart(6, '0');

function pulseFlash({ red = false, duration = 600, quick = 220 } = {}) {
  clearTimeout(flashTimer);
  flashEl.classList.remove('red', 'go', 'quick');
  void flashEl.offsetWidth;
  if (reducedMotion) {
    if (red) flashEl.classList.add('red');
    flashEl.classList.add('quick');
    flashTimer = setTimeout(() => {
      flashEl.classList.remove('red', 'quick');
      flashTimer = 0;
    }, quick);
    return;
  }
  if (red) flashEl.classList.add('red');
  flashEl.classList.add('go');
  flashTimer = setTimeout(() => {
    flashEl.classList.remove('red', 'go');
    flashTimer = 0;
  }, duration);
}

function showBossIntro(def, cycle, wave) {
  bossIntroNameEl.textContent = def.name;
  bossIntroSubEl.textContent = `${def.title ? def.title + " · " : ""}Boss of wave ${wave} · power cycle ${cycle}`;
  bossIntroEl.style.setProperty('--boss-color', hexColor(def.color));
  bossIntroEl.classList.remove('show'); // restart the CSS animation cycle
  void bossIntroEl.offsetWidth; // force reflow
  bossIntroEl.classList.add('show');
  pulseFlash({ red: false, duration: 600 });
  clearTimeout(bossIntroTimer);
  bossIntroTimer = setTimeout(() => bossIntroEl.classList.remove('show'), 3200);
  if (!playBossSound(def.id, 'intro')) playBossIntro();
  addTrauma(0.3);
}

// Summon one boss for a boss wave. Called once from startWave.
function spawnBoss(boss, wave) {
  const def = BOSSES[boss.id];
  if (!def) return null;
  // Appear ahead of the runner so the entrance is in view. If that spot is
  // inside a cliff or sealed off from the runner (for example on the far side
  // of the cliff ring), try the sides, then behind, then closer in.
  const lim = fieldRadiusNow() - 4;
  const spotFree = (cx, cz) => {
    if (Math.hypot(cx, cz) > lim) return false;
    for (const o of world.obstacles) if (Math.hypot(cx - o.x, cz - o.z) < o.r + 3) return false;
    return enemies.reachable(cx, cz);
  };
  let x = player.pos.x, z = player.pos.z;
  for (const [turn, dist] of [[0, 17], [0.7, 17], [-0.7, 17], [1.4, 17], [-1.4, 17], [2.1, 17], [-2.1, 17], [2.9, 17], [0, 10], [0.9, 10], [-0.9, 10], [1.8, 10], [-1.8, 10], [2.7, 10], [0, 5], [1.3, 5], [-1.3, 5], [2.6, 5]]) {
    const a = player.facing + turn;
    let cx = player.pos.x + Math.sin(a) * dist, cz = player.pos.z + Math.cos(a) * dist;
    const r = Math.hypot(cx, cz);
    if (r > lim) { cx *= lim / r; cz *= lim / r; }
    if (spotFree(cx, cz)) { x = cx; z = cz; break; }
  }
  const e = enemies.spawn(x, z, boss.id, { wave });
  if (!e) return null;
  bossState = { e, def, cycle: boss.cycle, wave, dead: false };
  bossDeadTimer = 0;
  bossNameEl.textContent = def.name;
  bossSubEl.textContent = `Wave ${wave} · Boss · power cycle ${boss.cycle}`;
  bossBarEl.style.setProperty('--boss-color', hexColor(def.color));
  bossBarEl.classList.remove('hidden', 'defeated', 'enraged', 'shielding');
  bossFillEl.style.width = '100%';
  showBossIntro(def, boss.cycle, wave);
  return e;
}

function onBossDefeated(e) {
  try { weapons?.onBossKilled(e); } catch (err) { console.warn('[weapons] boss', err); }
  recordBossKill(e.typeId);
  if (!playBossSound(e.typeId, 'die')) playBossDie();
  addTrauma(0.7);
  state.hitStop = Math.max(state.hitStop, 0.22);
  showBanner(`${e.type.name} is defeated!`, 2600);
  pitReturnAfterWave = waveSys.wave + 1; // return to the forest 1 wave after the boss
  for (let i = 0; i < 3; i++) {
    vfx.burst(
      { x: e.x + (Math.random() - 0.5) * 3, y: world.heightAt(e.x, e.z) + 1.2 + i * 0.7, z: e.z + (Math.random() - 0.5) * 3 },
      { ...PICKUP_VFX, count: 20, ringScale: 7 - i * 1.5, haloSize: 6 - i * 1.2, light: 24 },
    );
  }
  if (bossState) {
    bossState.dead = true;
    bossDeadTimer = 1.8;
    bossBarEl.classList.add('defeated');
    bossBarEl.classList.remove('enraged', 'shielding');
  }
}

function updateBossHud(dt) {
  if (!bossState) return;
  const e = bossState.e;
  if (!bossState.dead) {
    const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    bossFillEl.style.width = `${(ratio * 100).toFixed(2)}%`;
    bossBarEl.classList.toggle('enraged', !!(e.ai && e.ai.phase > 0));
    bossBarEl.classList.toggle('shielding', e.shieldT > 0);
    // Boss audio: a pained note when it takes damage, a low ambient hum now and then.
    const now = performance.now();
    if (bossState.lastHp !== undefined && e.hp < bossState.lastHp && now - (bossState.hurtAt || 0) > 450) {
      bossState.hurtAt = now; playBossSound(e.typeId, 'hurt');
    }
    bossState.lastHp = e.hp;
    if (e.alive && e.entrance <= 0 && now - (bossState.humAt || 0) > 5200) { bossState.humAt = now; playBossSound(e.typeId, 'ambient'); }
  } else {
    bossDeadTimer -= dt;
    if (bossDeadTimer <= 0) {
      bossBarEl.classList.add('hidden');
      bossState = null;
    }
  }
}

function updateHud() {
  timerEl.textContent = `${state.time.toFixed(1)}s`;
  scoreEl.textContent = String(state.score);
  // Health can be a fraction (the Knight takes 5% less damage): show whole hearts, at least 1 while alive.
  const fullHearts = Math.max(player.hp > 0 ? 1 : 0, Math.floor(player.hp + 1e-6));
  for (let i = 0; i < PLAYER_MAX_HP; i++) heartSpans[i].className = i < fullHearts ? '' : 'lost';
  heartsEl.setAttribute('aria-label', `Health ${Math.round(player.hp * 10) / 10} of ${PLAYER_MAX_HP}`);
  levelEl.textContent = String(progress.level);
  xpFillEl.style.width = `${Math.min(100, (progress.xp / progress.xpNeed) * 100)}%`;

  if (waveSys.state === 'active') {
    waveNumEl.textContent = String(Math.max(1, waveSys.wave));
    waveInfoEl.textContent = `${waveSys.remaining + enemies.aliveCount()} left`;
  } else if (state.phase === 'ready') {
    waveNumEl.textContent = '1';
    waveInfoEl.textContent = 'Get ready';
  } else {
    waveNumEl.textContent = String(waveSys.wave + 1);
    waveInfoEl.textContent = `Next in ${Math.max(1, Math.ceil(waveSys.breakTimer))}s`;
  }
  updateHotbar();
}

// ---------- camera state (third person, free look around the runner) ----------
const CAM_DIST = 6.8;   // how far the camera sits from the runner
// Mouse look (pointer lock): the mouse turns the camera around the runner and tilts the view.
// Camera modes (Settings > Camera mode):
//   'free'   - the camera orbits freely with the mouse; A/D turn the runner only.
//   'follow' - the camera stays behind the runner's back; the mouse turns the runner.
const MOUSE_SENS = 0.0024; // radians per pixel of mouse movement at 100% sensitivity
const PITCH_MIN = -0.5, PITCH_MAX = 0.7; // how far the view can tilt down and up
const mouseLook = { dx: 0, dy: 0, pitch: 0, yaw: 0 };
const CAM_HEIGHT = 5.5; // how high it floats above the ground (higher = steeper look down)
const CAM_LOOK_H = 1.45; // it looks at about chest height
const camCurrent = new THREE.Vector3(0, CAM_HEIGHT, -CAM_DIST);
const lookCurrent = new THREE.Vector3(0, CAM_LOOK_H, 0);
const camGoal = new THREE.Vector3();
const lookGoal = new THREE.Vector3();

// The base view is 55 degrees tall. On a tall, narrow phone screen that leaves a thin
// strip, so widen the view up to 74 degrees to keep more of the field in sight.
function baseFov() {
  const tallFov = THREE.MathUtils.radToDeg(
    2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(31)) / camera.aspect),
  );
  return THREE.MathUtils.clamp(tallFov, 55, 74);
}

function updateCamera(dt, speed) {
  const s = Math.min(1, speed / RUN_SPEED);
  // Camera mode: 'follow' sits right behind the runner's back; 'free' orbits at the mouse angle.
  const camYaw = settings.cameraMode === 'follow' ? player.facing : mouseLook.yaw;
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const px = player.pos.x, pz = player.pos.z;
  const ground = world.heightAt(px, pz);
  const jumpH = player.pos.y - ground; // how far the runner is above the ground (a jump)
  // Follow the ground height. Inside the cavern tunnel the camera ducks and
  // moves in so it fits under the rock roof, and it rides the sunken tunnel
  // floor (its own ground height) so it never pokes through the rock roof.
  // The camera also ducks when its own spot is inside the rock mound (right
  // after the runner leaves the far tunnel mouth), so it never looks out from
  // inside the rock.
  let cave = 0, camDist = CAM_DIST, camHeight = CAM_HEIGHT, camBase = ground;
  for (let i = 0; i < 4; i++) {
    camGoal.set(px - fx * camDist, camBase + camHeight + jumpH * 0.4, pz - fz * camDist);
    const cc = world.caveAt(camGoal.x, camGoal.z);
    const fc = Math.max(world.caveAt(px, pz), cc);
    const gyC = world.heightAt(camGoal.x, camGoal.z);
    const base = cc > 0.02 ? gyC : Math.max(ground, gyC);
    if (fc <= cave + 1e-4 && Math.abs(base - camBase) < 1e-3) break;
    cave = Math.max(cave, fc);
    camBase = base;
    camDist = CAM_DIST - 2.4 * cave;
    camHeight = CAM_HEIGHT - 1.6 * cave;
  }
  camGoal.set(px - fx * camDist, camBase + camHeight + jumpH * 0.4, pz - fz * camDist);

  // Pull the camera in if a house, tree or rock is between it and the runner.
  const eyeY = ground + CAM_LOOK_H;
  const dx = camGoal.x - px, dz = camGoal.z - pz;
  const a2 = dx * dx + dz * dz;
  let tMax = 1;
  if (a2 > 1e-4) {
    for (const o of (pitT.m > 0 ? camObstacles : world.obstacles)) {
      const rr = o.r + 0.35;
      const ox = px - o.x, oz = pz - o.z;
      const b = 2 * (ox * dx + oz * dz);
      const c = ox * ox + oz * oz - rr * rr;
      const disc = b * b - 4 * a2 * c;
      if (disc <= 0) continue;
      const t1 = (-b - Math.sqrt(disc)) / (2 * a2);
      if (t1 > 0 && t1 < tMax) {
        const hAt = eyeY + (camGoal.y - eyeY) * t1;
        if (hAt < (o.top ?? 2) + 0.3) tMax = Math.max(0.22, t1 - 0.04);
      }
    }
  }
  if (tMax < 1) camGoal.set(px + dx * tMax, eyeY + (camGoal.y - eyeY) * tMax, pz + dz * tMax);

  camCurrent.lerp(camGoal, 1 - Math.exp(-14 * dt));
  lookGoal.set(
    px + (player.vel.x / RUN_SPEED) * 0.5,
    ground + CAM_LOOK_H + jumpH * 0.5 + Math.tan(mouseLook.pitch) * CAM_DIST, // mouse look tilts the view
    pz + (player.vel.z / RUN_SPEED) * 0.5,
  );
  lookCurrent.lerp(lookGoal, 1 - Math.exp(-12 * dt));

  state.trauma = Math.max(0, state.trauma - 1.5 * dt);
  const shake = reducedMotion ? 0 : state.trauma * state.trauma * 0.3;

  camera.position.copy(camCurrent);
  camera.position.x += Math.sin(state.t * 41.0) * shake;
  camera.position.y += Math.sin(state.t * 47.3 + 1.2) * shake * 0.8;
  camera.position.z += Math.sin(state.t * 37.7 + 2.4) * shake * 0.6;
  camera.lookAt(lookCurrent);
  camera.fov = baseFov() + s * 2.5; // tiny speed kick
  camera.updateProjectionMatrix();
}

// ---------- lobby and settings ----------
const lobbyEl = document.getElementById('lobby');
const lobbyMainEl = document.getElementById('lobbyMain');
const settingsPageEl = document.getElementById('settings-page');
const achievementsPageEl = document.getElementById('achievements-page');
const championsPageEl = document.getElementById('champions-page');
const lobbyBestEl = document.getElementById('lobbyBest');
const startBtnEl = document.getElementById('startBtn');
const settingsBtnEl = document.getElementById('settingsBtn');
const settingsCloseBtnEl = document.getElementById('settingsCloseBtn');
const setVolumeEl = document.getElementById('setVolume');
const setVolumeValEl = document.getElementById('setVolumeVal');
const setMouseSensEl = document.getElementById('setMouseSens');
const setMouseSensValEl = document.getElementById('setMouseSensVal');
const setCameraModeEl = document.getElementById('setCameraMode');
const setShakeEl = document.getElementById('setShake');
const setNightEl = document.getElementById('setNight');
const setCharacterEl = document.getElementById('setCharacter');
const menuBtnEl = document.getElementById('menuBtn');
const pauseEl = document.getElementById('pause');
const pauseResumeBtnEl = document.getElementById('pauseResume');
const pauseMenuBtnEl = document.getElementById('pauseMenu');
const pauseBtnEl = document.getElementById('pauseBtn');
let settingsOpen = false;
let pausedFrom = 'playing';

// ---------- main menu (title screen shown before the game starts) ----------
const mainMenuEl = document.getElementById('main-menu');
const mainMenuPlayBtn = document.getElementById('mainMenuPlayBtn');
const mainMenuChampionsBtn = document.getElementById('mainMenuChampionsBtn');
const mainMenuWeaponsBtn = document.getElementById('mainMenuWeaponsBtn');
const mainMenuSettingsBtn = document.getElementById('mainMenuSettingsBtn');
const mainMenuAchievementsBtn = document.getElementById('mainMenuAchievementsBtn');
const mainMenuBestEl = document.getElementById('mainMenuBest');
// Which main panel is currently visible: 'mainmenu', 'lobby' or 'achievements'.
// Used by openSettings()/closeSettings() to show the right panel when closed.
let activeMenuPanel = 'mainmenu';

function applySettings() {
  setVolume(settings.volume / 100);
  setVolumeEl.value = String(settings.volume);
  setVolumeValEl.textContent = `${settings.volume}%`;
  setMouseSensEl.value = String(settings.mouseSens);
  setMouseSensValEl.textContent = `${settings.mouseSens}%`;
  setCameraModeEl.value = settings.cameraMode;
  setShakeEl.checked = settings.shake;
  if (setNightEl) setNightEl.checked = !!settings.night;
  setCharacterEl.value = settings.character;
  for (const opt of setCharacterEl.options) {
    if ((opt.value === 'buff' || opt.value === 'skinny') && !wizardUnlocked) opt.disabled = true;
    if (opt.value === 'knight') opt.disabled = !knightUnlocked();
  }
}
function openSettings() {
  applySettings();
  settingsOpen = true;
  (activeMenuPanel === 'lobby' ? lobbyMainEl : activeMenuPanel === 'achievements' ? achievementsPageEl : activeMenuPanel === 'champions' ? championsPageEl : mainMenuEl).classList.add('hidden');
  settingsPageEl.classList.remove('hidden');
}
function closeSettings() {
  settingsOpen = false;
  settingsPageEl.classList.add('hidden');
  (activeMenuPanel === 'lobby' ? lobbyMainEl : activeMenuPanel === 'achievements' ? achievementsPageEl : activeMenuPanel === 'champions' ? championsPageEl : mainMenuEl).classList.remove('hidden');
}
function showAchievements() {
  activeMenuPanel = 'achievements';
  mainMenuEl.classList.add('hidden');
  settingsPageEl.classList.add('hidden');
  achievementsPageEl.classList.remove('hidden');
  renderAchievementsNow();
}
function closeAchievements() {
  activeMenuPanel = 'mainmenu';
  achievementsPageEl.classList.add('hidden');
  mainMenuEl.classList.remove('hidden');
}
function showChampions() {
  activeMenuPanel = 'champions';
  mainMenuEl.classList.add('hidden');
  settingsPageEl.classList.add('hidden');
  championsPageEl.classList.remove('hidden');
  renderChampions();
  initChampionPreview();
}
function closeChampions() {
  activeMenuPanel = 'mainmenu';
  championsPageEl.classList.add('hidden');
  mainMenuEl.classList.remove('hidden');
  disposeChampionPreview();
}

// ---------- Champion system ----------
let selectedChampion = CHAMPIONS[0].id;
let championPreviewRenderer = null;
let championPreviewScene = null;
let championPreviewCamera = null;
let championPreviewModel = null;
let championPreviewAnimId = null;

function renderChampions() {
  const listEl = document.getElementById('championsList');
  listEl.innerHTML = '';
  for (const c of CHAMPIONS) {
    const item = document.createElement('div');
    item.className = `champion-item${c.unlocked ? '' : ' locked'}${c.id === selectedChampion ? ' selected' : ''}`;
    item.dataset.champion = c.id;
    item.innerHTML = `
      <div class="champion-item-icon">${c.icon}</div>
      <div>
        <div class="champion-item-name">${c.name}</div>
        <div class="champion-item-status">${c.unlocked ? 'Unlocked' : 'Locked'}</div>
      </div>
    `;
    if (c.unlocked) {
      item.addEventListener('click', () => selectChampion(c.id));
    }
    listEl.appendChild(item);
  }
  updateChampionInfo();
}

function selectChampion(id) {
  selectedChampion = id;
  renderChampions();
  updateChampionInfo();
  updateChampionPreview();
}

function updateChampionInfo() {
  const c = CHAMPIONS.find((ch) => ch.id === selectedChampion);
  if (!c) return;
  document.getElementById('championName').textContent = c.name;
  document.getElementById('championDesc').textContent = c.description;
}

function initChampionPreview() {
  const canvas = document.getElementById('championPreview');
  if (!canvas) return;
  championPreviewRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  championPreviewRenderer.setSize(canvas.width, canvas.height);
  championPreviewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  championPreviewScene = new THREE.Scene();
  championPreviewScene.background = new THREE.Color(0x1a2c3c);
  championPreviewCamera = new THREE.PerspectiveCamera(40, canvas.width / canvas.height, 0.1, 100);
  championPreviewCamera.position.set(0, 1.5, 4);
  championPreviewCamera.lookAt(0, 1.2, 0);

  const light = new THREE.DirectionalLight(0xffffff, 1.5);
  light.position.set(3, 5, 2);
  championPreviewScene.add(light);
  const ambient = new THREE.AmbientLight(0x888888, 0.6);
  championPreviewScene.add(ambient);

  updateChampionPreview();
  animateChampionPreview();
}

function updateChampionPreview() {
  if (!championPreviewScene) return;
  // Remove old model
  if (championPreviewModel) {
    championPreviewScene.remove(championPreviewModel.root || championPreviewModel);
    championPreviewModel = null;
  }
  const c = CHAMPIONS.find((ch) => ch.id === selectedChampion);
  if (!c || !c.unlocked) return;
  if (c.id === 'original') {
    championPreviewModel = createCharacter();
    championPreviewScene.add(championPreviewModel.root);
    championPreviewModel.root.position.set(0, 0, 0);
  } else if (c.id === 'knight') {
    championPreviewModel = createKnight();
    championPreviewScene.add(championPreviewModel.root);
    championPreviewModel.root.position.set(0, 0, 0);
    championPreviewModel.root.rotation.y = 0.5;
  } else if (c.id === 'buff') {
    // Load the buff wizard GLB model
    loadCharacter({ file: 'wizard_buff.glb', weapon: 'sword' }).then((rig) => {
      if (selectedChampion !== 'buff') return; // selection changed
      championPreviewModel = rig;
      championPreviewScene.add(rig.root);
      rig.root.position.set(0, 0, 0);
      rig.root.scale.setScalar(1.2);
    }).catch(() => {
      // Fallback: show a placeholder
    });
  }
}

function animateChampionPreview() {
  if (!championPreviewRenderer || !championPreviewScene || !championPreviewCamera) return;
  championPreviewAnimId = requestAnimationFrame(animateChampionPreview);
  if (championPreviewModel) {
    championPreviewModel.root.rotation.y += 0.01;
  }
  championPreviewRenderer.render(championPreviewScene, championPreviewCamera);
}

function disposeChampionPreview() {
  if (championPreviewAnimId) {
    cancelAnimationFrame(championPreviewAnimId);
    championPreviewAnimId = null;
  }
  if (championPreviewRenderer) {
    championPreviewRenderer.dispose();
    championPreviewRenderer = null;
  }
  championPreviewScene = null;
  championPreviewCamera = null;
  championPreviewModel = null;
}

function showMainMenu() {
  activeMenuPanel = 'mainmenu';
  closeSettings();
  achievementsPageEl.classList.add('hidden');
  championsPageEl.classList.add('hidden');
  mainMenuBestEl.textContent = state.best.score > 0 ? `Best: ${state.best.score} (wave ${state.best.wave})` : 'Best: 0';
  mainMenuEl.classList.remove('hidden');
  document.body.classList.add('in-lobby');
}
// Back to the main menu from the game: resets the run and shows the title screen.
function enterMainMenu() {
  unlockMouse();
  restart();
  state.phase = 'lobby';
  showMainMenu();
}
// Start Game from the main menu: close the title screen and begin a fresh run.
function startFromMainMenu() {
  if (state.phase !== 'lobby') return;
  unlockAudio();
  mainMenuEl.classList.add('hidden');
  document.body.classList.remove('in-lobby');
  restart();
  state.phase = 'ready';
  scheduleHintFade();
  canvas.focus();
  lockMouse();
}
function showLobby() {
  closeSettings();
  lobbyBestEl.textContent = state.best.score > 0 ? `Best: ${state.best.score} (wave ${state.best.wave})` : 'Best: 0';
  lobbyEl.classList.remove('hidden');
  document.body.classList.add('in-lobby');
}
// Back to the lobby from the game: resets the run and hides the game-over card.
function enterLobby() {
  unlockMouse();
  restart();
  state.phase = 'lobby';
  showLobby();
}
// Start Game: close the lobby and begin a fresh run (the clock starts on the first move).
function startGame() {
  if (state.phase !== 'lobby') return;
  unlockAudio();
  closeSettings();
  lobbyEl.classList.add('hidden');
  document.body.classList.remove('in-lobby');
  restart();
  state.phase = 'ready';
  scheduleHintFade();
  canvas.focus();
  lockMouse();
}
startBtnEl.addEventListener('click', startGame);
settingsBtnEl.addEventListener('click', () => { unlockAudio(); openSettings(); });
settingsCloseBtnEl.addEventListener('click', closeSettings);
// Reset progress: erase every save (unlocks, characters, weapons, achievements, best score, settings).
// localStorage.clear() is mirrored to IndexedDB by src/idb-bridge.js, so both stores are wiped.
const settingsResetBtnEl = document.getElementById('settingsResetBtn');
if (settingsResetBtnEl) settingsResetBtnEl.addEventListener('click', () => {
  if (!window.confirm('Reset all progress?\n\nThis erases every unlock (Knight, Buff Wizard), all weapons, the best score, achievements and settings. The game starts again from the beginning.')) return;
  try { localStorage.clear(); } catch { /* storage may be blocked */ }
  setTimeout(() => location.reload(), 250);
});
const championsCloseBtnEl = document.getElementById('championsCloseBtn');
championsCloseBtnEl.addEventListener('click', closeChampions);
mainMenuPlayBtn.addEventListener('click', startFromMainMenu);
mainMenuAchievementsBtn.addEventListener('click', () => { unlockAudio(); showAchievements(); });
mainMenuChampionsBtn.addEventListener('click', () => { unlockAudio(); showChampions(); });
mainMenuWeaponsBtn.addEventListener('click', () => { unlockAudio(); weapons?.openCollection(); });
mainMenuSettingsBtn.addEventListener('click', () => { unlockAudio(); openSettings(); });
menuBtnEl.addEventListener('click', () => { unlockAudio(); enterMainMenu(); });
setVolumeEl.addEventListener('input', () => {
  settings.volume = Math.max(0, Math.min(100, Number(setVolumeEl.value) || 0));
  setVolume(settings.volume / 100);
  setVolumeValEl.textContent = `${settings.volume}%`;
  saveSettings();
});
setMouseSensEl.addEventListener('input', () => {
  settings.mouseSens = Math.max(25, Math.min(300, Number(setMouseSensEl.value) || 100));
  setMouseSensValEl.textContent = `${settings.mouseSens}%`;
  saveSettings();
});
setCameraModeEl.addEventListener('change', () => {
  settings.cameraMode = setCameraModeEl.value === 'follow' ? 'follow' : 'free';
  // Free look starts from where the camera is now, so the view does not jump.
  if (settings.cameraMode === 'free') mouseLook.yaw = player.facing;
  saveSettings();
});
setShakeEl.addEventListener('change', () => {
  settings.shake = !!setShakeEl.checked;
  if (!settings.shake) state.trauma = 0;
  saveSettings();
});
setNightEl.addEventListener('change', () => {
  settings.night = !!setNightEl.checked;
  saveSettings();
  applyPitLook(pit.night); // switch the sky and lights right away
});
setCharacterEl.addEventListener('change', () => {
  const val = setCharacterEl.value;
  if ((val === 'buff' || val === 'skinny') && !wizardUnlocked) return;
  if (val === 'knight' && !knightUnlocked()) return;
  settings.character = val;
  saveSettings();
  applyCharacterSelection();
});
function skillDef(id) {
  return SKILLS.find((s) => s.id === id) || null;
}
function escHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

let characterToken = 0;

function disposeRig(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
        m[key]?.dispose?.();
      }
      m.dispose();
    }
  });
}

// Wraps a procedural character (src/character.js runner or src/knight.js knight) to
// match the rig interface expected by the rest of the game (root, update, reset,
// impulse, startAttack, setWeapon, play).
function createProceduralRig(char) {
  let poserFn = null;
  return {
    root: char.root,
    body: char.body,
    armR: char.armR,
    armL: char.armL,
    legL: char.legL,
    legR: char.legR,
    get sword() { return char.sword; },
    update(dt, info) {
      char.update(dt, info);
      // The Unique Weapons pack sets its attack poses after the runner's own animation.
      if (poserFn) poserFn(dt, false);
    },
    impulse: char.impulse,
    reset() { char.reset(); if (poserFn) poserFn(0, false); },
    startAttack: char.startAttack,
    setWeapon() { char.setWeapon('sword'); },
    play() {},
    setPoser(fn) { poserFn = fn; },
  };
}
function createOriginalRig() { return createProceduralRig(createCharacter()); }
function createKnightRig() { return createProceduralRig(createKnight()); }

async function applyCharacterSelection() {
  let next;
  if (settings.character === 'original') {
    next = createOriginalRig();
  } else if (settings.character === 'knight') {
    next = createKnightRig();
  } else {
    const file = characterFileFor(settings.character);
    const token = ++characterToken;
    next = await loadCharacter({ file, weapon: settings.weapon });
    if (token !== characterToken) return; // a newer choice won
  }
  if (rig) {
    scene.remove(rig.root);
    disposeRig(rig.root);
  }
  rig = next;
  scene.add(rig.root);
  rig.root.position.copy(player.pos);
  rig.root.rotation.y = player.facing;
  rig.setWeapon('sword');
  rig.reset();
  // The Unique Weapons pack re-mounts the held weapon on the new runner.
  try { weapons?.setRig?.(rig); } catch (err) { console.warn('[weapons] setRig', err); }
}

// ---------- pause ----------
function showPause() { pauseEl.classList.remove('hidden'); }
function hidePause() { pauseEl.classList.add('hidden'); }
function pauseGame() {
  if (state.phase !== 'playing' && state.phase !== 'ready') return;
  pausedFrom = state.phase;
  state.phase = 'paused';
  unlockMouse(); // free the cursor so the player can click the menu
  showPause();
}
function resumeGame() {
  if (state.phase !== 'paused') return;
  state.phase = pausedFrom || 'playing';
  hidePause();
  lockMouse();
}
function togglePause() {
  if (state.phase === 'paused') resumeGame();
  else pauseGame();
}
if (pauseResumeBtnEl) pauseResumeBtnEl.addEventListener('click', () => { unlockAudio(); resumeGame(); });
if (pauseMenuBtnEl) pauseMenuBtnEl.addEventListener('click', () => { unlockAudio(); hidePause(); enterMainMenu(); });
if (pauseBtnEl) pauseBtnEl.addEventListener('click', () => { unlockAudio(); togglePause(); });

// ---------- input ----------
const keys = new Set();

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  unlockAudio();
  // The Unique Weapons pack gets the keys first: collection, chest show, F ultimate, G chest, B collection.
  if (weapons) {
    try { if (weapons.key(e)) { e.preventDefault(); return; } } catch (err) { console.warn('[weapons] key', err); }
  }
  if (weaponsMenuOpen) return;
  if (state.phase === 'lobby') {
    // The lobby takes the keys. Enter starts the game or closes a page; Esc closes a page.
    if (e.repeat) return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      if (settingsOpen) closeSettings();
      else if (!achievementsPageEl.classList.contains('hidden')) closeAchievements();
      else if (!championsPageEl.classList.contains('hidden')) closeChampions();
      else startGame();
    } else if (e.code === 'Escape') {
      if (settingsOpen) closeSettings();
      else if (!achievementsPageEl.classList.contains('hidden')) closeAchievements();
      else if (!championsPageEl.classList.contains('hidden')) closeChampions();
    }
    return;
  }
  if (state.phase === 'paused') {
    // The pause menu takes the keys. Esc/Enter/Space resume.
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') resumeGame();
    return;
  }
  if (e.repeat) return;
  keys.add(e.code);
  if (state.phase === 'levelup') {
    // The level-up choice pauses the fight. Pick a card, then confirm it.
    if (pendingChoice) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyY') confirmSkill();
      else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyN') cancelSkill();
    } else {
      const pick = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
      if (pick !== undefined) chooseSkill(pick);
    }
    return;
  }
  if (e.code === 'Escape') { togglePause(); return; }
  if (e.code === 'Space' && canAct()) player.jumpBuf = 0.12;
  if (e.code === 'KeyJ') slashPressed();
  if (e.code === 'KeyK') spinPressed();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
});
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  canvas.focus();
  if (e.pointerType !== 'mouse') return;
  // A click on the field locks the mouse for mouse look.
  if (state.phase === 'ready' || state.phase === 'playing') lockMouse();
  if (e.button === 0) slashPressed(); // left click = slash
});

// ---------- mouse look (pointer lock) ----------
// The mouse locks to the game window. Moving it turns the runner and tilts the view.
// Esc (or losing the lock) frees the mouse. The game works the same without the lock.
function lockMouse() {
  if (isTouchDevice || !canvas.requestPointerLock || document.pointerLockElement === canvas) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {}); // a refused request is harmless
  } catch { /* mouse lock is optional */ }
}
function unlockMouse() {
  if (document.pointerLockElement !== canvas || !document.exitPointerLock) return;
  try { document.exitPointerLock(); } catch { /* ignore */ }
}
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  document.body.classList.toggle('mouse-locked', locked);
  if (!locked) {
    mouseLook.dx = 0;
    mouseLook.dy = 0;
    // The mouse was freed during play (for example with Esc): pause so the menu works.
    if (state.phase === 'ready' || state.phase === 'playing') pauseGame();
  }
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (state.phase !== 'playing' && state.phase !== 'ready') return;
  mouseLook.dx += e.movementX || 0;
  mouseLook.dy += e.movementY || 0;
});

// ---------- touch controls ----------
// Drag the pad on the left to move. Tap Slash, Spin and Jump on the right.
const touch = { x: 0, z: 0 };
const padEl = document.getElementById('pad');
const knobEl = document.getElementById('knob');
const jumpEl = document.getElementById('jump');
const slashEl = document.getElementById('slash');
const spinEl = document.getElementById('spin');
const againEl = document.getElementById('again');
const touchEl = document.getElementById('touch');
let padPointer = null;

function setTouchUi(on) {
  document.body.classList.toggle('touch-ui', on);
  hintEl.textContent = on
    ? 'Drag the pad to run · Drag the field to look around · Tap Slash, Spin, Jump and the round Ultimate button · Tap Open chest when it shows'
    : 'W/S run · A/D turn · Mouse look · Space jump · J slash · K spin · F weapon ultimate · G open chest · B weapons';
}

function updatePad(clientX, clientY) {
  const rect = padEl.getBoundingClientRect();
  const reach = rect.width * 0.3; // how far the knob can move from the center
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const len = Math.hypot(dx, dy);
  const k = len > reach ? reach / len : 1;
  knobEl.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  if (len < reach * 0.22) {
    // Small moves near the center count as no input.
    touch.x = 0;
    touch.z = 0;
    return;
  }
  const power = Math.min(1, len / reach);
  touch.x = (dx / len) * power;
  touch.z = (dy / len) * power;
}

function releasePad(e) {
  if (e.pointerId !== padPointer) return;
  cancelPad();
}

// Let go of the pad (also used when the app goes to the background or loses focus).
function cancelPad() {
  padPointer = null;
  knobEl.style.transform = '';
  padEl.classList.remove('active');
  touch.x = 0;
  touch.z = 0;
}

function buzz(ms = 6) {
  try { navigator.vibrate?.(ms); } catch { /* no vibration on this device */ }
}

padEl.addEventListener('pointerdown', (e) => {
  if (padPointer !== null) return;
  e.preventDefault();
  padPointer = e.pointerId;
  padEl.setPointerCapture(e.pointerId);
  padEl.classList.add('active');
  unlockAudio();
  updatePad(e.clientX, e.clientY);
});
padEl.addEventListener('pointermove', (e) => {
  if (e.pointerId === padPointer) updatePad(e.clientX, e.clientY);
});
padEl.addEventListener('pointerup', releasePad);
padEl.addEventListener('pointercancel', releasePad);
padEl.addEventListener('lostpointercapture', releasePad);

jumpEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  buzz();
  jumpEl.classList.add('active');
  player.jumpBuf = 0.12;
});
const jumpRelease = () => jumpEl.classList.remove('active');
jumpEl.addEventListener('pointerup', jumpRelease);
jumpEl.addEventListener('pointercancel', jumpRelease);
jumpEl.addEventListener('pointerleave', jumpRelease);

slashEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  buzz();
  slashEl.classList.add('active');
  slashPressed();
});
spinEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  buzz();
  spinEl.classList.add('active');
  spinPressed();
});
const actionRelease = () => {
  slashEl.classList.remove('active');
  spinEl.classList.remove('active');
};
for (const el of [slashEl, spinEl]) {
  el.addEventListener('pointerup', actionRelease);
  el.addEventListener('pointercancel', actionRelease);
  el.addEventListener('pointerleave', actionRelease);
}

// Drag on the empty field to look around (free look), or tap it to attack.
const touchLook = { id: null, x: 0, y: 0, moved: 0 };
const TOUCH_LOOK = 1.4; // a finger drag turns a little faster than a mouse move

touchEl.addEventListener('pointerdown', (e) => {
  if (e.target !== touchEl) return; // the pad and the buttons handle their own touches
  e.preventDefault();
  unlockAudio();
  if (touchLook.id !== null) return; // one look finger at a time
  touchLook.id = e.pointerId;
  touchLook.x = e.clientX;
  touchLook.y = e.clientY;
  touchLook.moved = 0;
  try { touchEl.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
});
touchEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== touchLook.id) return;
  const dx = e.clientX - touchLook.x;
  const dy = e.clientY - touchLook.y;
  touchLook.x = e.clientX;
  touchLook.y = e.clientY;
  touchLook.moved += Math.abs(dx) + Math.abs(dy);
  if (state.phase !== 'playing' && state.phase !== 'ready') return;
  // The same look input as the mouse: free look turns the camera, follow behind turns the runner.
  mouseLook.dx += dx * TOUCH_LOOK;
  mouseLook.dy += dy * TOUCH_LOOK;
});
function endTouchLook(e) {
  if (e.pointerId !== touchLook.id) return;
  touchLook.id = null;
  // A short tap on the field is an attack. A drag is only a look.
  if (e.type === 'pointerup' && touchLook.moved < 8) slashPressed();
}
touchEl.addEventListener('pointerup', endTouchLook);
touchEl.addEventListener('pointercancel', endTouchLook);
window.addEventListener('blur', () => { touchLook.id = null; });

againEl.addEventListener('click', () => {
  unlockAudio();
  restart();
  lockMouse();
});

// Fullscreen button (shown only with the touch controls// Fullscreen button (shown only with the touch controls, and only where the browser allows it).
const fullBtnEl = document.getElementById('fullBtn');
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function toggleFullscreen() {
  const root = document.documentElement;
  try {
    if (fsEl()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      const p = exit && exit.call(document);
      if (p && p.catch) p.catch(() => {});
    } else {
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      const p = req && req.call(root);
      if (p && p.catch) p.catch(() => {});
    }
  } catch { /* fullscreen is optional */ }
}
if (fullBtnEl) {
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) {
    fullBtnEl.remove();
  } else {
    fullBtnEl.addEventListener('click', toggleFullscreen);
    const syncFs = () => {
      const on = !!fsEl();
      fullBtnEl.textContent = on ? 'Exit' : 'Full';
      fullBtnEl.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Fullscreen');
      setTimeout(applySize, 60);
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
  }
}

// Long press on a phone must not open the browser menu.
document.addEventListener('contextmenu', (e) => {
  if (document.body.classList.contains('touch-ui')) e.preventDefault();
});
// iOS needs the audio unlock inside a touch gesture.
window.addEventListener('touchend', unlockAudio, { passive: true });
window.addEventListener('touchstart', () => setTouchUi(true), { passive: true, once: true });
if (isTouchDevice) setTouchUi(true);
window.addEventListener('blur', cancelPad);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelPad(); });

// ---------- combat: attacks go to the Unique Weapons pack ----------
const attack = { cfg: null, t: 0, hitDone: false, combo: 0, comboTimer: 0, cool: 0, buffer: false };
function canAct() { return state.phase === 'ready' || state.phase === 'playing'; }

function slashPressed() {
  if (!canAct()) return;
  unlockAudio();
  if (!weapons || weapons.busy) return;
  if (attack.cfg) {
    // A press during a swing queues the next hit of the combo, even before the hit lands.
    if (attack.cfg.kind !== 'spin') attack.buffer = true;
    return;
  }
  if (attack.cool > 0) return;
  const combo = weapons.combo();
  if (!combo || !combo.length) return;
  if (state.phase === 'ready') state.phase = 'playing';
  attack.combo = attack.comboTimer > 0 ? (attack.combo + 1) % combo.length : 0;
  attack.comboTimer = 0.85;
  startWeaponAttack(weapons.swing(combo[attack.combo]));
}

function spinPressed() {
  if (!canAct()) return;
  unlockAudio();
  if (!weapons || weapons.busy || attack.cfg || attack.cool > 0) return;
  if (!weapons.combo()) return;
  if (state.phase === 'ready') state.phase = 'playing';
  attack.cfg = { kind: 'spin', dur: 0.4, hitAt: 0.14, range: 2.6, knock: 9 };
  attack.t = 0;
  attack.hitDone = false;
  attack.cool = 0.9;
}

function startWeaponAttack(cfg) {
  attack.cfg = cfg;
  attack.t = 0;
  attack.hitDone = false;
  const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
  if (cfg.lunge) { player.vel.x += fx * cfg.lunge; player.vel.z += fz * cfg.lunge; }
  try { weapons.begin(cfg); } catch (err) { console.warn('[weapons] begin', err); }
}

function updateAttack(dt) {
  attack.comboTimer = Math.max(0, attack.comboTimer - dt);
  attack.cool = Math.max(0, attack.cool - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  const cfg = attack.cfg;
  if (!cfg) return;
  attack.t += dt;
  if (!attack.hitDone && attack.t >= cfg.hitAt) {
    attack.hitDone = true;
    try {
      if (cfg.kind === 'spin') weapons.spin(cfg);
      else weapons.strike(cfg);
    } catch (err) { console.warn('[weapons] strike', err); }
    addTrauma(cfg.heavy ? 0.28 : 0.16);
  }
  if (attack.t >= cfg.dur) {
    attack.cfg = null;
    attack.cool = (attack.comboTimer > 0 ? 0.03 : 0.14) / (weapons?.combat?.speedMod?.() || 1);
    if (attack.buffer) { attack.buffer = false; slashPressed(); }
  }
}

function hitEnemy(e, dmg, kx, kz) {
  if (!e.alive) return false;
  const enemyType = e.type;
  const wasSummoned = !!e.summoner; // kill() clears summoner, so read it before the hit
  const died = enemies.hit(e, dmg, kx, kz);
  skills.onEnemyDamaged(e, dmg);
  const boss = !!e.type.boss;
  const gy = world.heightAt(e.x, e.z);
  vfx.burst({ x: e.x, y: gy + (boss ? 2.2 : 0.95), z: e.z }, HIT_VFX);
  if (died) {
    recordEnemyKill(e.type);
    const pts = e.points ?? e.type.points;
    state.score += pts; // points go up with every kill
    const big = boss || e.type.radius >= 0.8;
    vfx.burst({ x: e.x, y: gy + (boss ? 1.8 : 0.95), z: e.z }, {
      ...PICKUP_VFX, count: boss ? 30 : big ? 22 : 16,
      ringScale: boss ? 11 : big ? 4.6 : 3.4, haloSize: boss ? 9 : big ? 3.8 : 3.0, light: boss ? 30 : 16,
    });
    if (boss) onBossDefeated(e);
    else playEnemyDie();
    addXp(pts); // harder enemies give more experience
    try { weapons?.onKill(e); } catch (err) { console.warn('[weapons] onKill', err); }
  }
  return died;
}

// ---------- experience and level-up choices ----------
function addXp(amount) {
  progress.xp += amount;
  while (progress.xp >= progress.xpNeed) {
    progress.xp -= progress.xpNeed;
    progress.level += 1;
    progress.xpNeed = xpForLevel(progress.level);
    progress.pending += 1;
  }
  recordPlayerLevel(progress.level);
  if (progress.pending > 0 && state.phase === 'playing') offerSkillChoice();
  updateHud();
}

// Pause the fight and show three skill cards.
function offerSkillChoice() {
  const choices = rollChoices(progress.level, skills.levels, 3, Math.random);
  if (!choices.length) {
    progress.pending = 0; // every skill is at max level
    return;
  }
  state.phase = 'levelup';
  unlockMouse(); // free the cursor so the player can click a skill card
  attack.buffer = false;
  pendingChoice = null;
  currentChoices = choices;
  showCardsView();
  renderSkillCards(choices);
  luEl.classList.remove('hidden');
  playLevelUp();
}

function showCardsView() {
  cardsEl.classList.remove('hidden');
  luConfirmEl.classList.add('hidden');
  luSubEl.textContent = 'Choose one skill';
  luHintEl.classList.remove('hidden');
  confirmHintEl.classList.add('hidden');
}

// A card was picked: ask the player to confirm before the skill is added.
function chooseSkill(i) {
  if (state.phase !== 'levelup' || pendingChoice) return;
  const def = currentChoices[i];
  if (!def) return;
  pendingChoice = def;
  const cur = skills.levels[def.id] || 0;
  confirmCardEl.className = `confirm-card tier${def.tier}`;
  confirmIconEl.textContent = def.icon;
  confirmNameEl.textContent = def.name;
  confirmQEl.textContent = `Are you sure you want ${def.name}?`;
  confirmNowEl.textContent = cur === 0 ? def.detail(1) : `Level ${cur} → ${cur + 1} · ${def.detail(cur + 1)}`;
  cardsEl.classList.add('hidden');
  luConfirmEl.classList.remove('hidden');
  luSubEl.textContent = 'Check your choice';
  luHintEl.classList.add('hidden');
  confirmHintEl.classList.remove('hidden');
}

function confirmSkill() {
  if (state.phase !== 'levelup' || !pendingChoice) return;
  const def = pendingChoice;
  pendingChoice = null;
  skills.add(def.id);
  progress.pending = Math.max(0, progress.pending - 1);
  currentChoices = [];
  showCardsView();
  luEl.classList.add('hidden');
  playSkillPick();
  updateSkillChips();
  state.phase = 'playing';
  updateHud();
  if (progress.pending > 0) offerSkillChoice(); // more than one level gained at once
  else lockMouse(); // back to mouse look after the choice
}

// "No, go back": return to the three cards without adding anything.
function cancelSkill() {
  if (state.phase !== 'levelup' || !pendingChoice) return;
  pendingChoice = null;
  showCardsView();
}

function renderSkillCards(choices) {
  cardsEl.innerHTML = '';
  choices.forEach((def, i) => {
    const cur = skills.levels[def.id] || 0;
    const next = cur + 1;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `skill-card tier${def.tier}${cur > 0 ? ' owned' : ''}`;
    btn.dataset.skill = def.id;
    const tagText = cur === 0 ? (def.active ? 'Automatic skill' : 'New skill') : `Level ${cur} → ${next}`;
    const descText = cur === 0 ? def.blurb : def.upgrade(cur);
    const rows = [
      ['key', String(i + 1)],
      ['icon', def.icon],
      ['name', def.name],
      ['stars', '★'.repeat(def.tier) + '☆'.repeat(3 - def.tier)],
      ['tag', tagText],
      ['desc', descText],
      ['now', def.detail(next)],
    ];
    for (const [cls, text] of rows) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = text;
      btn.appendChild(span);
    }
    btn.setAttribute('aria-label', `${def.name}, ${tagText}. ${descText}. ${def.detail(next)}`);
    btn.addEventListener('click', () => chooseSkill(i));
    cardsEl.appendChild(btn);
  });
}

// Action bar for unlocked skills. A slot is added to the bottom bar at the moment
// its skill is unlocked (and removed again when a new run starts). Every skill
// type gets a slot: automatic, passive and ultimate. Each slot shows the level
// and, for skills with a cooldown, the cooldown.
function makeHotbarSlot(def, type) {
  const slot = document.createElement('div');
  slot.className = `slot owned${type === 'ultimate' ? ' ultimate' : ''}${type === 'passive' ? ' passive' : ''}`;
  slot.dataset.skill = def.id;
  if (type === 'ultimate') {
    slot.setAttribute('role', 'button');
    slot.setAttribute('aria-label', `${def.name}, ultimate`);
    slot.tabIndex = 0;
    slot.addEventListener('click', () => { if (state.phase === 'playing') skills.activateUltimate(player.pos); });
  } else {
    slot.setAttribute('role', 'img');
    slot.setAttribute('aria-label', `${def.name}, ${type}`);
  }
  const icon = document.createElement('span'); icon.className = 'slot-icon'; icon.textContent = def.icon;
  const cd = document.createElement('span'); cd.className = 'slot-cd';
  const cdText = document.createElement('span'); cdText.className = 'slot-cdtext';
  const lvl = document.createElement('span'); lvl.className = 'slot-lvl';
  slot.append(icon, cd, cdText, lvl);
  return { slot, cd, cdText, lvl };
}

function buildHotbar() {
  hotbarEl.innerHTML = '';
  hotbarSlots = [];
  // Automatic abilities.
  for (const def of ACTIVE_SKILLS) {
    hotbarSlots.push({ def, type: 'active', btn: null, cd: null, cdText: null, lvl: null, last: '' });
  }
  // Passive abilities (always on, no cooldown).
  for (const def of PASSIVE_SKILLS) {
    hotbarSlots.push({ def, type: 'passive', btn: null, cd: null, cdText: null, lvl: null, last: '' });
  }
  // Skill ultimates: they cast themselves when ready (the Ultimate button now belongs to the weapon).
  for (const def of SKILLS.filter((s) => s.activation === 'manual')) {
    hotbarSlots.push({ def, type: 'ultimate', btn: null, cd: null, cdText: null, lvl: null, last: '' });
  }
}

function fireUltimate() {
  if (!canAct()) return;
  unlockAudio();
  if (weapons) weapons.ultimate();
}

function updateHotbar() {
  for (const s of hotbarSlots) {
    const lvl = skills.levels[s.def.id] || 0;
    if (lvl > 0 && !s.btn) {
      // Unlocked just now: add its slot to the bottom bar.
      const el = makeHotbarSlot(s.def, s.type);
      s.btn = el.slot; s.cd = el.cd; s.cdText = el.cdText; s.lvl = el.lvl; s.last = '';
      hotbarEl.appendChild(s.btn);
    } else if (lvl === 0) {
      if (s.btn) { s.btn.remove(); s.btn = null; s.last = ''; } // locked again after a new run
      continue;
    }
    const cd = s.type === 'passive' ? 0
      : s.type === 'ultimate' ? skills.ultimateCooldown(s.def.id) : skills.cooldown(s.def.id);
    const ready = s.type !== 'passive' && cd <= 0;
    const stateKey = `${lvl}|${cd > 0 ? Math.ceil(cd * 10) : 0}|${ready}`;
    if (stateKey !== s.last) {
      s.last = stateKey;
      s.btn.classList.toggle('owned', lvl > 0);
      s.btn.classList.toggle('cooling', cd > 0);
      s.btn.classList.toggle('ready', ready);
      s.btn.title = s.type === 'passive'
        ? `${s.def.name} Lv ${lvl} · passive · always on`
        : s.type === 'ultimate'
          ? `${s.def.name} Lv ${lvl} · ultimate · ${cd > 0 ? cd.toFixed(0) + 's' : 'ready'}`
          : `${s.def.name} Lv ${lvl} · fires on its own`;
      s.btn.setAttribute('aria-label', s.type === 'passive'
        ? `${s.def.name} level ${lvl}, passive`
        : s.type === 'ultimate'
          ? `${s.def.name} level ${lvl}, ultimate ${ready ? 'ready' : 'cooldown ' + cd.toFixed(1) + 's'}`
          : `${s.def.name} level ${lvl}, automatic`);
      s.cdText.textContent = s.type === 'passive' ? '' : cd > 0 ? cd.toFixed(1) : (ready ? 'ready' : '');
      s.lvl.textContent = `Lv ${lvl}`;
    }
    if (s.type === 'passive') continue; // no cooldown bar for passive skills
    const maxCd = s.def.cooldown(lvl || 1);
    s.cd.style.height = cd > 0 ? `${Math.min(100, (cd / maxCd) * 100)}%` : '0%';
  }
}

function updateSkillChips() {
  chipsEl.innerHTML = '';
  for (const def of SKILLS) {
    const lvl = skills.levels[def.id] || 0;
    if (!lvl) continue;
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.skill = def.id;
    chip.title = `${def.name} Lv ${lvl}`;
    chip.textContent = `${def.icon} ${lvl}`;
    chipsEl.appendChild(chip);
  }
}

// Called by an enemy swipe or a projectile that lands on the runner.
function damagePlayer(dmg, nx, nz) {
  dmg *= damageTakenMul(); // Knight takes 5% less damage.
  skills.onPlayerDamaged(dmg);
  if (player.invuln > 0 || state.phase !== 'playing') return;
  player.hp = Math.max(0, player.hp - dmg);
  recordDamageTaken(dmg);
  setPlayerHpRatio(player.hp / PLAYER_MAX_HP);
  player.invuln = 0.4;
  player.vel.x += nx * 7;
  player.vel.z += nz * 7;
  rig?.impulse(-2.4);
  addTrauma(0.4);
  playHurt();
  // Red screen flash on damage.
  pulseFlash({ red: true, duration: 600 });
  vfx.burst({ x: player.pos.x, y: player.pos.y + 1.0, z: player.pos.z }, { ...HIT_VFX, count: 5, ringScale: 1.6, haloSize: 1.2, light: 0 });
  updateHud();
  if (player.hp <= 0) lose();
}

// Status effects from enemy attacks.
// slow: frost hits make the runner move slower for a short time.
// poison: the runner loses 1 heart every 0.9 s until it wears off.
function applyStatus(kind, value, time) {
  if (state.phase !== 'playing') return;
  if (kind === 'slow') {
    player.slowT = Math.max(player.slowT, time);
    player.slowMul = Math.min(player.slowMul, value);
  } else if (kind === 'poison') {
    if (player.poisonT <= 0) player.poisonTick = 0.7;
    player.poisonT = Math.max(player.poisonT, time);
  }
}

// Gravity wells and black holes pull the runner toward their center.
function pullPlayer(x, z, strength) {
  const dx = x - player.pos.x, dz = z - player.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05 || d > 16) return;
  const step = strength * 0.016 * Math.min(1, d / 1.5 + 0.35); // in meters per frame
  player.pos.x += (dx / d) * step;
  player.pos.z += (dz / d) * step;
}

// Summoned creatures (Shadow Summoner, bosses) go through the same enemy pool.
function spawnMinion(x, z, typeId, opts = {}) {
  return enemies.spawn(x, z, typeId, { wave: waveSys.wave || 1, ...opts });
}

// Flame Imp burst: the creep kills itself, so the reward is handled here.
function onEnemyBurst(e, x, z) {
  const pts = e.points ?? e.type.points;
  state.score += pts;
  addXp(pts);
  vfx.burst({ x, y: world.heightAt(x, z) + 1.0, z }, { ...PICKUP_VFX, count: 12, ringScale: 5.2, haloSize: 3.2, light: 18 });
  playEnemyDie();
}

// Ability sounds from creatures and bosses, mapped to the existing sound effects.
const ENEMY_SOUNDS = {
  boom: playFireBoom, fire: playFire, zap: playZap, cast: playCast, oasis: playNova,
  roar: playBossRoar, swipe: () => playSlash(false), hit: playHit,
  nova: playNova,
};
let lastEnemySound = 0;
// While a boss is fighting, its attack sounds use its own voice (see audio.js).
const BOSS_SOUND_KIND = { roar: 'roar', swipe: 'attack', fire: 'attack', zap: 'attack', boom: 'heavy', cast: 'cast', special: 'special', phase: 'phase' };
function enemySound(name) {
  const kind = BOSS_SOUND_KIND[name];
  if (kind && bossState && !bossState.dead && bossState.e.alive) {
    const now = performance.now();
    if (name === 'special' || name === 'phase' || name === 'roar' || now - lastEnemySound >= 110) {
      lastEnemySound = now;
      if (playBossSound(bossState.e.typeId, kind)) return;
    }
  }
  const fn = ENEMY_SOUNDS[name];
  if (!fn) return;
  const now = performance.now();
  if (name !== 'roar' && now - lastEnemySound < 110) return; // do not stack many ability sounds at once
  lastEnemySound = now;
  fn();
}

// ---------- waves ----------
function startWave(n) {
  const cfg = waveConfig(n);
  waveSys.wave = n;
  waveSys.state = 'active';
  waveSys.remaining = cfg.total;
  waveSys.spawnTimer = 0.15;
  waveSys.spawnEvery = cfg.spawnEvery;
  waveSys.maxAlive = cfg.maxAlive;
  waveSys.hpMul = cfg.hpMul;
  waveSys.speedMul = cfg.speedMul;
  waveSys.table = cfg.table;
  waveSys.bonus = cfg.bonus;
  waveSys.boss = cfg.boss;
  showBanner(cfg.boss ? `Wave ${n} · BOSS` : `Wave ${n}`);
  playWaveStart();
  waveSys.introT = 0;
  if (cfg.boss) {
    // Boss wave: the forest turns into the obsidian pit first. The boss and
    // its escort come out when the pit is ready (see updateWaves).
    startPitTransition();
    waveSys.introT = PIT_IN_TIME - 0.25;
  }
}

function clearWave() {
  state.score += waveSys.bonus;
  waveSys.state = 'intermission';
  waveSys.breakTimer = WAVE_BREAK;
  let healed = false;
  if (player.hp < PLAYER_MAX_HP) {
    player.hp = Math.min(PLAYER_MAX_HP, player.hp + 1);
    healed = true;
  }
  const clearMsg = `Wave ${waveSys.wave} cleared!  +${waveSys.bonus}${healed ? '  +1 ♥' : ''}`;
  showBanner(clearMsg, 2000);
  playWaveClear();
  if (pitReturnAfterWave !== null && waveSys.wave >= pitReturnAfterWave) {
    endPitTransition(); // the forest comes back 1 wave after the boss
    pitReturnAfterWave = null;
  }
  // The knight champion opens after the player clears wave 10.
  // The Buff Wizard champion opens after the player clears wave 20.
  const unlockedNow = [];
  const knightChamp = championById('knight');
  if (waveSys.wave >= 10 && knightChamp && !knightChamp.unlocked) {
    knightChamp.unlocked = true;
    unlockedNow.push('Knight');
  }
  const buffChamp = championById('buff');
  if (waveSys.wave >= 20 && buffChamp && !buffChamp.unlocked) {
    buffChamp.unlocked = true;
    wizardUnlocked = true;
    saveWizardUnlocked();
    unlockedNow.push('Buff Wizard');
  } else if (waveSys.wave >= 20 && wizardUnlocked && buffChamp && !buffChamp.unlocked) {
    buffChamp.unlocked = true;
  }
  if (unlockedNow.length) {
    saveChampionUnlocks();
    for (const opt of setCharacterEl.options) {
      if (opt.value === 'knight') opt.disabled = !knightUnlocked();
      if (opt.value === 'buff' || opt.value === 'skinny') opt.disabled = !wizardUnlocked;
    }
    showBanner(`${clearMsg}  ${unlockedNow.join(' + ')} unlocked!`, 2800);
  }
  recordWaveClear(waveSys.wave);
  updateHud();
}

function updateWaves(dt) {
  if (state.phase !== 'playing') return;
  if (waveSys.state === 'intermission') {
    waveSys.breakTimer -= dt;
    if (waveSys.breakTimer <= 0) startWave(waveSys.wave + 1);
    return;
  }

  // Boss wave: wait for the obsidian pit to rise, then let the boss out.
  if (waveSys.introT > 0) {
    waveSys.introT -= dt;
    if (waveSys.introT <= 0) {
      spawnBoss(waveSys.boss, waveSys.wave);
      waveSys.spawnTimer = 0.2;
    }
    return;
  }

  // Active wave: release the swarm in quick bursts, never more than maxAlive at once.
  waveSys.spawnTimer -= dt;
  const alive = enemies.aliveCount();
  if (waveSys.remaining > 0 && alive < waveSys.maxAlive && waveSys.spawnTimer <= 0) {
    const e = spawnEnemy(8, randomType(null, waveSys.table), { hpMul: waveSys.hpMul, speedMul: waveSys.speedMul, wave: waveSys.wave });
    if (e) {
      waveSys.remaining -= 1;
      waveSys.spawnTimer = waveSys.spawnEvery;
    } else {
      waveSys.spawnTimer = 0.25; // no free slot yet, try again shortly
    }
  }

  // The wave is cleared when every enemy is dead and no bolt is still in the air.
  if (waveSys.remaining === 0 && alive === 0 && !enemies.projs.some((p) => p.active)) {
    clearWave();
  }
}

function spawnEnemy(minDist = 8, typeId = null, opts = {}) {
  let x = 0, z = 0, ok = false, tries = 0;
  const INNER = minDist;
  const OUTER = 30;
  while (!ok && tries++ < 250) {
    const a = Math.random() * Math.PI * 2;
    const r = INNER + Math.sqrt(Math.random()) * (OUTER - INNER);
    x = player.pos.x + Math.cos(a) * r;
    z = player.pos.z + Math.sin(a) * r;
    ok = Math.hypot(x - player.pos.x, z - player.pos.z) >= INNER;
    if (ok) {
      for (const o of world.obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + 1.2) ok = false;
    }
    // Only spawn where the creature can walk to the runner. The outer side of
    // the cliff ring and the sealed bridge tops are not reachable.
    if (ok) ok = enemies.reachable(x, z);
    if (ok) ok = Math.hypot(x, z) <= fieldRadiusNow() - 2; // and inside the play ring (the pit floor during a boss)
    if (ok) {
      // Do not spawn on top of another enemy.
      for (const e of enemies.list) if (e.alive && Math.hypot(x - e.x, z - e.z) < 2.6) ok = false;
    }
  }
  return enemies.spawn(x, z, typeId, opts);
}

// ---------- game events ----------
function addTrauma(amount) {
  if (!settings.shake) return; // screen shake is turned off in the settings
  state.trauma = Math.min(1, state.trauma + amount);
}

function lose() {
  clearTimeout(flashTimer);
  flashEl.classList.remove('red', 'go', 'quick');
  state.phase = 'lost';
  attack.cfg = null;
  attack.buffer = false;
  const isBest = state.score > state.best.score;
  if (isBest) {
    state.best = { score: state.score, wave: waveSys.wave };
    saveBest(state.best);
  }
  winTitleEl.textContent = 'Knocked out!';
  winBigEl.textContent = String(state.score);
  winStatsEl.textContent = `Wave ${waveSys.wave} · Lv ${progress.level} · ${state.time.toFixed(1)}s`;
  winBestEl.textContent = isBest ? 'New best score!' : `Best: ${state.best.score} (wave ${state.best.wave})`;
  winEl.classList.remove('hidden');
  document.body.classList.add('over');
  hidePause();
  unlockMouse(); // free the cursor so the player can click Run again
  addTrauma(0.4);
  recordDeath();
}

function restart() {
  endRun();
  beginRun();
  clearTimeout(flashTimer);
  flashEl.classList.remove('red', 'go', 'quick');
  state.phase = 'ready';
  state.time = 0;
  state.score = 0;
  state.trauma = 0;
  state.hitStop = 0;
  player.pos.set(0, 0, 0);
  player.vel.set(0, 0, 0);
  player.vy = 0;
  player.grounded = true;
  player.facing = 0;
  player.coyote = 0;
  player.jumpBuf = 0;
  player.hp = PLAYER_MAX_HP;
  player.invuln = 0;
  player.slowT = 0;
  player.slowMul = 1;
  player.poisonT = 0;
  player.poisonTick = 0;
  mouseLook.pitch = 0;
  mouseLook.yaw = 0; // camera starts behind the runner, who faces 0
  mouseLook.dx = 0;
  mouseLook.dy = 0;
  attack.cfg = null;
  attack.buffer = false;
  attack.combo = 0;
  attack.comboTimer = 0;
  attack.cool = 0;
  progress.level = 1;
  progress.xp = 0;
  progress.xpNeed = xpForLevel(1);
  progress.pending = 0;
  currentChoices = [];
  pendingChoice = null;
  skills.reset();
  abilityFx.clear(); bossFx.clear();
  resetPit();
  luEl.classList.add('hidden');
  showCardsView();
  updateSkillChips();
  waveSys.wave = 0;
  waveSys.state = 'intermission';
  waveSys.breakTimer = FIRST_BREAK;
  waveSys.remaining = 0;
  waveSys.boss = null;
  waveSys.introT = 0;
  try { weapons?.reset(); } catch (err) { console.warn('[weapons] reset', err); }
  clearTimeout(bossIntroTimer);  clearTimeout(bossIntroTimer);
  bossIntroEl.classList.remove('show');
  bossBarEl.classList.add('hidden');
  bossBarEl.classList.remove('defeated', 'enraged', 'shielding');
  flashEl.classList.remove('go');
  bossState = null;
  bossDeadTimer = 0;
  renderer.clear?.();
  rig?.reset();
  vfx.clear();
  enemies.clear();
  clearTimeout(bannerTimer);
  bannerEl.classList.remove('show');
  winEl.classList.add('hidden');
  document.body.classList.remove('over');
  hidePause();
  scheduleHintFade();
  camCurrent.set(0, CAM_HEIGHT, -CAM_DIST);
  lookCurrent.set(0, CAM_LOOK_H, 0);
  updateHud();
}

// ---------- per-frame update ----------
function updatePlayer(dt) {
  // Status effects: frost slow and poison ticks.
  if (player.slowT > 0) {
    player.slowT = Math.max(0, player.slowT - dt);
    if (player.slowT <= 0) player.slowMul = 1;
  }
  if (player.poisonT > 0 && state.phase === 'playing') {
    player.poisonT = Math.max(0, player.poisonT - dt);
    player.poisonTick -= dt;
    if (player.poisonTick <= 0) {
      player.poisonTick = 0.9;
      player.hp = Math.max(0, player.hp - 1 * damageTakenMul());
      addTrauma(0.15);
      vfx.burst({ x: player.pos.x, y: player.pos.y + 1.0, z: player.pos.z }, { ...HIT_VFX, count: 4, ringScale: 1.4, haloSize: 1.0, light: 0 });
      updateHud();
      if (player.hp <= 0) { lose(); return; }
    }
  }

  // Controls: W runs forward, S runs backward, A and D turn the runner.
  // The camera is free: the mouse turns it around the runner.
  let fwd = 0, turn = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) turn += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) turn -= 1;
  fwd -= touch.z;   // drag the pad up to run forward
  turn += touch.x;  // drag the pad right to turn right
  fwd = Math.max(-1, Math.min(1, fwd));
  turn = Math.max(-1, Math.min(1, turn));
  const len = Math.max(Math.abs(fwd), Math.abs(turn));

  // Mouse look (and a finger drag on a touch screen): it turns the camera (free) or the
  // runner (follow) and tilts the view. The sensitivity setting scales the move (100% = base speed).
  if (mouseLook.dx !== 0 || mouseLook.dy !== 0) {
    const sens = MOUSE_SENS * (settings.mouseSens / 100);
    if (settings.cameraMode === 'follow') player.facing -= mouseLook.dx * sens;
    else mouseLook.yaw -= mouseLook.dx * sens;
    mouseLook.pitch = THREE.MathUtils.clamp(mouseLook.pitch - mouseLook.dy * sens * 0.75, PITCH_MIN, PITCH_MAX);
    mouseLook.dx = 0;
    mouseLook.dy = 0;
  }
  if (Math.abs(turn) > 0.01) player.facing -= turn * TURN_SPEED * dt;
  const ix = Math.sin(player.facing) * fwd; // world direction to move in
  const iz = Math.cos(player.facing) * fwd;
  // The clock starts on the first move or jump, not when the page loads.
  if (len > 0.01 && state.phase === 'ready') state.phase = 'playing';

  // Attacks slow the runner down while the sword is swinging. Swift Boots add speed.
  const speedScale = attack.cfg ? (attack.cfg.kind === 'spin' ? 0.25 : 0.55) : 1;
  const runSpeed = RUN_SPEED * skills.speedMul() * (fwd < 0 ? 0.7 : 1) * (player.slowT > 0 ? player.slowMul : 1);

  // Smooth acceleration toward the target velocity.
  const k = 1 - Math.exp(-ACCEL * dt);
  player.vel.x += (ix * runSpeed * speedScale - player.vel.x) * k;
  player.vel.z += (iz * runSpeed * speedScale - player.vel.z) * k;
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;

  // Jump with a short coyote window and input buffer.
  player.jumpBuf = Math.max(0, player.jumpBuf - dt);
  player.coyote = player.grounded ? 0.1 : Math.max(0, player.coyote - dt);
  if (player.jumpBuf > 0 && player.coyote > 0 && canAct()) {
    state.phase = 'playing';
    player.vy = JUMP_V;
    player.grounded = false;
    player.jumpBuf = 0;
    player.coyote = 0;
    rig.impulse(3.4);
    playJump();
  }

  // Gravity and landing on the ground below. The ground height follows the
  // walkable hills, so the runner walks up and down them. A small snap keeps
  // the feet on the grass while going downhill.
  const gy = world.heightAt(player.pos.x, player.pos.z);
  player.vy += GRAVITY * dt;
  player.pos.y += player.vy * dt;
  const snapDown = player.grounded && player.vy <= 0 && player.pos.y - gy < 0.45;
  if (player.pos.y <= gy || snapDown) {
    const wasAir = !player.grounded;
    const impact = -player.vy;
    player.pos.y = gy;
    player.vy = 0;
    player.grounded = true;
    if (wasAir && impact > 4) {
      rig.impulse(-3.2);
      playLand();
      addTrauma(0.12);
      vfx.burst({ x: player.pos.x, y: gy + 0.08, z: player.pos.z }, DUST_VFX);
    }
  } else {
    player.grounded = false;
  }

  // Keep the runner inside the play ring (the pit floor during a boss fight).
  const r = Math.hypot(player.pos.x, player.pos.z);
  const ringR = Math.min(fieldRadiusNow(), pitT.limit) - PLAYER_RADIUS;
  if (r > ringR) {
    const nx = player.pos.x / r, nz = player.pos.z / r;
    const limit = ringR;
    player.pos.x = nx * limit;
    player.pos.z = nz * limit;
    const vn = player.vel.x * nx + player.vel.z * nz;
    if (vn > 0) {
      player.vel.x -= nx * vn;
      player.vel.z -= nz * vn;
    }
  }

  // Push out of rocks.
  for (const o of world.obstacles) {
    const dx = player.pos.x - o.x;
    const dz = player.pos.z - o.z;
    const dist = Math.hypot(dx, dz);
    const minD = o.r + PLAYER_RADIUS;
    if (dist < minD && dist > 1e-4) {
      const nx = dx / dist, nz = dz / dist;
      player.pos.x = o.x + nx * minD;
      player.pos.z = o.z + nz * minD;
      const vn = player.vel.x * nx + player.vel.z * nz;
      if (vn < 0) {
        player.vel.x -= nx * vn;
        player.vel.z -= nz * vn;
      }
    }
  }
}

// ---------- main loop ----------
const timer = new THREE.Timer();
timer.connect(document);

// Pre-compile every shader program the scene will use, so the first frames do
// not stall while programs build (avoids first-use hitches).
try { renderer.compile(scene, camera); } catch { /* compile is best-effort */ }

renderer.setAnimationLoop(() => {
  timer.update();
  const rawDt = Math.max(timer.getDelta(), 0);
  if (!document.hidden) updateQuality(rawDt);
  const dt = Math.min(rawDt, 0.05);
  state.t += dt;
  if (state.phase === 'playing') state.time += dt;

  // A short freeze frame on a sword hit: the game world slows for a moment.
  let sdt = dt;
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    sdt = dt * 0.06;
  }

  // The level-up choice, the lobby, pause and the game-over card stop the game world.
  const frozen = state.phase === 'levelup' || state.phase === 'lobby' || state.phase === 'paused' || state.phase === 'lost' || state.phase === 'chest';
  if (!frozen) {
    tick(sdt);
    updatePlayer(sdt);
    updateAttack(sdt);
    updateWaves(sdt);
    updatePit(sdt);
    if (weapons) {
      try { weapons.update(sdt); } catch (err) { console.warn('[weapons] update', err); }
      // Skill ultimates no longer have a key: they cast themselves when ready.
      if (state.phase === 'playing') skills.activateUltimate(player.pos);
      // The pack's slow / freeze status applies to the game's enemy movement.
      if (enemies && enemies.list) for (const e of enemies.list) {
        if (!e.alive) continue;
        const m = weapons.slowOf(e);
        if (m < 1) { e.slowT = Math.max(e.slowT, 0.12); e.slowMul = Math.min(e.slowMul || 1, m); }
      }
    }
    if (state.phase === 'playing') skills.update(sdt, player.pos);
    legacySkillFx.visible = !abilityFx.loaded;
    abilityFx.update(sdt);
    const bossDark = bossFx.update(sdt, bossState ? bossState.e : null);
    renderer.toneMappingExposure = 0.86 * (settings.night ? NIGHT_EXPOSURE : 1) * (1 - 0.42 * bossDark);

    enemies.update(sdt, state.t, {
      active: state.phase === 'playing',
      playerX: player.pos.x,
      playerY: player.pos.y - world.heightAt(player.pos.x, player.pos.z), // height above the ground (a jump)
      playerZ: player.pos.z,
      obstacles: world.obstacles,
      fieldRadius: fieldRadiusNow(), // the pit floor during a boss fight
      slowAt: skills.slowAt, // meteor craters slow enemies that stand in them
      onAttack: damagePlayer,
      applyStatus,
      pull: pullPlayer,
      spawnMinion,
      onKill: onEnemyBurst,
      sound: enemySound,
      wave: waveSys.wave || 1,
      speedMul: waveSys.speedMul || 1,
      camRight: { x: camera.matrixWorld.elements[0], z: camera.matrixWorld.elements[2] }, // anchors enemy health-bar fills to the screen-left edge
    });

    vfx.update(dt);
    world.update(dt);
    pit.update(sdt, state.t);
  }

  const speed = Math.hypot(player.vel.x, player.vel.z);
  if (rig) {
    rig.root.position.copy(player.pos);
    rig.root.rotation.y = player.facing;
    rig.update(frozen ? 0 : sdt, { speed, maxSpeed: RUN_SPEED * skills.speedMul(), grounded: player.grounded });
  }

  // Move the sun and its shadow box with the player so shadows stay sharp.
  sun.position.copy(player.pos).add(SUN_OFFSET);
  sun.target.position.copy(player.pos);
  sky.update(dt);
  styleSetTime(state.t);

  // Unique Weapons: weapon model, HUD, collection preview and chest show (also in the lobby).
  if (weapons) {
    try { weapons.frame(dt, state.phase === 'ready' || state.phase === 'playing'); } catch (err) { console.warn('[weapons] frame', err); }
  }

  updateCamera(dt, speed);
  updateHud();
  updateBossHud(dt);
  post.render(state.t);
});

// Initial setup: show the main menu over the field.
initAchievementsUI();
setCloseHandler(closeAchievements);
enterMainMenu();

// Test and debugging hook (read-only use in checks).
window.__game = {
  renderer, scene, camera, state, player, restart, vfx, touch, keys, world, sky, quality, mobile, post,
  enemies, attack, spawnEnemy, damagePlayer, waveConfig, waveSys, startWave, clearWave,
  CHARACTER_PERKS, spellDamageMul, damageTakenMul,
  weapons: () => weapons, weaponSystem: () => weapons, slashPressed, spinPressed, fireUltimate, initWeaponSystem, updateAttack,
  openWeaponsMenu, closeWeaponsMenu, weaponsMenuOpen: () => weaponsMenuOpen,
  pit, pitT, startPitTransition, endPitTransition,
  BOSSES, bossForWave, spawnBoss, applyStatus, bossState: () => bossState,
  progress, skills, addXp, hitEnemy, offerSkillChoice, chooseSkill, confirmSkill, cancelSkill,
  rollChoices, SKILLS, ACTIVE_SKILLS, skillWeight,
  currentChoices: () => currentChoices.slice(),
  pendingChoice: () => (pendingChoice ? pendingChoice.id : null),
  enterLobby, startGame, enterMainMenu, settings, openSettings, closeSettings,
  settingsOpen: () => settingsOpen,
  CHAMPIONS, championById, knightUnlocked, createKnightRig, applyCharacterSelection, rig: () => rig,
  pauseGame, resumeGame, togglePause,
  paused: () => state.phase === 'paused',
  mouseLook, lockMouse, unlockMouse,
  locked: () => document.pointerLockElement === canvas,
};
