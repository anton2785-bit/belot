// Every card is one absolutely positioned element. layout() says where each card should be;
// update() animates each card from where it is to where it should be (Web Animations API).
import { SUITS, RANKS, sortHand, legalCards } from './engine.js';
import { sound } from './sound.js';

const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const EASE_IN = 'cubic-bezier(0.4, 0, 0.7, 0.6)';
const ALL = SUITS.flatMap(s => RANKS.map(r => r + s));
const GLYPH = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E' };
const SPOT = [[0, 0.42], [0.62, 0], [0, -0.42], [-0.62, 0]]; // trick spots by screen position (me, right, top, left), in card units
const SMALL = 0.42;
const BOT_PACE = 1.3, BOT_HOLD = 1200; // bot games: deal/shuffle slowed, finished trick shown longer, so a human can follow
const later = (name, ms) => setTimeout(() => sound(name), ms);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const $ = q => document.querySelector(q);

const els = {}, timers = {};
let poses = {}, prev = null, zones = {}, legal = [], cw = 64, ch = 90, lifted = null;
export let idleAt = 0;

export function init(onPlay) {
  const layer = $('#cards');
  for (const id of ALL) {
    const el = els[id] = document.createElement('div');
    el.className = 'card';
    el.dataset.id = id;
    el.innerHTML = `<div class="face">${front(id)}<div class="back"></div></div>`;
    layer.append(el);
  }
  for (const el of document.querySelectorAll('[data-card]')) el.innerHTML = front(el.dataset.card); // home hero fan
  const drop = () => { lifted?.firstChild.classList.remove('lift'); lifted = null; };
  layer.addEventListener('pointerdown', e => {
    const c = e.target.closest('.card.mine');
    // No playing while cards are still moving (e.g. a won trick gliding to its pile).
    if (!c || !legal.includes(c.dataset.id) || performance.now() < idleAt) return;
    lifted = c;
    c.firstChild.classList.add('lift');
  });
  layer.addEventListener('pointerup', e => {
    const c = e.target.closest('.card');
    if (c && c === lifted) onPlay(c.dataset.id);
    drop();
  });
  addEventListener('pointercancel', drop);
}

// Classic pip spots for 7-10 as [x, y] fractions of the card; spots below the middle print upside down.
const PIPS = { 7: [[.35, .2], [.65, .2], [.5, .35], [.35, .5], [.65, .5], [.35, .8], [.65, .8]] };
PIPS[8] = [...PIPS[7], [.5, .65]];
PIPS[9] = [.2, .4, .6, .8].flatMap(y => [[.35, y], [.65, y]]).concat([[.5, .5]]);
PIPS[10] = [...PIPS[9].slice(0, 8), [.5, .3], [.5, .7]];
function front(id) {
  const g = GLYPH[id[1]], r = id[0] === 'T' ? '10' : id[0], red = 'HD'.includes(id[1]) ? ' red' : '';
  const ix = c => `<span class="ix${c}">${r}<i>${g}</i></span>`;
  const mid = r === 'A' ? `<span class="ace">${g}</span>`
    : 'JQK'.includes(r) ? `<span class="court"><b>${r}</b><i>${g}</i></span>`
    : PIPS[r].map(([x, y]) => `<i class="pp${y > .5 ? ' dn' : ''}" style="left:${x * 100}%;top:${y * 100}%">${g}</i>`).join('');
  return `<div class="front${red}">${ix('')}${mid}${ix(' br')}</div>`;
}

export function reset() { prev = null; }

function measure() {
  const game = $('#game'), g = game.getBoundingClientRect();
  const W = g.width, H = g.height;
  cw = Math.round(Math.min((W - 24) / 5.4, H * 0.095, 84));
  ch = Math.round(cw * 1.4);
  game.style.setProperty('--cw', cw + 'px');
  game.style.setProperty('--ch', ch + 'px');
  const rect = el => { const b = el.getBoundingClientRect(); return { x: b.left - g.left, y: b.top - g.top, w: b.width, h: b.height }; };
  const t = rect($('#table'));
  return {
    W, C: { x: t.x + t.w / 2, y: t.y + t.h / 2 },
    plates: [0, 1, 2, 3].map(p => rect($(`.plate[data-pos="${p}"]`))),
    handY: $('#handBase').offsetTop - 24 - ch / 2,
  };
}

