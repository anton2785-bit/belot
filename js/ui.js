// Screens, top bar, player slots, thumb-zone actions and sheets. Cards are drawn by motion.js.
import { SUITS, suit } from './engine.js';

const G = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E' };
const TEAM = ['N–S', 'E–W'], SEAT = ['North', 'East', 'South', 'West'];
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const chip = s => `<span class="chip s${'HD'.includes(s) ? ' red' : ''}">${G[s]}</span>`;
let sheetTimer;

export function render(s, me, { code, uid, online }) {
  const screen = !code ? 'home' : !s || s.phase === 'lobby' ? 'lobby' : 'game';
  for (const id of ['home', 'lobby', 'game']) $(id).hidden = id !== screen;
  $('homeHint').hidden = online;
  if (screen === 'lobby') lobby(s, me, code, uid, online);
  if (screen === 'game') game(s, me);
}

function lobby(s, me, code, uid, online) {
  $('roomCode').textContent = code === 'practice' ? '' : code;
  $('seats').innerHTML = s
    ? s.seats.map((p, i) => `<li class="${i === me ? 'me' : ''}"><span class="text-cream/60">${SEAT[i]} · ${TEAM[i % 2]}</span><span class="truncate">${p ? esc(p.name) + (p.uid === s.host ? ' <span class="text-cream/50">· host</span>' : '') : '<span class="text-cream/40">Open · bot if empty</span>'}</span></li>`).join('')
    : '<li class="justify-center! text-cream/60">Looking for this room…</li>';
  $('lobbyHint').textContent = !s ? '' : online ? 'Share the invite link. Empty seats are filled by bots. Keep this tab open if you created the room.' : 'Open the invite link in another tab of this browser.';
  $('sitForm').hidden = !s || me >= 0;
  $('readyRow').hidden = !s || me < 0;
  $('startBtn').hidden = s?.host !== uid;
  $('waitNote').hidden = s?.host === uid;
}

function game(s, me) {
  const rel = seat => (seat - me + 4) % 4, live = ['bid1', 'bid2', 'play'].includes(s.phase);
  const name = seat => seat === me ? 'You' : esc(s.seats[seat]?.name);
  $('bar').innerHTML = [0, 1].map(t => `<div class="${t === me % 2 ? 'mine' : ''}"><span class="lbl">${TEAM[t]}</span><span class="val num">${s.scores[t]}</span></div>`).join('')
    + `<div><span class="lbl">${s.trump ? 'Trump · ' + name(s.taker) : 'Trump'}</span><span class="val">${s.trump ? chip(s.trump) : '–'}</span></div>`
    + `<div><span class="lbl">Target</span><span class="val num">${s.target}</span></div>`;
  s.seats.forEach((p, seat) => {
    const el = document.querySelector(`.plate[data-pos="${rel(seat)}"]`);
    el.classList.toggle('active', live && s.turn === seat);
    el.innerHTML = `<div class="nm">${name(seat)}</div><div class="meta">${TEAM[seat % 2]}${s.dealer === seat ? '<span class="chip" title="Dealer">D</span>' : ''}${s.taker === seat && s.trump ? chip(s.trump) : ''}</div>`;
  });
  const mine = s.turn === me && live, up = s.upCard && suit(s.upCard);
  $('actions').innerHTML =
    mine && s.phase === 'bid1' ? `<button class="btn" data-act="pass">Pass</button><button class="btn primary" data-act="take">Take <span class="${'HD'.includes(up) ? 'red' : ''}">${G[up]}</span></button>`
    : mine && s.phase === 'bid2' ? `<button class="btn" data-act="pass">Pass</button>` + SUITS.filter(x => x !== up).map(x => `<button class="btn suit${'HD'.includes(x) ? ' red' : ''}" data-act="name:${x}" aria-label="Trump ${x}">${G[x]}</button>`).join('')
    : mine ? '<span class="gold">Your turn</span>'
    : live ? (s.phase === 'play' ? `Waiting for ${name(s.turn)}` : s.phase === 'bid1' ? `${name(s.turn)} to take ${G[up]} or pass` : `${name(s.turn)} to choose trump`)
    : '';
}

export function sheet(s, me, delay) {
  const el = $('sheet'), show = s && ['roundEnd', 'gameOver'].includes(s?.phase);
  clearTimeout(sheetTimer);
  if (!show) return el.classList.remove('open');
  const r = s.result, t = s.taker % 2, row = (label, f, cls = '') => `<tr class="${cls}"><td>${label}</td><td>${f(0)}</td><td>${f(1)}</td></tr>`;
  const over = s.phase === 'gameOver', win = s.scores[0] > s.scores[1] ? 0 : 1;
  el.innerHTML = `<h2>${over ? (win === me % 2 ? 'You win' : `${TEAM[win]} win`) : r.capot !== null ? 'Capot' : r.litige ? 'Litige' : r.made ? 'Contract made' : 'Dedans'}</h2>
    <p class="sub">${TEAM[t]} took ${G[s.trump]}${r.litige ? ` · ${s.reserve} points held in reserve` : ''}</p>
    <table><tr><th></th><th>${TEAM[0]}</th><th>${TEAM[1]}</th></tr>
    ${row('Card points', i => r.points[i])}
    ${row('Belote', i => r.belote === i ? '+20' : '–')}
    ${r.capot !== null ? row('Capot', i => r.capot === i ? '252' : '–') : ''}
    ${row('Round', i => r.gained[i])}
    ${row('Total', i => s.scores[i], 'total')}</table>
    <button class="btn primary" data-act="${over ? 'home' : 'next'}">${over ? 'Done' : 'Next round'}</button>`;
  sheetTimer = setTimeout(() => el.classList.add('open'), delay);
}

export function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1800);
}
