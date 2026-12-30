// Achievement UI: renders the achievement menu, shows unlock toasts with sound,
// and grants rewards. Imported by src/main.js.

import {
  getAllAchievements, getStats, isUnlocked, getProgressPct, getTotalPoints,
  popNotification, getAchievement, ULTIMATE_IDS,
} from './achievements.js';

// ---------- elements ----------
let pageEl, listEl, closeBtnEl, unlockedEl, pointsEl, pctEl, toastEl;
let contentEl, headerEl;

// ---------- audio ----------
let audioCtx;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { audioCtx = null; }
  }
  return audioCtx;
}
function playTone(freq, type, dur, vol = 0.08, when = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t); osc.stop(t + dur);
}
function playUnlockSound(transcendent) {
  const ctx = ensureAudio();
  if (!ctx) return;
  if (transcendent) {
    // Arpeggiated fanfare for transcendent achievements.
    const notes = [520, 660, 780, 1040];
    notes.forEach((f, i) => playTone(f, 'square', 0.18, 0.1, i * 0.07));
    playTone(1560, 'triangle', 0.6, 0.12, notes.length * 0.07 + 0.05);
  } else {
    playTone(900, 'sine', 0.12, 0.09, 0);
    playTone(1200, 'sine', 0.12, 0.09, 0.1);
  }
}

// ---------- tier labels ----------
const TIER_LABELS = {
  beginner: 'Tier 1 — Beginner',
  novice: 'Tier 2 — Novice',
  apprentice: 'Tier 3 — Apprentice',
  skilled: 'Tier 4 — Skilled',
  expert: 'Tier 5 — Expert',
  elite: 'Tier 6 — Elite',
  master: 'Tier 7 — Master',
  legendary: 'Tier 8 — Legendary',
  mythic: 'Tier 9 — Mythic',
  transcendent: 'Tier 10 — Transcendent',
};

// ---------- rendering ----------
function progressPctFor(ach) {
  const s = getStats();
  // Approximate per-achievement progress for the bar using the condition threshold.
  // These map the most relevant stat to the achievement's requirement.
  const stat = relevantStat(ach);
  if (!stat) return 0;
  const cur = stat.current;
  const need = stat.need;
  return Math.min(100, Math.round((cur / need) * 100));
}

function relevantStat(ach) {
  const s = getStats();
  const id = ach.id;
  const d = ach.desc.toLowerCase();
  // crude mapping: pick the stat that best matches the description
  const killM = d.match(/defeat (\d+) (enemies|elite enemies|bosses)/);
  if (killM) {
    const n = Number(killM[1]);
    if (d.includes('elite')) return { current: s.eliteKills, need: n };
    if (d.includes('boss')) return { current: s.bossKills, need: n };
    return { current: s.kills, need: n };
  }
  if (d.includes('reach wave')) {
    const m = d.match(/wave (\d+)/); return m ? { current: s.highestWave, need: Number(m[1]) } : null;
  }
  if (d.includes('survive for')) return { current: s.secondsAlive, need: 300 };
  if (d.includes('level up for the first time') || d.includes('level up ')) {
    const m = d.match(/level (\d+)/); const n = m ? Number(m[1]) : 1;
    return { current: s.maxPlayerLevel, need: n };
  }
  if (d.includes('unlock') && d.includes('ability')) {
    const m = d.match(/(\d+) different abilities/); const n = m ? Number(m[1]) : 1;
    return { current: s.abilityUnlockCount, need: n };
  }
  if (d.includes('reach player level')) {
    const m = d.match(/level (\d+)/); return m ? { current: s.maxPlayerLevel, need: Number(m[1]) } : null;
  }
  if (d.includes('ultimate abilities')) {
    const m = d.match(/(\d+) ultimate/); return m ? { current: s.ultimateUnlockCount, need: Number(m[1]) } : null;
  }
  if (d.includes('perfect')) {
    const m = d.match(/(\d+) consecutive waves/); const n = m ? Number(m[1]) : 1;
    return { current: s.consecutivePerfectWaves, need: n };
  }
  if (d.includes('ability in one run') || d.includes('one ability')) {
    const m = d.match(/level (\d+)/); return m ? { current: s.maxAbilityLevel, need: Number(m[1]) } : null;
  }
  if (d.includes('deaths') || d.includes('without dying')) {
    return { current: s.deaths === 0 ? s.highestWave : 0, need: 1 };
  }
  return null;
}

function tierColor(tier) {
  const map = {
    beginner: '#8fe36a', novice: '#6ee7b6', apprentice: '#60a5fa', skilled: '#a78bfa',
    expert: '#f472b6', elite: '#fbbf24', master: '#fb7185', legendary: '#c084fc',
    mythic: '#f43f5e', transcendent: '#ff6b9d',
  };
  return map[tier] || '#fff';
}

