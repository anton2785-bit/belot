// Pure French Belote rules. No DOM, no network. See SPEC.md.
export const SUITS = ['S', 'H', 'D', 'C'];
export const RANKS = ['7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];

const TRUMP_ORDER = '789QKTAJ'; // weakest → strongest
const PLAIN_ORDER = '789JQKTA';
const TRUMP_PTS = { J: 20, 9: 14, A: 11, T: 10, K: 4, Q: 3, 8: 0, 7: 0 };
const PLAIN_PTS = { A: 11, T: 10, K: 4, Q: 3, J: 2, 9: 0, 8: 0, 7: 0 };

export const suit = c => c[1];
export const rank = c => c[0];
export const cardPoints = (c, trump) => (suit(c) === trump ? TRUMP_PTS : PLAIN_PTS)[rank(c)];
// Any trump outranks any plain card.
const strength = (c, trump) => suit(c) === trump ? 8 + TRUMP_ORDER.indexOf(rank(c)) : PLAIN_ORDER.indexOf(rank(c));

export function newGame({ host, seats = [] }) {
  return {
    v: 0, phase: 'lobby', host,
    seats: [0, 1, 2, 3].map(i => seats[i] ?? null),
    target: 1000, scores: [0, 0], reserve: 0, round: 0, dealer: 0, turn: 0,
    hands: [[], [], [], []], stock: [], upCard: null, passes: 0, trump: null, taker: null, belote: null,
    trick: [], leader: 0, piles: [[], [], [], []], tricksWon: [0, 0], points: [0, 0], last: null, result: null,
  };
}

export function trickWinner(trick, trump) {
  const led = suit(trick[0].card);
  let best = trick[0];
  for (const t of trick) {
    const s = suit(t.card);
    if ((s === trump || s === led) && strength(t.card, trump) > strength(best.card, trump)) best = t;
  }
  return best.seat;
}

export function legalCards(state, seat) {
  if (state.phase !== 'play' || state.turn !== seat) return [];
  const hand = state.hands[seat], { trick, trump } = state;
  if (!trick.length) return hand;
  const led = suit(trick[0].card);
  const of = s => hand.filter(c => suit(c) === s);
  const topTrump = Math.max(-1, ...trick.filter(t => suit(t.card) === trump).map(t => strength(t.card, trump)));
  const overTrumps = of(trump).filter(c => strength(c, trump) > topTrump);
  const follow = of(led);
  if (led === trump) return follow.length ? (overTrumps.length ? overTrumps : follow) : hand;
  if (follow.length) return follow;
  if (trickWinner(trick, trump) === (seat + 2) % 4) return hand;
  const trumps = of(trump);
  if (!trumps.length) return hand;
  return overTrumps.length ? overTrumps : trumps;
}

export function sortHand(cards, trump) {
  // Rotating S H C D keeps black/red alternation and puts trump first.
  const base = ['S', 'H', 'C', 'D'];
  const order = trump ? [...base.slice(base.indexOf(trump)), ...base.slice(0, base.indexOf(trump))] : base;
  return [...cards].sort((a, b) => order.indexOf(suit(a)) - order.indexOf(suit(b)) || strength(b, trump) - strength(a, trump));
}

function shuffled() {
  const d = SUITS.flatMap(s => RANKS.map(r => r + s));
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

function deal(s, dealer) {
  const stock = shuffled();
  Object.assign(s, {
    phase: 'bid1', dealer, round: s.round + 1, turn: (dealer + 1) % 4,
    hands: [[], [], [], []], upCard: null, passes: 0, trump: null, taker: null, belote: null,
    trick: [], leader: (dealer + 1) % 4, piles: [[], [], [], []], tricksWon: [0, 0], points: [0, 0], last: null, result: null,
  });
  for (let i = 1; i <= 4; i++) s.hands[(dealer + i) % 4] = stock.splice(-5);
  s.upCard = stock.pop();
  s.stock = stock;
}

function takeTrump(s, seat, trump) {
  s.trump = trump;
  s.taker = seat;
  for (let i = 1; i <= 4; i++) {
    const p = (s.dealer + i) % 4;
    if (p === seat) s.hands[p].push(s.upCard, ...s.stock.splice(-2));
    else s.hands[p].push(...s.stock.splice(-3));
  }
  s.upCard = null;
  const has = (h, r) => h.includes(r + trump);
  const b = s.hands.findIndex(h => has(h, 'K') && has(h, 'Q'));
  s.belote = b < 0 ? null : b;
  s.phase = 'play';
  s.turn = s.leader = (s.dealer + 1) % 4;
}

function score(s) {
  const t = s.taker % 2, d = 1 - t;
  const bel = [0, 1].map(team => (s.belote !== null && s.belote % 2 === team ? 20 : 0));
  const total = [0, 1].map(team => s.points[team] + bel[team]);
  const capot = s.tricksWon[0] === 8 ? 0 : s.tricksWon[1] === 8 ? 1 : null;
  const gained = [0, 0];
  let made = false, litige = false, winner;
  if (capot !== null) {
    gained[capot] = 252 + bel[capot];
    gained[1 - capot] = bel[1 - capot];
    made = capot === t;
    winner = capot;
  } else if (total[t] > total[d]) {
    gained[t] = total[t]; gained[d] = total[d]; made = true; winner = t;
  } else if (total[t] < total[d]) {
    gained[d] = 162 + bel[d]; gained[t] = bel[t]; winner = d;
  } else {
    gained[d] = total[d]; litige = true;
  }
  if (litige) s.reserve += total[t];
  else { gained[winner] += s.reserve; s.reserve = 0; }
  s.scores = s.scores.map((x, i) => x + gained[i]);
  s.result = { points: [...s.points], belote: s.belote === null ? null : s.belote % 2, capot, made, litige, gained };
  const [a, b] = s.scores;
  s.phase = Math.max(a, b) >= s.target && a !== b ? 'gameOver' : 'roundEnd';
}

export function apply(state, seat, action) {
  const s = structuredClone(state);
  const need = (cond, msg) => { if (!cond) throw new Error(msg); };
  const myTurn = () => need(s.turn === seat, 'not your turn');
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
    case 'take':
      need(s.phase === 'bid1', 'not bidding round 1'); myTurn();
      takeTrump(s, seat, suit(s.upCard));
      break;
    case 'name':
      need(s.phase === 'bid2', 'not bidding round 2'); myTurn();
      need(SUITS.includes(action.suit) && action.suit !== suit(s.upCard), 'cannot name that suit');
      takeTrump(s, seat, action.suit);
      break;
    case 'pass':
      need(s.phase === 'bid1' || s.phase === 'bid2', 'not bidding'); myTurn();
      s.passes++;
      s.turn = (s.turn + 1) % 4;
      if (s.passes === 4) s.phase = 'bid2';
      if (s.passes === 8) deal(s, (s.dealer + 1) % 4);
      break;
    case 'play': {
      need(s.phase === 'play', 'not playing'); myTurn();
      need(legalCards(s, seat).includes(action.card), 'illegal card');
      s.hands[seat] = s.hands[seat].filter(c => c !== action.card);
      s.trick.push({ seat, card: action.card });
      s.turn = (seat + 1) % 4;
      if (s.trick.length < 4) break;
      const w = trickWinner(s.trick, s.trump), team = w % 2;
      s.piles[w].push(...s.trick.map(t => t.card));
      s.tricksWon[team]++;
      s.points[team] += s.trick.reduce((n, t) => n + cardPoints(t.card, s.trump), 0);
      s.last = { trick: s.trick, winner: w };
      s.trick = [];
      s.turn = s.leader = w;
      if (s.hands[w].length === 0) { s.points[team] += 10; score(s); } // dix de der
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
