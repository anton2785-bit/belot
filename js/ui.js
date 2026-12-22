// Screens, top bar, player slots, thumb-zone actions and sheets. Cards are drawn by motion.js.
import { legalBids } from './engine.js';

const G = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E' };
const TEAM = ['N–S', 'E–W'], SEAT = ['North', 'East', 'South', 'West'];
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const chip = s => `<span class="chip s${'HD'.includes(s) ? ' red' : ''}">${G[s]}</span>`;
const initials = n => { const w = String(n || '?').trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase(); }; // "Bot 3" → B3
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

const RANKN = { J: 'Jacks', 9: 'Nines', A: 'Aces', T: 'Tens', K: 'Kings', Q: 'Queens' };
const declName = d => d.type === 'carre' ? `Carré of ${RANKN[d.cards[0][0]]}` : ['Terce', 'Quarte', 'Quinte', 'Quinte', 'Quinte', 'Quinte + Terce'][d.cards.length - 3];
const conName = c => c === 'N' ? 'NT' : c === 'A' ? 'AT' : chip(c);
const contract = s => s.contract ? conName(s.contract) + (s.mult > 1 ? ` <span class="num">×${s.mult}</span>` : '') : '–';
const BIDS = [['bid:C', G.C, ' suit'], ['bid:D', G.D, ' suit red'], ['bid:H', G.H, ' suit red'], ['bid:S', G.S, ' suit']];
let seen = {}, seenBid = {}, calloutTimer;

