// App flow: rooms, actions, bots. Rendering lives in ui.js, card motion in motion.js.
import { newGame, apply } from './engine.js';
import { botMove } from './bot.js';
import { openRoom, myUid, newRoomCode, online } from './store.js';
import { render, sheet, toast } from './ui.js';
import * as motion from './motion.js';
import { sound, soundOn, toggleSound } from './sound.js';

const BOT_DELAY = 1200; // ms a bot waits after the cards settle, so a human can follow

const uid = myUid();
let room = null, code = null, state = null, unsub = null, botTimer, actTimer, wasMine = false, lastEnd = '';
const $ = id => document.getElementById(id);
const seatOf = s => s?.seats.findIndex(p => p?.uid === uid) ?? -1;
const savedName = () => { try { return localStorage.getItem('belot:name') || ''; } catch { return ''; } };

// Practice never touches the network: a tiny in-memory store with the same API as store.js.
function memoryRoom() {
  let s = null;
  const subs = new Set();
  return {
    subscribe(cb) { subs.add(cb); cb(s); return () => subs.delete(cb); },
    async update(fn) { const n = fn(s); if (n === undefined) return false; s = n; subs.forEach(cb => cb(s)); return true; },
  };
}

function enter(r, c) {
  unsub?.();
  motion.reset();
  room = r; code = c;
  unsub = r.subscribe(s => { state = s; draw(); });
}

function draw(instant) {
  const me = seatOf(state), view = Math.max(me, 0);
  render(state, me, { code, uid, online });
  if (state && state.phase !== 'lobby') motion.update(state, view, instant);
  const wait = Math.max(0, motion.idleAt - performance.now());
  sheet(state, view, wait + 200);
  // Controls appear once the cards have landed, so you see your hand before you bid or play.
  clearTimeout(actTimer);
  $('actions').classList.toggle('wait', wait > 0);
  actTimer = setTimeout(() => $('actions').classList.remove('wait'), wait);
  // Sound cues once the cards settle: when it becomes my turn, and the round result.
  const s = state, g = s?.result?.gained, mine = ['bid', 'play'].includes(s?.phase) && s.turn === me && me >= 0;
  const end = g && ['roundEnd', 'gameOver'].includes(s.phase) ? `${s.round}:${s.scores}` : '';
  if (mine && !wasMine || end && end !== lastEnd) setTimeout(() => sound(mine ? 'turn' : g[view % 2] > g[1 - view % 2] ? 'win' : 'lose'), wait);
  wasMine = mine; lastEnd = end;
  if (state?.phase === 'lobby' && me < 0 && !$('nameIn').value) $('nameIn').value = savedName();
  bots();
}

// The host's client plays for the bots, after the cards on screen have settled.
function bots() {
  clearTimeout(botTimer);
  const s = state;
  if (!s || s.host !== uid || !['bid', 'play'].includes(s.phase) || !s.seats[s.turn]?.bot) return;
  botTimer = setTimeout(() => room.update(c => c?.v === s.v ? apply(c, c.turn, botMove(c, c.turn)) : undefined),
    Math.max(0, motion.idleAt - performance.now()) + BOT_DELAY);
}

function act(action) {
  const v = state?.v, me = seatOf(state);
  return room.update(c => {
    if (c?.v !== v) return;
    try { return apply(c, me, action); } catch (e) { toast(e.message); }
  });
}

function home() {
  unsub?.();
  room = code = state = null;
  history.replaceState(null, '', location.pathname);
  draw();
}

async function join(c, create) {
  try {
    enter(await openRoom(c, create), c);
    history.replaceState(null, '', '?room=' + c);
    return true;
  } catch (e) {
    toast(e.message);
    home();
  }
}
addEventListener('belot:lost', () => { toast('Lost the host. The room continues when they come back.'); home(); });

const actions = {
  async practice() {
    const r = memoryRoom(), name = savedName() || 'You';
    await r.update(() => {
      const s = apply(newGame({ host: uid }), -1, { type: 'join', name, uid });
      return apply(s, 0, { type: 'start' });
    });
    enter(r, 'practice');
  },
  async create() {
    const c = newRoomCode();
    if (await join(c, true)) await room.update(cur => cur ?? newGame({ host: uid }));
  },
  async share() {
    const url = `${location.origin}${location.pathname}?room=${code}`;
    if (navigator.share) return navigator.share({ title: 'Belot', text: `Join my Belot table: ${code}`, url }).catch(() => {});
    await navigator.clipboard?.writeText(url).catch(() => {});
    toast('Invite link copied');
  },
  switch: () => act({ type: 'join', uid, team: 1 - seatOf(state) % 2 }),
  start: () => act({ type: 'start' }),
  bid: c => act({ type: 'bid', contract: c }),
  pass: () => act({ type: 'pass' }),
  contra: () => act({ type: 'contra' }),
  recontra: () => act({ type: 'recontra' }),
  next: () => act({ type: 'next' }),
  home,
  sound: () => $('sound').setAttribute('aria-pressed', toggleSound()),
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const [k, arg] = b.dataset.act.split(':');
  actions[k](arg);
});
$('joinForm').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('joinCode').value.trim().toUpperCase();
  if (c.length === 5) join(c); else toast('Enter the 5-letter room code');
});
$('sitForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('nameIn').value.trim().slice(0, 16) || 'Player';
  try { localStorage.setItem('belot:name', name); } catch {}
  act({ type: 'join', name, uid, team: +(e.submitter?.value ?? 0) });
});
addEventListener('resize', () => state && draw(true));

$('sound').setAttribute('aria-pressed', soundOn());
motion.init(card => act({ type: 'play', card }));
const deep = new URLSearchParams(location.search).get('room');
if (deep) join(deep.toUpperCase()); else draw();
navigator.serviceWorker?.register('sw.js').catch(() => {}); // refused in sandboxed previews
