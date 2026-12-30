// Collection screen, chest odds, weapon settings and the in-game weapon HUD.
import { DROP_TABLE, RARITY, QUALITY, STAGES } from './config.js';
import { scaling, stageOf } from './progression.js';

const num = (x) => (x >= 1000 ? Math.round(x).toLocaleString('en-US') : x >= 100 ? x.toFixed(0) : x.toFixed(1));
export const keyName = (c) => c.replace(/^Key|^Digit/, '').replace('Space', 'Space');
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createUi({ arsenal, inventory, viewer, actions }) {
  const chance = Object.fromEntries(DROP_TABLE.map((r) => [r.id, r.chance]));
  const box = el(`<div id="weapons" class="wp" role="dialog" aria-modal="true" aria-labelledby="wpTitle"><div class="wp-box">
    <header><h2 id="wpTitle">Unique weapons</h2><span class="wp-count"></span><nav><button data-tab="list">Collection</button><button data-tab="odds">Chest odds</button><button data-tab="opts">Settings</button></nav><button class="wp-x" type="button" aria-label="Close">✕</button></header>
    <section data-p="list"><div class="wp-grid"></div><div class="wp-info"><div class="wp-view"></div><div class="wp-text"></div></div></section>
    <section data-p="odds" class="wp-odds"></section><section data-p="opts" class="wp-opts"></section></div></div>`);
  const chestBox = el('<div id="chestView" class="cv"></div>');
  const hud = el('<div id="wpnHud" hidden><button class="wh-main" type="button" aria-label="Open weapon collection"><b></b><span></span></button><div class="wh-row"><button class="wh-ult" type="button"><i></i><em></em><kbd></kbd></button><div class="wh-autos"></div></div></div>');
  const prompt = el('<button id="wpnPrompt" type="button" hidden></button>'), touchUlt = el('<button id="wpnUltBtn" type="button" hidden aria-label="Weapon ultimate"><span>✹</span><i></i></button>');
  document.body.append(hud, prompt, touchUlt, box, chestBox);
  const $ = (s) => box.querySelector(s), grid = $('.wp-grid'), text = $('.wp-text');
  let tab = 'list', picked = null, listening = null, run = 0; const thumbs = new Map();

  // ---------- collection ----------
  const cards = Object.fromEntries(arsenal.map((d) => { const c = el(`<button type="button" class="wp-card ${d.rarity}" style="--c:${RARITY[d.rarity].color}"><img alt=""><b>${esc(d.name)}</b><span></span><small>${RARITY[d.rarity].name}</small></button>`); c.onclick = () => pick(d); grid.append(c); return [d.id, c]; }));
  function drawCards() {
    let n = 0;
    for (const d of arsenal) { const c = cards[d.id], L = inventory.level(d.id); if (L) n++; c.classList.toggle('locked', !L); c.classList.toggle('equipped', inventory.equipped === d.id); c.classList.toggle('picked', picked === d); c.querySelector('span').textContent = L ? `Lv ${L}` : 'Not found'; }
    $('.wp-count').textContent = `${n} / ${arsenal.length}`;
  }
  async function drawThumbs(mine) { for (const d of arsenal) { if (mine !== run) return; const L = Math.max(1, inventory.level(d.id)), key = d.id + stageOf(L).index; if (!thumbs.has(key)) { try { thumbs.set(key, (await viewer.thumb(d, L)).url); } catch (e) { console.warn('[weapons] thumbnail', d.id, e); continue; } } cards[d.id].querySelector('img').src = thumbs.get(key); } }
  function info(d) {
    const own = inventory.level(d.id), L = Math.max(1, own), s = scaling(d.rarity, L), sg = stageOf(L), R = RARITY[d.rarity], eq = inventory.equipped === d.id;
    const row = (tag, cls, a, extra = '') => `<li><i class="tag ${cls}">${tag}</i><div><b>${esc(a.name)}</b>${extra}<p>${esc(a.desc)}</p></div></li>`;
    text.innerHTML = `<div class="wp-r" style="color:${R.color}">${R.name} · ${esc(d.style)}</div><h3>${esc(d.name)}</h3><p class="wp-lore">${esc(d.lore)}</p>
      <dl><div><dt>Level</dt><dd>${own || '–'}</dd></div><div><dt>Base damage</dt><dd>${num(d.baseDamage * s.power)}</dd></div><div><dt>Ability power</dt><dd>×${num(s.ability)}</dd></div><div><dt>Chest chance</dt><dd>${chance[d.id]}%</dd></div></dl>
      <div class="wp-stage">${STAGES.map((x, i) => `<i class="${own && i <= sg.index ? 'on' : ''}" title="${x.name}, from level ${x.min}"></i>`).join('')}<span>${own ? `${sg.name} evolution · next at level ${sg.next}` : 'Shown at level 1'}</span></div>
      <button type="button" class="wp-equip" ${own ? '' : 'disabled'}>${!own ? 'Find it in a chest' : eq ? 'Unequip (use the classic sword)' : 'Equip'}</button>
      <ul><li><i class="tag atk">Attack</i><div><b>${esc(d.attack)}</b></div></li>${row('Passive', 'pas', d.passive)}${d.autos.map((a) => row(a.greater ? 'Auto +' : 'Auto', 'auto', a)).join('')}${row('Ultimate', 'ult', d.ultimate, ` <small>${keyName(inventory.data.keys.ultimate)} · ${Math.round(d.ultimate.cooldown * s.cooldown)} s</small>`)}</ul>`;
    text.querySelector('.wp-equip').onclick = () => { inventory.equip(eq ? null : d.id); drawCards(); info(d); };
  }
  async function pick(d) { picked = d; drawCards(); info(d); const mine = ++run; try { viewer.attach($('.wp-view')); await viewer.show(d, Math.max(1, inventory.level(d.id))); if (mine === run) viewer.idle(); } catch (e) { console.warn('[weapons] preview', e); } if (mine !== run) return; await drawThumbs(mine); if (mine === run && picked === d) { try { await viewer.show(d, Math.max(1, inventory.level(d.id))); if (mine === run) viewer.idle(); } catch { /* preview is optional */ } } }

  // ---------- odds + settings ----------
  $('.wp-odds').innerHTML = `<p>Every chest gives exactly one weapon from this table. If you already own it, that weapon goes up one level instead. These are the real odds: nothing changes them behind the scenes.</p><table><thead><tr><th>Weapon</th><th>Rarity</th><th>Chance</th></tr></thead><tbody>${DROP_TABLE.map((r) => { const d = arsenal.find((a) => a.id === r.id), R = RARITY[d.rarity]; return `<tr><td>${esc(d.name)}</td><td style="color:${R.color}">${R.name}</td><td>${r.chance}%</td></tr>`; }).join('')}</tbody><tfoot><tr><td>Total</td><td></td><td>${DROP_TABLE.reduce((a, r) => a + r.chance, 0)}%</td></tr></tfoot></table>`;
  const KEYS = { ultimate: 'Weapon ultimate', chest: 'Open chest', collection: 'Weapon collection' };
  function drawOpts() {
    $('.wp-opts').innerHTML = `<h3>Weapon effects</h3><div class="wp-q">${Object.keys(QUALITY).map((q) => `<button type="button" data-q="${q}" class="${inventory.data.quality === q ? 'on' : ''}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div><p>Lower settings use fewer particles, less screen distortion and weaker lights. Damage never changes.</p><h3>Keys</h3>${Object.entries(KEYS).map(([k, n]) => `<div class="wp-key"><span>${n}</span><button type="button" data-k="${k}">${listening === k ? 'Press a key…' : keyName(inventory.data.keys[k])}</button></div>`).join('')}<p class="wp-warn"></p>`;
  }
  $('.wp-opts').onclick = (e) => { const { q, k } = e.target.dataset; if (q) inventory.setQuality(q); if (k) listening = k; if (q || k) drawOpts(); };
  const RESERVED = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyR', 'KeyQ', 'KeyE', 'Space', 'Escape', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  function show(t) { tab = t; for (const p of box.querySelectorAll('[data-p]')) p.hidden = p.dataset.p !== t; for (const b of box.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === t); if (t === 'opts') drawOpts(); }
  box.querySelector('nav').onclick = (e) => e.target.dataset.tab && show(e.target.dataset.tab);
  $('.wp-x').onclick = () => actions.closeCollection(); box.onclick = (e) => { if (e.target === box) actions.closeCollection(); };
  hud.querySelector('.wh-main').onclick = () => actions.openCollection(); hud.querySelector('.wh-ult').onclick = () => actions.ultimate(); prompt.onclick = () => actions.openChest(); touchUlt.addEventListener('pointerdown', (e) => { e.preventDefault(); actions.ultimate(); });

  // ---------- HUD ----------
  let shown = '', autoEls = [];
  const cache = new Map(), put = (k, v, fn) => { if (cache.get(k) !== v) { cache.set(k, v); fn(v); } };
  function drawHud(h, visible) {
    put('vis', !!h && visible, (v) => { hud.hidden = !v; touchUlt.hidden = !v; }); if (!h || !visible) return;
    const id = h.def.id + h.level + inventory.data.keys.ultimate;
    if (id !== shown) { shown = id; cache.clear(); cache.set('vis', true); const R = RARITY[h.def.rarity]; hud.style.setProperty('--c', R.color); touchUlt.style.setProperty('--c', R.color); hud.querySelector('.wh-main b').textContent = h.def.name; hud.querySelector('.wh-main span').textContent = `Lv ${h.level}`; hud.querySelector('.wh-ult').title = h.def.ultimate.name; hud.querySelector('.wh-ult kbd').textContent = keyName(inventory.data.keys.ultimate); const w = hud.querySelector('.wh-autos'); w.innerHTML = h.autos.map(({ a }) => `<div title="${esc(a.name)}: ${esc(a.desc)}" class="${a.greater ? 'greater' : ''}"><span>${a.icon}</span></div>`).join(''); autoEls = [...w.children]; }
    const u = h.ult, k = u.left > 0 ? Math.round((1 - u.left / u.max) * 100) : 100, ready = k === 100 && !u.busy;
    put('u', k, (v) => { hud.querySelector('.wh-ult').style.setProperty('--k', `${v}%`); touchUlt.style.setProperty('--k', `${v}%`); }); put('ut', u.busy ? '!' : u.left > 0 ? String(Math.ceil(u.left)) : '✹', (v) => { hud.querySelector('.wh-ult em').textContent = v; touchUlt.querySelector('span').textContent = v; }); put('ur', ready, (v) => { hud.querySelector('.wh-ult').classList.toggle('ready', v); touchUlt.classList.toggle('ready', v); }); put('en', h.enhanced, (v) => hud.classList.toggle('enhanced', v));
    h.autos.forEach((a, i) => { put(`a${i}`, Math.round(a.fill * 40), (v) => autoEls[i].style.setProperty('--k', `${v * 2.5}%`)); put(`f${i}`, a.flash > 0.05, (v) => autoEls[i].classList.toggle('fire', v)); });
  }
  return {
    chestBox, drawHud,
    get open() { return box.classList.contains('open'); },
    openCollection(id) { box.classList.add('open'); show('list'); pick(arsenal.find((d) => d.id === (id || inventory.equipped)) || picked || arsenal[0]); },
    closeCollection() { run++; listening = null; box.classList.remove('open'); viewer.clear(); },
    refresh: () => box.classList.contains('open') && drawCards(),
    prompt(t) { put('prompt', t || '', (v) => { prompt.hidden = !v; prompt.textContent = v; }); },
    /** Returns true when the key was used to set a binding. */
    bind(code) { if (!listening) return false; if (code === 'Escape') { listening = null; drawOpts(); return true; } const taken = RESERVED.has(code) || Object.entries(inventory.data.keys).some(([k, c]) => c === code && k !== listening); if (!taken) { inventory.setKey(listening, code); listening = null; } drawOpts(); if (taken) $('.wp-warn').textContent = `${keyName(code)} is already used. Pick another key.`; return true; },
  };
}