// Pure: where every card goes for this state, seen from seat `me`.
export function layout(s, me, { W, C, plates, handY }) {
  const P = {}, rel = seat => (seat - me + 4) % 4;
  const put = (id, x, y, o) => { P[id] = { x, y, r: 0, s: 1, z: 1, up: false, ...o }; };
  ALL.forEach((id, i) => put(id, C.x, C.y - i * 0.3, { z: i + 1 }));
  s.stock.forEach((id, i) => put(id, C.x, C.y - i * 0.3, { z: i + 1 }));
  s.piles.forEach((pile, seat) => {
    const p = rel(seat), b = plates[p];
    const [x, y] = p % 2 ? [b.x + b.w / 2, b.y - 8 - ch * SMALL / 2] : [b.x + b.w + 10 + cw * SMALL / 2, b.y + b.h / 2];
    pile.forEach((id, i) => put(id, x, y - i * 0.4, { s: SMALL, z: 20 + i, r: (i * 5) % 7 - 3 }));
  });
  s.hands.forEach((hand, seat) => {
    const p = rel(seat), n = hand.length;
    if (p === 0) {
      const step = Math.min(cw * 0.72, (W - 24 - cw) / Math.max(n - 1, 1));
      sortHand(hand, s.contract).forEach((id, i) => {
        const o = i - (n - 1) / 2;
        put(id, W / 2 + o * step, handY + o * o * 0.9, { r: o * 1.6, up: true, z: 100 + i });
      });
    } else {
      const b = plates[p];
      hand.forEach((id, i) => put(id, b.x + b.w / 2 + (i - (n - 1) / 2) * 7, b.y + b.h + 6 + ch * SMALL / 2, { s: SMALL, z: 50 + i }));
    }
  });
  s.trick.forEach(({ seat, card }, i) => put(card, ...trickXY(rel(seat), C), { up: true, z: 60 + i, r: tilt(card) }));
  return P;
}
const trickXY = (p, C) => [C.x + SPOT[p][0] * cw, C.y + SPOT[p][1] * ch];
const tilt = id => (id.charCodeAt(0) * 7 + id.charCodeAt(1)) % 9 - 4;

function zoneMap(s) {
  const z = {};
  s.stock.forEach(id => { z[id] = 'stock'; });
  s.hands.forEach((h, i) => h.forEach(id => { z[id] = 'h' + i; }));
  s.piles.forEach((h, i) => h.forEach(id => { z[id] = 'p' + i; }));
  s.trick.forEach(t => { z[t.card] = 't'; });
  return z;
}

const tf = p => p.raw ?? `translate(${p.x - cw / 2}px,${p.y - ch / 2}px) rotate(${p.r}deg) scale(${p.s})`;
const same = (a, b) => a && b && a.x === b.x && a.y === b.y && a.r === b.r && a.s === b.s && a.z === b.z;

function place(id, p) {
  const el = els[id];
  el.getAnimations().forEach(a => a.cancel());
  clearTimeout(timers[id]);
  el.style.transform = tf(p);
  el.style.zIndex = p.z;
  el.classList.toggle('up', p.up);
}

// Where the card is on screen right now (mid-flight included).
function current(id) {
  const el = els[id], anims = el.getAnimations();
  if (!anims.length) return poses[id];
  anims.forEach(a => { a.commitStyles(); a.cancel(); });
  return { ...poses[id], raw: el.style.transform, z: +el.style.zIndex };
}

function run(id, pts, flipAt, up) {
  const el = els[id], T = pts.at(-1)[0];
  el.animate(pts.map(([t, p, easing = SPRING]) => ({ offset: t / T, transform: tf(p), zIndex: p.z, easing })), { duration: T });
  const end = pts.at(-1)[1];
  el.style.transform = tf(end);
  el.style.zIndex = end.z;
  clearTimeout(timers[id]);
  if (el.classList.contains('up') !== up) timers[id] = setTimeout(() => el.classList.toggle('up', up), flipAt);
  idleAt = Math.max(idleAt, performance.now() + T);
}

