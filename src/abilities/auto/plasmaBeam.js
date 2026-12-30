// Plasma Beam — automatic ability (hotbar slot 12).
// Fires a beam that damages every enemy in its path.

export default {
  id: 'plasmaBeam',
  name: 'Plasma Beam',
  icon: '🔦',
  tier: 2,
  base: 6,
  max: Infinity,
  active: true,
  slot: 12,
  activation: 'auto',
  color: 0x00f0ff,
  description: 'Automatic ability. Fires a plasma beam that damages every enemy in its path for a short time. Each level raises damage, beam length, width and duration, and shortens the cooldown. Every ten levels add one more beam.',
  blurb: 'Fires a concentrated plasma beam that continuously damages everything in its path. Higher levels widen, lengthen and strengthen the beam and add more beams.',
  width: (l) => 0.4 + 0.05 * l,
  length: (l) => 8 + l,
  dmg: (l) => 1 + 0.4 * l,
  duration: (l) => 0.5 + 0.1 * l,
  beams: (l) => 1 + Math.floor(l / 10),
  cooldown: (l) => Math.max(1.0, 3.0 - 0.15 * (l - 1)),
  detail(l) { return `Automatic · ${this.beams(l)} beam${this.beams(l) > 1 ? 's' : ''} · ${this.length(l).toFixed(1)} m · ${this.width(l).toFixed(2)} m wide · dmg ${this.dmg(l).toFixed(1)}/s · ${this.duration(l).toFixed(1)} s · cooldown ${this.cooldown(l).toFixed(1)}s`; },
  upgrade(l) { const b = this.beams(l + 1) > this.beams(l) ? ` · ${this.beams(l + 1)} beams` : ''; return `Beams ${this.beams(l)}${b} · length ${this.length(l).toFixed(1)} → ${this.length(l + 1).toFixed(1)} m · width ${this.width(l).toFixed(2)} → ${this.width(l + 1).toFixed(2)} m · dmg ${this.dmg(l).toFixed(1)} → ${this.dmg(l + 1).toFixed(1)}`; },
  visual: {
    look: 'A sustained cyan plasma beam drawn as a live lightning ribbon: an electric-blue glow strip (0x3f9cff) around a white-blue core (0xd4eeff), 0.45 m wide and 9 m long at level 1, fired from chest height (1 m) toward the target. The beam is re-drawn with fresh zigzags every frame, so it crackles and shifts continuously. The start point has a blue rune circle (0x1a4cff), a cyan shock ring, a white star flare and a small spiral of sparks.',
    motion: 'Each cast fires 1 + one per 10 levels beams fanned out by 0.18 rad between neighbours. A beam lasts 0.5 + 0.1 x level seconds (0.6 s at level 1) and reaches 8 + level metres. While it is on, 8 white-to-blue sparks fly out from the player and every 0.12 s enemies within 1.4 times the beam width take damage.',
    impact: 'The cast gives camera shake 0.1, a white star flare (1.2 m to 4 m) and the "zap" sound. There is no explosion at the end; the ribbon simply stops when the duration ends.',
    levelUp: 'Each level adds +1 m length, +0.05 m width, +0.4 damage and +0.1 s duration, and cuts 0.15 s from the cooldown (minimum 1.0 s). Every 10 levels adds one more beam. Visually the ribbon gets longer, thicker and lasts longer with each level, and extra beams spread into a fan aimed at the target.',
  },
};