function renderAchievements() {
  if (!listEl) return;
  const s = getStats();
  let unlockedCount = 0;
  const all = getAllAchievements();
  all.forEach((a) => { if (isUnlocked(a.id)) unlockedCount++; });
  unlockedEl.textContent = unlockedCount;
  pointsEl.textContent = getTotalPoints();
  pctEl.textContent = getProgressPct() + '%';

  listEl.innerHTML = '';
  const tiers = ['beginner', 'novice', 'apprentice', 'skilled', 'expert', 'elite', 'master', 'legendary', 'mythic', 'transcendent'];
  for (const tier of tiers) {
    const tierAch = all.filter((a) => a.tier === tier);
    if (!tierAch.length) continue;
    const sec = document.createElement('div');
    sec.className = 'ach-tier';
    const h = document.createElement('div');
    h.className = 'ach-tier-title';
    h.textContent = TIER_LABELS[tier];
    h.style.color = tierColor(tier);
    sec.appendChild(h);
    for (const ach of tierAch) {
      const item = document.createElement('div');
      item.className = 'ach-item' + (isUnlocked(ach.id) ? '' : ' locked') + (recentlyUnlocked.has(ach.id) ? ' new' : '');
      const pct = progressPctFor(ach);
      const isUn = isUnlocked(ach.id);
      const rewardText = rewardLabel(ach.reward);
      item.innerHTML = `
        <div class="ach-icon">${ach.icon}</div>
        <div class="ach-info">
          <div class="ach-name">${ach.title}</div>
          <div class="ach-desc">${ach.desc}</div>
        </div>
        <div class="ach-progress"><div class="ach-progress-fill" style="width:${isUn ? 100 : pct}%;background:${isUn ? tierColor(tier) : '#ffd76a'};"></div></div>
        <div class="ach-points">${ach.points}</div>
        <div style="font-size:10px;opacity:0.6;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${rewardText}</div>
      `;
      listEl.appendChild(item);
    }
  }
}

function rewardLabel(r) {
  if (!r) return '';
  const map = {
    coins: `+${r.amount} coins`,
    title: `Title: ${r.text}`,
    skin: `Skin: ${r.id}`,
    vfx: `Effect: ${r.id}`,
    aura: `Aura: ${r.id}`,
    badge: `Badge: ${r.id}`,
  };
  return map[r.type] || r.type;
}

let recentlyUnlocked = new Set();

// ---------- toast ----------
let toastTimer;
const NEW_MARK_ID = 'ach-new-';

function showToast(ach) {
  if (!toastEl) return;
  const tr = ach.tier === 'transcendent';
  toastEl.classList.toggle('transcendent', tr);
  document.getElementById('toastIcon').textContent = ach.icon;
  document.getElementById('toastTitle').textContent = ach.title;
  document.getElementById('toastDesc').textContent = ach.desc;
  document.getElementById('toastReward').textContent = `+${ach.points} pts · ${rewardLabel(ach.reward)}`;
  toastEl.classList.add('shown');
  playUnlockSound(tr);
  // mark as new in the list
  recentlyUnlocked.add(ach.id);
  // mark as new in the list
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.classList.remove('shown'); }, 4500);
}

export let grantReward = (id) => {};
export let closeHandler = () => {};

// ---------- public ----------
export function setRewardGranter(fn) {
  grantReward = fn;
}
export function setCloseHandler(fn) {
  closeHandler = fn;
}
export function initAchievementsUI() {
  pageEl = document.getElementById('achievements-page');
  listEl = document.getElementById('achievementsList');
  closeBtnEl = document.getElementById('achievementsCloseBtn');
  unlockedEl = document.getElementById('achUnlocked');
  pointsEl = document.getElementById('achPoints');
  pctEl = document.getElementById('achPct');
  toastEl = document.getElementById('achievement-toast');

  // Call the current close handler (it is set after this init runs).
  closeBtnEl.addEventListener('click', () => closeHandler());
  pageEl.addEventListener('click', (e) => { if (e.target === pageEl) closeHandler(); });

  // Poll for newly unlocked achievements and show toasts.
  setInterval(() => {
    const n = popNotification();
    if (n) {
      grantReward(n);
      showToast(getAchievement(n));
    }
  }, 250);

  renderAchievements();
}

export function openAchievements() {
  if (!pageEl) return;
  pageEl.classList.remove('hidden');
  document.body.classList.add('in-lobby');
  recentlyUnlocked.clear();
  renderAchievements();
}

export function closeAchievements() {
  if (!pageEl) return;
  pageEl.classList.add('hidden');
  document.body.classList.remove('in-lobby');
}

export function renderAchievementsNow() {
  renderAchievements();
}