export function update(s, me, instant) {
  const vp = measure(), next = layout(s, me, vp), z1 = zoneMap(s), { C } = vp;
  legal = legalCards(s, me);
  for (const id of ALL) {
    els[id].classList.toggle('mine', z1[id] === 'h' + me);
    els[id].classList.toggle('dim', s.phase === 'play' && s.turn === me && z1[id] === 'h' + me && !legal.includes(id));
  }
  if (!prev) {
    // A fresh deal gets the full shuffle + deal; joining mid-round just places the cards.
    const fresh = s.phase === 'bid' && s.passes === 0 && !s.contract;
    ALL.forEach((id, i) => place(id, fresh ? { x: C.x, y: C.y - i * 0.3, r: 0, s: 1, z: i + 1, up: false } : next[id]));
    poses = fresh ? Object.fromEntries(ALL.map(id => [id, { x: C.x, y: C.y - ALL.indexOf(id) * 0.3, r: 0, s: 1, z: ALL.indexOf(id) + 1, up: false }])) : next;
    prev = fresh ? { ...s, round: -1, last: null } : s;
    zones = fresh ? {} : z1;
    if (!fresh) return;
  }
  if (instant || reduce.matches) {
    for (const id of ALL) {
      const moved = !same(poses[id], next[id]);
      place(id, next[id]);
      if (moved && !instant) els[id].animate([{ opacity: 0.2 }, { opacity: 1 }], 200);
    }
    poses = next; prev = s; zones = z1;
    return;
  }

  const shuffle = s.round !== prev.round;
  const sweep = s.last && JSON.stringify(s.last) !== JSON.stringify(prev.last) ? s.last : null;
  const bots = s.seats.some(p => p?.bot), pace = bots ? BOT_PACE : 1, keep = 350 + (bots ? BOT_HOLD : 700);
  const base = shuffle ? 900 * pace : 0;
  if (shuffle) sound('shuffle');
  if (sweep) later('play', 350), later('sweep', keep + 250);
  const order = [];
  // Bulgarian deal: a packet of 3 to each player, then 2 to each (hands keep deal order); the final 3 are one packet.
  for (const [a, b] of shuffle ? [[0, 3], [3, 5]] : [[0, 8]])
    for (let i = 1; i <= 4; i++) for (const id of s.hands[(s.dealer + i) % 4].slice(a, b)) if (shuffle || [undefined, 'stock'].includes(zones[id])) order.push(id);

  ALL.forEach((id, k) => {
    const to = next[id], from = poses[id], di = order.indexOf(id), st = sweep?.trick.findIndex(t => t.card === id) ?? -1;
    if (!shuffle && st < 0 && same(from, to)) return;
    const pts = [[0, current(id)]];
    const hold = t => pts.push([t, pts.at(-1)[1]]);
    let flipAt = 0;
    if (shuffle) {
      // Face down before gathering, or a face-up card would show its face all the way into another player's hand.
      clearTimeout(timers[id]);
      els[id].classList.remove('up');
      // Gather, quick fan (semicircle), snap back.
      const stack = { x: C.x, y: C.y - k * 0.3, r: 0, s: 1, z: k + 1, up: false }, a = (-75 + 150 * k / 31) * Math.PI / 180;
      pts.push([380 * pace, stack], [600 * pace, { ...stack, x: C.x + Math.sin(a) * ch * 0.6, y: C.y + ch * 0.3 - Math.cos(a) * ch * 0.6, r: a * 180 / Math.PI }], [820 * pace, stack, EASE_IN], [base, stack]);
    }
    if (st >= 0) {
      // Trick won: show the 4th card land, pause, gather into one stack, glide to the winner's pile.
      const [x, y] = trickXY((sweep.trick[st].seat - me + 4) % 4, C), spot = { x, y, r: tilt(id), s: 1, z: 60 + st, up: true };
      pts.push([350, spot], [keep, spot], [keep + 250, { ...spot, x: C.x, y: C.y - st, r: 0, z: 300 + st }], [keep + 700, to]);
      flipAt = keep + 250;
      els[id].classList.add('up'); // a bot's 4th card comes from a face-down hand and goes to a face-down pile: show it in between
    } else if (di >= 0) {
      // Deal: arc through a raised midpoint, staggered 100ms per card in deal order.
      const t0 = base + di * 100 * pace, a = shuffle ? pts.at(-1)[1] : from;
      later('deal', t0);
      pts.push([t0, { ...pts.at(-1)[1], z: 500 + di }, EASE_IN], [t0 + 220, { x: (a.x + to.x) / 2, y: Math.min(a.y, to.y) - ch * 0.8, r: to.r / 2, s: (a.s + to.s) / 2, z: 500 + di }], [t0 + 450, to]);
      flipAt = t0 + 450;
    } else {
      const t0 = base;
      hold(t0);
      pts.push([t0 + 450, to]);
      if (z1[id] === 't') pts.push([t0 + 520, { ...to, s: to.s * 0.93 }], [t0 + 640, to]), later('play', t0 + 450); // impact on the felt
      flipAt = z1[id] === 't' ? t0 : to.up ? t0 + 450 : 0;
    }
    run(id, pts, flipAt, to.up);
  });
  poses = next; prev = s; zones = z1;
}
