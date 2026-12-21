import config from './firebase-config.js';

export const online = !!config;

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ALPHABET[b % ALPHABET.length]).join('');
export const newRoomCode = () => rand(5);

// localStorage throws in sandboxed iframes / private modes: fall back to memory.
const mem = new Map();
const get = k => { try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { mem.set(k, v); } };

// Online: one id per browser (localStorage) so a player who reopens the link keeps their seat.
// Local: one id per tab (sessionStorage) so several tabs of one browser can be different players.
let uid;
export function myUid() {
  const store = () => (online ? localStorage : sessionStorage);
  try { uid = store().getItem('belot:uid') || uid; } catch {}
  if (!uid) uid = rand(12);
  try { store().setItem('belot:uid', uid); } catch {}
  return uid;
}

export const openRoom = code => (online ? openFirebase(code) : openLocal(code));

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
