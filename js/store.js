import config from './firebase-config.js';

// Firebase if configured, else direct peer connections (PeerJS); local tabs only where WebRTC is missing.
export const online = !!config || 'RTCPeerConnection' in globalThis;

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ALPHABET[b % ALPHABET.length]).join('');
export const newRoomCode = () => rand(5);

// localStorage throws in sandboxed iframes / private modes: fall back to memory.
const mem = new Map();
const get = k => { try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { mem.set(k, v); } };

// Firebase: one id per browser (localStorage) so a player who reopens the link keeps their seat.
// Peer/local: one id per tab (sessionStorage) so several tabs of one browser can be different players.
let uid;
export function myUid() {
  const store = () => (config ? localStorage : sessionStorage);
  try { uid = store().getItem('belot:uid') || uid; } catch {}
  if (!uid) uid = rand(12);
  try { store().setItem('belot:uid', uid); } catch {}
  return uid;
}

// create: this tab may become the host of a new room (peer mode only).
export const openRoom = (code, create) => (config ? openFirebase(code) : online ? openPeer(code, create) : openLocal(code));

const subs = new Map(); // key -> Set of same-tab callbacks
const parse = s => (s ? JSON.parse(s) : null);

globalThis.addEventListener?.('storage', e => {
  subs.get(e.key)?.forEach(cb => cb(parse(e.newValue)));
});

function openLocal(code) {
  const key = `belot:room:${code}`;
  if (!subs.has(key)) subs.set(key, new Set());
  const cbs = subs.get(key);
  return {
    subscribe(cb) {
      cbs.add(cb);
      cb(parse(get(key)));
      return () => cbs.delete(cb);
    },
    async update(fn) {
      const next = fn(parse(get(key)));
      if (next === undefined) return false;
      const s = JSON.stringify(next);
      set(key, s);
      cbs.forEach(cb => cb(parse(s)));
      return true;
    },
  };
}

async function openFirebase(code) {
  const base = 'https://www.gstatic.com/firebasejs/13.5.1/';
  const { initializeApp } = await import(base + 'firebase-app.js');
  const { getDatabase, ref, onValue, runTransaction, serverTimestamp } = await import(base + 'firebase-database.js');
  const db = getDatabase(initializeApp(config));
  const room = ref(db, `rooms/${code}`);
  // Keep a listener open so transactions start from the cached value instead of a blind null.
  await new Promise((resolve, reject) => onValue(room, resolve, reject));
  return {
    subscribe: cb => onValue(room, snap => cb(parse(snap.val()?.s))),
    async update(fn) {
      const res = await runTransaction(room, raw => {
        const next = fn(parse(raw?.s));
        return next === undefined ? undefined : { s: JSON.stringify(next), t: serverTimestamp() };
      });
      return res.committed;
    },
  };
}

// Peer mode: the room creator's tab is the server. It owns peer id "belot-room-CODE" on the public PeerJS
// broker and keeps the state in localStorage; guests send {base, next} and the host accepts it only if
// base is still its current version (compare-and-set), otherwise it resends the real state.
// shortcut: guests are trusted to send honest states and the room pauses while the host tab is closed;
// move to Firebase (paste a config) for a server-held room.
const PEER = globalThis.BELOT_PEER; // test hook: options for a local peerjs server

function loadPeer() {
  if (globalThis.Peer) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = Object.assign(document.createElement('script'), { src: new URL('vendor/peerjs.min.js', import.meta.url), onload: ok });
    s.onerror = () => fail(new Error('Could not load the network library'));
    document.head.append(s);
  });
}

const peerOpen = peer => new Promise((ok, fail) => {
  peer.on('open', ok);
  peer.on('error', fail);
});

async function openPeer(code, create) {
  await loadPeer();
  const id = 'belot-room-' + code;
  const me = new Peer(id, PEER);
  try {
    await peerOpen(me);
  } catch (e) {
    me.destroy();
    if (e.type !== 'unavailable-id') throw new Error('Network error: ' + (e.type || e.message));
    return guestRoom(id);
  }
  // The id was free: nobody hosts this room. Only its creator (or a host reloading its tab) may take it.
  if (create || get(`belot:room:${code}`)) return hostRoom(me, code);
  me.destroy();
  throw new Error('Room not found. Is the host still online?');
}

function hostRoom(peer, code) {
  const room = openLocal(code), key = `belot:room:${code}`, conns = new Set();
  const cur = () => parse(get(key));
  room.subscribe(s => conns.forEach(c => c.open && c.send({ s })));
  peer.on('connection', c => {
    c.on('open', () => { conns.add(c); c.send({ s: cur() }); });
    c.on('data', ({ base, next }) => {
      if ((cur()?.v ?? null) === base) room.update(() => next);
      else c.send({ s: cur() });
    });
    c.on('close', () => conns.delete(c));
  });
  // The broker drops idle peers; reconnect so new guests can still find the host.
  peer.on('disconnected', () => peer.reconnect());
  return room;
}

async function guestRoom(id) {
  const peer = new Peer(PEER);
  await peerOpen(peer);
  const conn = peer.connect(id, { reliable: true }), cbs = new Set();
  let s = null;
  const emit = () => cbs.forEach(cb => cb(s));
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('Room not found. Is the host still online?')), 10000);
    conn.on('open', () => { clearTimeout(t); ok(); });
  });
  await new Promise(ok => conn.once('data', m => { s = m.s; ok(); }));
  conn.on('data', m => { s = m.s; emit(); });
  conn.on('close', () => globalThis.dispatchEvent?.(new CustomEvent('belot:lost')));
  return {
    subscribe(cb) { cbs.add(cb); cb(s); return () => cbs.delete(cb); },
    async update(fn) {
      const next = fn(s);
      if (next === undefined) return false;
      conn.send({ base: s?.v ?? null, next });
      s = next; emit(); // optimistic; the host resends its state if it refused
      return true;
    },
  };
}
