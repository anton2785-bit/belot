// Pure Bulgarian Belot rules (belot.bg). No DOM, no network. See SPEC.md.
export const SUITS = ['S', 'H', 'D', 'C'];
export const RANKS = ['7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
export const CONTRACTS = ['C', 'D', 'H', 'S', 'N', 'A']; // clubs < … < no trumps < all trumps

const TRUMP_ORDER = '78QKTA9J'; // weakest → strongest
const PLAIN_ORDER = '789JQKTA';
const TRUMP_PTS = { J: 20, 9: 14, A: 11, T: 10, K: 4, Q: 3, 8: 0, 7: 0 };
const PLAIN_PTS = { A: 11, T: 10, K: 4, Q: 3, J: 2, 9: 0, 8: 0, 7: 0 };
const CARRE_PTS = { J: 200, 9: 150, A: 100, T: 100, K: 100, Q: 100 };
const CARRE_ORDER = 'QKTA9J';

export const suit = c => c[1];
export const rank = c => c[0];
export const isTrump = (c, contract) => contract === 'A' || suit(c) === contract;
export const cardPoints = (c, contract) => (isTrump(c, contract) ? TRUMP_PTS : PLAIN_PTS)[rank(c)];
// Any trump outranks any plain card (only matters in suit contracts; AT/NT compare within the led suit).
const strength = (c, contract) => isTrump(c, contract) ? 8 + TRUMP_ORDER.indexOf(rank(c)) : PLAIN_ORDER.indexOf(rank(c));
const isSuit = contract => SUITS.includes(contract);
const sum = (xs, f) => xs.reduce((n, x) => n + f(x), 0);

export function newGame({ host, seats = [] }) {
  return {
    v: 0, phase: 'lobby', host,
    seats: [0, 1, 2, 3].map(i => seats[i] ?? null),
    target: 151, scores: [0, 0], reserve: 0, round: 0, dealer: 0, turn: 0,
    hands: [[], [], [], []], stock: [], contract: null, taker: null, mult: 1, passes: 0, decl: [[], [], [], []],
    trick: [], leader: 0, piles: [[], [], [], []], tricksWon: [0, 0], points: [0, 0], last: null, result: null,
  };
}

export function trickWinner(trick, contract) {
  const led = suit(trick[0].card);
  let best = trick[0];
  for (const t of trick) {
    const s = suit(t.card);
    if ((s === led || (isSuit(contract) && s === contract)) && strength(t.card, contract) > strength(best.card, contract)) best = t;
  }
  return best.seat;
}

export function legalCards(state, seat) {
  if (state.phase !== 'play' || state.turn !== seat) return [];
  const hand = state.hands[seat], { trick, contract } = state;
  if (!trick.length) return hand;
  const led = suit(trick[0].card);
  const of = s => hand.filter(c => suit(c) === s);
  const top = s => Math.max(-1, ...trick.filter(t => suit(t.card) === s).map(t => strength(t.card, contract)));
  const beat = (cards, s) => { const b = cards.filter(c => strength(c, contract) > top(s)); return b.length ? b : cards; };
  const follow = of(led);
  if (contract === 'N') return follow.length ? follow : hand;
  if (contract === 'A' || led === contract) return follow.length ? beat(follow, led) : hand;
  if (follow.length) return follow;
  if (trickWinner(trick, contract) === (seat + 2) % 4) return hand;
  const trumps = of(contract);
  if (!trumps.length) return hand;
  if (top(contract) < 0) return trumps;
  const over = trumps.filter(c => strength(c, contract) > top(contract));
  return over.length ? over : hand; // no undertrump obligation
}

export function legalBids(state, seat) {
  if (state.phase !== 'bid' || state.turn !== seat) return [];
  const { contract, taker, mult } = state;
  const bids = CONTRACTS.slice(CONTRACTS.indexOf(contract) + 1).map(c => ({ type: 'bid', contract: c }));
  const out = [{ type: 'pass' }, ...bids];
  if (taker !== null && taker % 2 !== seat % 2 && mult === 1) out.push({ type: 'contra' });
  if (taker !== null && taker % 2 === seat % 2 && mult === 2) out.push({ type: 'recontra' });
  return out;
}

export function sortHand(cards, contract) {
  // Rotating S H C D keeps black/red alternation and puts trump first.
  const base = ['S', 'H', 'C', 'D'];
  const order = isSuit(contract) ? [...base.slice(base.indexOf(contract)), ...base.slice(0, base.indexOf(contract))] : base;
  return [...cards].sort((a, b) => order.indexOf(suit(a)) - order.indexOf(suit(b)) || strength(b, contract) - strength(a, contract));
}

export function declarations(hand, contract) {
  if (contract === 'N') return [];
  const out = [];
  for (const r of Object.keys(CARRE_PTS)) {
    const cards = SUITS.map(s => r + s);
    if (cards.every(c => hand.includes(c))) out.push({ type: 'carre', cards, points: CARRE_PTS[r] });
  }
  const used = new Set(out.flatMap(d => d.cards)); // shortcut: carré cards never reused in a sequence; belot.bg lets the player choose
  for (const s of SUITS) {
    let run = [];
    for (const r of [...RANKS, null]) {
      const c = r && r + s;
      if (c && hand.includes(c) && !used.has(c)) { run.push(c); continue; }
      if (run.length >= 3) out.push({ type: 'seq', cards: run, points: run.length === 8 ? 120 : run.length >= 5 ? 100 : run.length === 4 ? 50 : 20 });
      run = [];
    }
  }
  return out;
}

function shuffled() {
  const d = SUITS.flatMap(s => RANKS.map(r => r + s));
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

const dealEach = (s, n) => { for (let i = 1; i <= 4; i++) s.hands[(s.dealer + i) % 4].push(...s.stock.splice(-n)); };

function deal(s, dealer) {
  Object.assign(s, {
    phase: 'bid', dealer, round: s.round + 1, turn: (dealer + 1) % 4,
    hands: [[], [], [], []], stock: shuffled(), contract: null, taker: null, mult: 1, passes: 0, decl: [[], [], [], []],
    trick: [], leader: (dealer + 1) % 4, piles: [[], [], [], []], tricksWon: [0, 0], points: [0, 0], last: null, result: null,
  });
  dealEach(s, 3);
  dealEach(s, 2);
}

function startPlay(s) {
  dealEach(s, 3);
  s.decl = s.hands.map(h => declarations(h, s.contract));
  s.phase = 'play';
  s.turn = s.leader = (s.dealer + 1) % 4;
}

// Best declaration key per team for one type; the team with the strictly better best scores all of that type.
const seqKey = d => d.cards.length * 8 + RANKS.indexOf(rank(d.cards.at(-1)));
const carreKey = d => CARRE_ORDER.indexOf(rank(d.cards[0]));

function score(s) {
  const c = s.contract, t = s.taker % 2, d = 1 - t;
  const capot = s.tricksWon[0] === 8 ? 0 : s.tricksWon[1] === 8 ? 1 : null;
  const teamDecl = team => s.decl.filter((_, i) => i % 2 === team).flat();
  const cards = s.points.map(p => (c === 'N' ? p * 2 : p));
  const belot = [0, 1].map(team => sum(teamDecl(team).filter(x => x.type === 'belot'), x => x.points));
  const decl = [0, 0];
  for (const [type, key] of [['seq', seqKey], ['carre', carreKey]]) {
    const mine = [0, 1].map(team => teamDecl(team).filter(x => x.type === type));
    const best = mine.map(ds => Math.max(-1, ...ds.map(key)));
    if (best[0] !== best[1]) { const w = best[0] > best[1] ? 0 : 1; decl[w] += sum(mine[w], x => x.points); }
  }
  const raw = [0, 1].map(i => cards[i] + decl[i] + belot[i] + (capot === i ? 90 : 0));
  const r = x => Math.floor((x + 10 - (c === 'N' ? 5 : c === 'A' ? 4 : 6)) / 10);
  const both = r(raw[0] + raw[1]) * s.mult;
  const made = raw[t] > raw[d], hanging = raw[t] === raw[d];
  let gained = [0, 0];
  if (hanging) {
    if (s.mult > 1) s.reserve += both;
    else { gained[d] = r(raw[d]); s.reserve += r(raw[t]); }
  } else {
    const w = made ? t : d;
    if (made && s.mult === 1) gained = raw.map(r);
    else gained[w] = both;
    gained[w] += s.reserve;
    s.reserve = 0;
  }
  s.scores = s.scores.map((x, i) => x + gained[i]);
  s.result = { raw, cards, decl, belot, capot, made, hanging, gained };
  const [a, b] = s.scores;
  s.phase = capot === null && Math.max(a, b) >= s.target && a !== b ? 'gameOver' : 'roundEnd'; // "с капо не се излиза"
}

export function apply(state, seat, action) {
  const s = structuredClone(state);
  const need = (cond, msg) => { if (!cond) throw new Error(msg); };
  const myTurn = () => need(s.turn === seat, 'not your turn');
  const bidding = () => { need(s.phase === 'bid', 'not bidding'); myTurn(); };
  const allowed = () => need(legalBids(s, seat).some(b => b.type === action.type && b.contract === action.contract), `cannot ${action.type} now`);
  switch (action?.type) {
    case 'join': {
      need(s.phase === 'lobby', 'game already started');
      // team 0 = N–S (seats 0,2), 1 = E–W (seats 1,3); omitted = any free seat. Joining again with a team switches sides.
      const { team } = action, at = s.seats.findIndex(p => p?.uid === action.uid);
      if (at >= 0 && (team === undefined || at % 2 === team)) break;
      const free = s.seats.findIndex((p, i) => !p && (team === undefined || i % 2 === team));
      need(free >= 0, team === undefined ? 'table full' : 'team full');
      s.seats[free] = at >= 0 ? s.seats[at] : { name: action.name, uid: action.uid, bot: false };
      if (at >= 0) s.seats[at] = null;
      break;
    }
    case 'start':
      need(s.phase === 'lobby', 'game already started');
      need(s.seats[seat]?.uid === s.host, 'only the host can start');
      s.seats = s.seats.map((p, i) => p ?? { name: `Bot ${i + 1}`, uid: null, bot: true });
      s.scores = [0, 0];
      deal(s, s.dealer);
      break;
    case 'bid':
      bidding(); allowed();
      Object.assign(s, { contract: action.contract, taker: seat, mult: 1, passes: 0 });
      s.turn = (seat + 1) % 4;
      break;
    case 'contra':
    case 'recontra':
      bidding(); allowed();
      Object.assign(s, { mult: s.mult * 2, passes: 0 });
      s.turn = (seat + 1) % 4;
      break;
    case 'pass':
      bidding();
      s.passes++;
      s.turn = (seat + 1) % 4;
      if (s.contract && s.passes === 3) startPlay(s);
      else if (!s.contract && s.passes === 4) deal(s, (s.dealer + 1) % 4);
      break;
    case 'play': {
      need(s.phase === 'play', 'not playing'); myTurn();
      const card = action.card, hand = s.hands[seat];
      need(legalCards(s, seat).includes(card), 'illegal card');
      const pair = { K: 'Q', Q: 'K' }[rank(card)] + suit(card);
      if (s.contract !== 'N' && isTrump(card, s.contract) && hand.includes(pair)) { // pair only matches for K/Q
        s.decl[seat].push({ type: 'belot', cards: [card, pair], points: 20 });
      }
      s.hands[seat] = hand.filter(c => c !== card);
      s.trick.push({ seat, card });
      s.turn = (seat + 1) % 4;
      if (s.trick.length < 4) break;
      const w = trickWinner(s.trick, s.contract), team = w % 2;
      s.piles[w].push(...s.trick.map(t => t.card));
      s.tricksWon[team]++;
      s.points[team] += sum(s.trick, t => cardPoints(t.card, s.contract));
      s.last = { trick: s.trick, winner: w };
      s.trick = [];
      s.turn = s.leader = w;
      if (s.hands[w].length === 0) { s.points[team] += 10; score(s); } // last trick +10
      break;
    }
    case 'next':
      need(s.phase === 'roundEnd', 'round not over');
      deal(s, (s.dealer + 1) % 4);
      break;
    default:
      throw new Error('unknown action');
  }
  s.v++;
  return s;
}
