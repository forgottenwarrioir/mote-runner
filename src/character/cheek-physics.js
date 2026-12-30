import * as THREE from 'three';

// Keep in sync with the constants in blender/build_wizard.py.
const DEFAULTS = {
  frequency: 3.0,   // wobbles per second: lower = heavier
  damping: 0.15,    // 0 = never stops, 1 = no wobble
  amount: 1,        // 0 = off
  maxOffset: 0.075, // metres
  squeeze: 0.02,    // how far the cheeks may press together, metres
};
const STEP = 1 / 240;

/** Two damped springs, anchored to the hips, that push the Cheek bones around. */
export class CheekPhysics {
  constructor(root, options = {}) {
    Object.assign(this, DEFAULTS, options);
    this.root = root;
    // GLTFLoader strips the dot from "Cheek.L"
    this.sides = ['CheekL', 'CheekR'].map((name) => {
      const bone = root.getObjectByName(name);
      if (!bone) throw new Error(`[wizard] bone ${name} is missing`);
      return { bone, rest: bone.position.clone(), pos: new THREE.Vector3(), vel: new THREE.Vector3(), anchor: new THREE.Vector3(), offset: new THREE.Vector3() };
    });
    this.reset();
  }

  /** Call after teleporting the character. */
  reset() { this.ready = false; }

  /** Smack one side (0 left, 1 right) or both, with a world-space velocity in m/s. */
  bump(velocity, side = null) {
    this.sides.forEach((s, i) => { if (side === null || side === i) s.vel.add(velocity); });
  }

  update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    const hips = this.sides[0].bone.parent;
    hips.updateWorldMatrix(true, false);
    const scale = _s.setFromMatrixScale(hips.matrixWorld).x;
    const max = this.maxOffset * scale;
    _q.setFromRotationMatrix(_m.extractRotation(hips.matrixWorld)).invert();
    const w = Math.PI * 2 * this.frequency, k = w * w, c = 2 * this.damping * w;
    const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n;

    for (const s of this.sides) {
      const target = _t.copy(s.rest).applyMatrix4(hips.matrixWorld);
      if (!this.ready || target.distanceTo(s.anchor) > 2 * scale) {
        s.anchor.copy(target); s.pos.copy(target); s.vel.set(0, 0, 0);
      }
      const av = _v.subVectors(target, s.anchor).divideScalar(dt);   // anchor velocity
      for (let i = 1; i <= n; i++) {
        const a = _a.copy(s.anchor).addScaledVector(av, h * i);
        s.vel.addScaledVector(_o.subVectors(a, s.pos), k * h).addScaledVector(_o.subVectors(s.vel, av), -c * h);
        s.pos.addScaledVector(s.vel, h);
        _o.subVectors(s.pos, a);
        if (_o.length() > max) { s.pos.copy(a).add(_o.setLength(max)); s.vel.lerp(av, 0.3); }
      }
      s.anchor.copy(target);
      s.offset.subVectors(s.pos, target).applyQuaternion(_q).multiplyScalar(this.amount / scale);
    }
    this.ready = true;

    const [L, R] = this.sides;
    const over = L.offset.x - R.offset.x + this.squeeze;             // they can't pass through each other
    if (over < 0) { L.offset.x -= over / 2; R.offset.x += over / 2; }
    for (const s of this.sides) s.bone.position.copy(s.rest).add(s.offset);
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const _s = new THREE.Vector3(), _t = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _o = new THREE.Vector3();

// No-op physics (used when the GLB has no CheekL/CheekR bones).
export const noopPhysics = { bump() {}, reset() {}, update() {} };

// Function-based spring physics for procedural fallback characters (no class
// needed, works with any set of cheek meshes + a hip object).
export function createCheekPhysics(cheeks, hipBone, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const springs = cheeks.map((c) => ({
    cheek: c,
    base: c.position.clone(),
    offset: new THREE.Vector3(),
    vel: new THREE.Vector3(),
  }));
  let active = false;

  function scale() { return hipBone ? Math.max(...hipBone.getWorldScale(new THREE.Vector3()).toArray()) : 1; }

  function bump(velocity, side = null) {
    active = true;
    const s = scale();
    const maxOff = opts.maxOffset * s;
    springs.forEach((sp, i) => {
      if (side !== null && side !== i) return;
      sp.vel.add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2).normalize().multiplyScalar(velocity * opts.amount));
    });
  }

  function reset() {
    active = false;
    springs.forEach((sp) => { sp.offset.set(0, 0, 0); sp.vel.set(0, 0, 0); sp.cheek.position.copy(sp.base); });
  }

  function update(dt) {
    if (!active) return;
    dt = Math.min(dt, 0.1);
    const s = scale();
    const maxOff = opts.maxOffset * s;
    const k = opts.frequency * opts.frequency * (2 * Math.PI) * (2 * Math.PI);
    const c = opts.damping * 2 * Math.PI * opts.frequency;
    for (const sp of springs) {
      sp.vel.addScaledVector(sp.offset, -k * dt).addScaledVector(sp.vel, -c * dt);
      sp.offset.addScaledVector(sp.vel, dt);
      const len = sp.offset.length();
      if (len > maxOff) sp.offset.scale(maxOff / len);
      sp.cheek.position.copy(sp.base).add(sp.offset);
    }
  }

  return { bump, reset, update };
}

export { STEP, DEFAULTS };
