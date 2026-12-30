// Keyframed attack animation for the runner. Each weapon brings its own frames.
// Frame: [u, { R:[x,z], L:[x,z] | 'two', g, t, yaw, lean, lift, roll, leg }] ; missing values carry over.
//   R / L  shoulder rotation: x -1.45 = arm forward, -2.8 = overhead; z swings the arm sideways (+ = weapon side)
//   g      angle between arm and weapon (0 = straight out of the fist)     t  twist of the weapon round its own axis
import * as THREE from 'three';

const REST = { R: [-0.35, 0.16], L: null, g: -0.85, t: 0, yaw: 0, lean: 0, lift: 0, roll: 0, leg: 0 };
const EASE = { io: (k) => k * k * (3 - 2 * k), out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k, snap: (k) => 1 - (1 - k) ** 5 };
const lerp = THREE.MathUtils.lerp;
const two = (R) => [R[0], R[1] + 0.62];

/** A pose is valid only when it carries a non-empty frame list and fade timings. */
function isPose(p) {
  return !!p && Array.isArray(p.list) && p.list.length > 0 &&
    Number.isFinite(p.fadeIn) && Number.isFinite(p.fadeOut);
}

/** Safe fallback used when a pose is missing or malformed. */
const EMPTY_POSE = { list: [], fadeIn: 0.12, fadeOut: 0.24 };

export function pose(frames, { fadeIn = 0.12, fadeOut = 0.24 } = {}) {
  if (!Array.isArray(frames) || frames.length === 0) {
    return { list: [], fadeIn: Number.isFinite(fadeIn) ? fadeIn : 0.12, fadeOut: Number.isFinite(fadeOut) ? fadeOut : 0.24 };
  }
  let last = REST;
  const fi = Number.isFinite(fadeIn) ? fadeIn : 0.12;
  const fo = Number.isFinite(fadeOut) ? fadeOut : 0.24;
  const list = frames.map(([u, f]) => { const ff = f || {}; last = { ease: 'io', ...last, ...ff, ease: ff.ease || 'io' }; const L = last.L === 'two' ? two(last.R) : last.L; return { u: Number.isFinite(u) ? u : 0, ...last, L, isTwo: last.L === 'two' }; });
  return { list, fadeIn: fi, fadeOut: fo };
}

const out = { R: [0, 0], L: [0, 0], hasL: false, g: 0, t: 0, yaw: 0, lean: 0, lift: 0, roll: 0, leg: 0 };
function sample(p, u) {
  if (!isPose(p)) return out;
  const F = p.list; let i = 0;
  while (i < F.length - 2 && u > F[i + 1].u) i++;
  const a = F[i], b = F[Math.min(i + 1, F.length - 1)];
  const k = b.u > a.u ? EASE[b.ease](Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u)))) : 1;
  for (const n of ['g', 't', 'yaw', 'lean', 'lift', 'roll', 'leg']) out[n] = lerp(a[n], b[n], k);
  out.R[0] = lerp(a.R[0], b.R[0], k); out.R[1] = lerp(a.R[1], b.R[1], k);
  const la = a.L || b.L, lb = b.L || a.L; out.hasL = !!la;
  if (la) { out.L[0] = lerp(la[0], lb[0], k); out.L[1] = lerp(la[1], lb[1], k); }
  else { out.L[0] = 0; out.L[1] = 0; }
  return out;
}

/** Drives the rig after its own animation has run. */
export function createPoser(mounts, getRig) {
  let act = null, hold = null, rig = getRig();
  const applyArm = (arm, v, k) => { if (!arm || !v) return; arm.rotation.x = lerp(arm.rotation.x, v[0], k); arm.rotation.y = lerp(arm.rotation.y, 0, k); arm.rotation.z = lerp(arm.rotation.z, v[1], k); };
  function apply(f, k) {
    if (!f) return;
    rig = getRig();
    if (!rig) return;
    applyArm(rig.armR, f.R, k);
    if (f.hasL) applyArm(rig.armL, f.L, k);
    for (const h of ['R', 'L']) { if (!mounts[h]) continue; mounts[h].rotation.x = Math.PI + lerp(mounts[h].rotation.x - Math.PI, f.g ?? 0, k); if (mounts[h].twist) mounts[h].twist.rotation.y = lerp(mounts[h].twist.rotation.y, f.t ?? 0, k); }
    const yaw = k < 1 ? (f.yaw ?? 0) - Math.round((f.yaw ?? 0) / (Math.PI * 2)) * Math.PI * 2 : (f.yaw ?? 0);
    if (rig.body) { rig.body.rotation.y = lerp(rig.body.rotation.y, yaw, k); rig.body.rotation.x += (f.lean ?? 0) * k; rig.body.rotation.z += (f.roll ?? 0) * k; rig.body.position.y += (f.lift ?? 0) * k; }
    if (f.leg && rig.legL && rig.legR) { rig.legL.rotation.x = lerp(rig.legL.rotation.x, -f.leg, k); rig.legR.rotation.x = lerp(rig.legR.rotation.x, f.leg, k); }
  }
  return {
    setHold(p) { hold = isPose(p) ? p : null; },
    play(p, dur) {
      // Only animate when there is an actual pose (frames). A missing pose
      // (e.g. the classic sword's combo or its "None" ultimate) leaves act
      // unset so the caller stays in control and no stale animation runs.
      if (!isPose(p)) { act = null; return; }
      const d = Number.isFinite(dur) && dur > 0 ? dur : 0.4;
      act = { p, dur: d, t: 0 };
    },
    stop() { act = null; },
    get busy() { return !!act; },
    update(dt, spinning) {
      for (const h of ['R', 'L']) { if (mounts[h]) { mounts[h].rotation.x = Math.PI - 0.85; if (mounts[h].twist) mounts[h].twist.rotation.y = 0; } }
      if (spinning) { act = null; return; }
      if (hold) apply(sample(hold, 0), 0.85);
      if (!act || !isPose(act.p)) { act = null; return; }
      act.t += Number.isFinite(dt) ? dt : 0;
      const u = act.t / act.dur;
      if (u >= 1) { act = null; return; }
      const { fadeIn, fadeOut } = act.p;
      const fi = Number.isFinite(fadeIn) && fadeIn > 0 ? fadeIn : 0.12;
      const fo = Number.isFinite(fadeOut) && fadeOut > 0 ? fadeOut : 0.24;
      apply(sample(act.p, u), Math.min(1, EASE.io(Math.min(1, u / fi)), EASE.io(Math.min(1, (1 - u) / fo))));
    },
  };
}