function callout(who, what) {
  const el = $('callout');
  el.innerHTML = `<span class="who">${who}</span><span class="what">${what}</span>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => el.classList.remove('show'), 1400);
}

function game(s, me) {
  const rel = seat => (seat - me + 4) % 4, live = ['bid', 'play'].includes(s.phase);
  const name = seat => seat === me ? 'You' : esc(s.seats[seat]?.name);
  const pts = seat => s.decl?.[seat]?.reduce((a, d) => a + d.points, 0);
  $('bar').innerHTML = [0, 1].map(t => `<div class="${t === me % 2 ? 'mine' : ''}"><span class="lbl">${TEAM[t]}</span><span class="val num">${s.scores[t]}</span></div>`).join('')
    + `<div><span class="lbl">${s.contract ? 'Contract · ' + name(s.taker) : 'Contract'}</span><span class="val">${contract(s)}</span></div>`
    + `<div><span class="lbl">Target</span><span class="val num">${s.target}</span></div>`;
  s.seats.forEach((p, seat) => {
    const el = document.querySelector(`.plate[data-pos="${rel(seat)}"]`);
    el.classList.toggle('active', live && s.turn === seat);
    el.innerHTML = `<span class="av t${seat % 2}">${esc(initials(s.seats[seat]?.name))}</span><div class="nm">${name(seat)}</div><div class="meta">${TEAM[seat % 2]}${s.dealer === seat ? '<span class="chip" title="Dealer">D</span>' : ''}${s.taker === seat && s.contract ? ('NA'.includes(s.contract) ? `<span class="chip">${conName(s.contract)}</span>` : chip(s.contract)) + (s.mult > 1 ? `×${s.mult}` : '') : ''}${s.phase !== 'bid' && pts(seat) ? `<span class="chip" title="Declarations">+${pts(seat)}</span>` : ''}</div>`;
  });
  // Big callout for every bid, contra and pass, and the final contract when play starts.
  const b = seenBid, who = (s.turn + 3) % 4, big = c => c === 'N' ? 'No trumps' : c === 'A' ? 'All trumps' : `<span class="${'HD'.includes(c) ? 'red' : ''}">${G[c]}</span>`;
  if (b.round === s.round && b.phase === 'bid') {
    if (s.phase === 'play') callout(`${name(s.taker)} play${s.taker === me ? '' : 's'}`, big(s.contract) + (s.mult > 1 ? ` ×${s.mult}` : ''));
    else if (s.mult > b.mult) callout(name(who), s.mult === 2 ? 'Contra' : 'Re-contra');
    else if (s.contract !== b.contract) callout(name(s.taker), big(s.contract));
    else if (s.passes > b.passes) callout(name(who), 'Pass');
  }
  seenBid = { round: s.round, phase: s.phase, contract: s.contract, mult: s.mult, passes: s.passes };
  // Toast declarations when play starts and each Belot as it is played (once per round).
  const belots = s.decl?.map(ds => ds.filter(d => d.type === 'belot').length) ?? [];
  const again = s.phase === 'play' && seen.round === s.round && seen.play;
  if (again) belots.forEach((n, seat) => n > seen.belots[seat] && toast(`${name(seat)}: Belot`));
  if (s.phase === 'play' && !again && s.hands[me]?.length === 8) {
    const lines = s.decl.map((ds, seat) => [seat, ds.filter(d => d.type !== 'belot' && d.points).map(declName).join(', ')])
      .filter(([, t]) => t).map(([seat, t]) => `${name(seat)}: ${t}`);
    if (lines.length) toast(lines.join('\n'), 3200);
  }
  seen = { round: s.round, play: s.phase === 'play', belots };
  const mine = s.turn === me && live, legal = mine && s.phase === 'bid' ? legalBids(s, me).map(a => a.type === 'bid' ? 'bid:' + a.contract : a.type) : [];
  const btn = ([act, label, cls = '']) => `<button class="btn${cls}" data-act="${act}"${legal.includes(act) ? '' : ' disabled'}>${label}</button>`;
  const high = s.contract ? `${name(s.taker)} bid ${contract(s)}` : 'No bids yet';
  $('actions').classList.toggle('bid', mine && s.phase === 'bid');
  $('actions').innerHTML =
    mine && s.phase === 'bid' ? `<div>${BIDS.map(btn).join('')}</div><div>${[['bid:N', 'No trumps'], ['bid:A', 'All trumps'], legal.includes('recontra') ? ['recontra', 'Re-contra'] : ['contra', 'Contra'], ['pass', 'Pass']].map(btn).join('')}</div>`
    : mine ? '<span class="gold">Your turn</span>'
    : s.phase === 'bid' ? `${high} · ${name(s.turn)} to bid`
    : s.phase === 'play' ? `Waiting for ${name(s.turn)}`
    : '';
}

export function sheet(s, me, delay) {
  const el = $('sheet'), show = s && ['roundEnd', 'gameOver'].includes(s?.phase);
  clearTimeout(sheetTimer);
  if (!show) return el.classList.remove('open');
  const r = s.result, t = s.taker % 2, row = (label, f, cls = '') => `<tr class="${cls}"><td>${label}</td><td>${f(0)}</td><td>${f(1)}</td></tr>`;
  const over = s.phase === 'gameOver', win = s.scores[0] > s.scores[1] ? 0 : 1, dash = v => v || '–';
  el.innerHTML = `<h2>${over ? (win === me % 2 ? 'You win' : `${TEAM[win]} win`) : r.capot !== null ? 'Capot' : r.hanging ? 'Hanging' : r.made ? 'Contract made' : 'Contract failed'}</h2>
    <p class="sub">${TEAM[t]} · ${contract(s)} · ${r.hanging ? 'Hanging (висяща)' : r.made ? 'Made' : 'Failed (вкарана)'}${s.reserve ? ` · ${s.reserve} in reserve` : ''}</p>
    <table><tr><th></th><th>${TEAM[0]}</th><th>${TEAM[1]}</th></tr>
    ${row('Card points', i => r.cards[i])}
    ${row('Declarations', i => dash(r.decl[i]))}
    ${row('Belot', i => dash(r.belot[i]))}
    ${r.capot !== null ? row('Capot', i => r.capot === i ? '+90' : '–') : ''}
    ${row('Total raw', i => r.raw[i])}
    ${row('Game points', i => r.gained[i])}
    ${row('Score', i => s.scores[i], 'total')}</table>
    <button class="btn primary" data-act="${over ? 'home' : 'next'}">${over ? 'Done' : 'Next deal'}</button>`;
  sheetTimer = setTimeout(() => el.classList.add('open'), delay);
}

let toastTimer;
export function toast(text, ms = 1800) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
