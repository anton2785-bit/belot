import test from 'node:test';
import assert from 'node:assert/strict';
import { SUITS, RANKS, cardPoints, newGame, legalCards, trickWinner, apply, sortHand } from '../js/engine.js';
import { botMove } from '../js/bot.js';

const DECK = SUITS.flatMap(s => RANKS.map(r => r + s));
const seated = () => {
  let s = newGame({ host: 'h' });
  s = apply(s, null, { type: 'join', name: 'H', uid: 'h' });
  return apply(s, 0, { type: 'start' });
};
// A play-phase state with explicit hands and trick.
const playState = (o) => ({ ...newGame({ host: 'h' }), phase: 'play', trump: 'H', taker: 0, dealer: 3, ...o });
const allCards = s => [...s.hands.flat(), ...s.stock, ...(s.upCard ? [s.upCard] : []), ...s.trick.map(t => t.card), ...s.piles.flat()];

test('card points sum to 152 per trump, 162 with dix de der', () => {
  for (const t of SUITS) assert.equal(DECK.reduce((n, c) => n + cardPoints(c, t), 0), 152);
});

test('trickWinner', () => {
  const tr = cards => cards.map((card, seat) => ({ seat, card }));
  assert.equal(trickWinner(tr(['TS', 'AS', 'KS', '7S']), 'H'), 1);
  assert.equal(trickWinner(tr(['TS', 'AD', '7H', 'AS']), 'H'), 2); // small trump beats ace
  assert.equal(trickWinner(tr(['TS', 'AD', 'JC', '9C']), 'H'), 0); // off-suit cannot win
  assert.equal(trickWinner(tr(['9H', 'AH', 'JH', 'TH']), 'H'), 2);
  assert.equal(trickWinner(tr(['JS', 'QS', '9S', '8S']), 'H'), 1); // plain: Q > J > 9
});

test('legal: must follow suit', () => {
  const s = playState({ turn: 1, trick: [{ seat: 0, card: 'AS' }], hands: [[], ['7S', 'KS', 'JH', 'AD'], [], []] });
  assert.deepEqual(legalCards(s, 1), ['7S', 'KS']);
  assert.deepEqual(legalCards(s, 2), []); // not your turn
});

test('legal: overtrump when trump led, any trump if cannot', () => {
  const hands = [[], ['7H', 'AH', 'JS'], [], []];
  assert.deepEqual(legalCards(playState({ turn: 1, trick: [{ seat: 0, card: 'TH' }], hands }), 1), ['AH']);
  assert.deepEqual(legalCards(playState({ turn: 1, trick: [{ seat: 0, card: 'JH' }], hands }), 1), ['7H', 'AH']);
  // overtrump even when partner is winning
  const s = playState({ turn: 2, trick: [{ seat: 0, card: 'TH' }, { seat: 1, card: '7H' }], hands: [[], [], ['8H', 'AH'], []] });
  assert.deepEqual(legalCards(s, 2), ['AH']);
});

test('legal: must trump when void and partner not winning', () => {
  const s = playState({ turn: 1, trick: [{ seat: 0, card: 'AS' }], hands: [[], ['7H', 'AD'], [], []] });
  assert.deepEqual(legalCards(s, 1), ['7H']);
});

test('legal: may discard when partner winning', () => {
  const s = playState({ turn: 2, trick: [{ seat: 0, card: 'AS' }, { seat: 1, card: '7S' }], hands: [[], [], ['7H', 'AD'], []] });
  assert.deepEqual(legalCards(s, 2), ['7H', 'AD']);
});

test('legal: overtrump when void, undertrump when cannot', () => {
  const trick = [{ seat: 0, card: 'AS' }, { seat: 1, card: 'AH' }];
  assert.deepEqual(legalCards(playState({ turn: 2, trick, hands: [[], [], ['7H', 'JH', 'AD'], []] }), 2), ['JH']);
  assert.deepEqual(legalCards(playState({ turn: 2, trick, hands: [[], [], ['7H', '8H', 'AD'], []] }), 2), ['7H', '8H']);
});

test('dealing counts and take', () => {
  let s = seated();
  assert.equal(s.phase, 'bid1');
  assert.equal(s.round, 1);
  assert.equal(s.turn, 1);
  assert.ok(s.hands.every(h => h.length === 5));
  assert.ok(s.upCard);
  assert.equal(s.stock.length, 11);
  assert.ok(s.seats.slice(1).every(p => p.bot));
  const up = s.upCard;
  s = apply(s, 1, { type: 'take' });
  assert.equal(s.phase, 'play');
  assert.equal(s.trump, up[1]);
  assert.ok(s.hands.every(h => h.length === 8));
  assert.ok(s.hands[1].includes(up));
  assert.equal(s.stock.length, 0);
  assert.equal(s.upCard, null);
  assert.equal(s.turn, 1);
  assert.equal(new Set(s.hands.flat()).size, 32);
});

test('bid flow: 8 passes redeal with dealer+1, bid2 rules', () => {
  let s = seated();
  for (let i = 0; i < 4; i++) s = apply(s, s.turn, { type: 'pass' });
  assert.equal(s.phase, 'bid2');
  assert.equal(s.turn, 1);
  assert.throws(() => apply(s, 1, { type: 'name', suit: s.upCard[1] }));
  assert.throws(() => apply(s, 1, { type: 'take' }));
  assert.throws(() => apply(s, 2, { type: 'pass' }));
  for (let i = 0; i < 4; i++) s = apply(s, s.turn, { type: 'pass' });
  assert.equal(s.phase, 'bid1');
  assert.equal(s.dealer, 1);
  assert.equal(s.round, 2);
  assert.equal(s.turn, 2);
  assert.equal(s.passes, 0);
  const named = SUITS.find(x => x !== s.upCard[1]);
  for (let i = 0; i < 4; i++) s = apply(s, s.turn, { type: 'pass' });
  s = apply(s, 2, { type: 'name', suit: named });
  assert.equal(s.trump, named);
  assert.equal(s.taker, 2);
});

test('lobby: join, host-only start, no mutation', () => {
  let s = newGame({ host: 'h' });
  s = apply(s, null, { type: 'join', name: 'A', uid: 'a' });
  s = apply(s, null, { type: 'join', name: 'H', uid: 'h' });
  const same = apply(s, null, { type: 'join', name: 'H', uid: 'h' });
  assert.deepEqual(same.seats, s.seats);
  assert.throws(() => apply(s, 0, { type: 'start' }), /host/);
  const before = structuredClone(s);
  apply(s, 1, { type: 'start' });
  assert.deepEqual(s, before);
});

test('belote detection', () => {
  const s = { ...newGame({ host: 'h' }), phase: 'bid1', dealer: 3, turn: 0, upCard: '7H',
    hands: [['KH', 'QH', '7S', '8S', '9S'], ['TS', 'JS', 'QS', 'KS', 'AS'], ['7D', '8D', '9D', 'TD', 'JD'], ['QD', 'KD', 'AD', '7C', '8C']],
    stock: ['9C', 'TC', 'JC', 'QC', 'KC', 'AC', '8H', '9H', 'TH', 'JH', 'AH'] };
  assert.equal(apply(s, 0, { type: 'take' }).belote, 0);
  assert.equal(apply(s, 0, { type: 'pass' }).belote, null);
});

// Final trick: seat 0 leads AS and wins 11 + 10 dix de der = 21 for team 0.
const finalTrick = (o) => {
  const s = playState({ turn: 0, leader: 0, hands: [['AS'], ['7S'], ['8S'], ['9S']], ...o });
  return [0, 1, 2, 3].reduce((st, seat) => apply(st, seat, { type: 'play', card: st.hands[seat][0] }), s);
};

test('scoring: made', () => {
  const s = finalTrick({ points: [80, 61], tricksWon: [4, 3] });
  assert.deepEqual(s.points, [101, 61]);
  assert.deepEqual(s.result.gained, [101, 61]);
  assert.equal(s.result.made, true);
  assert.equal(s.phase, 'roundEnd');
});

test('scoring: dedans, belote kept by taker team', () => {
  const s = finalTrick({ points: [40, 101], tricksWon: [3, 4], belote: 2 });
  assert.deepEqual(s.result.gained, [20, 162]); // 61+20 < 101
  assert.equal(s.result.made, false);
});

test('scoring: litige goes to reserve, then to next winner', () => {
  let s = finalTrick({ points: [60, 81], tricksWon: [4, 3] });
  assert.equal(s.result.litige, true);
  assert.deepEqual(s.result.gained, [0, 81]);
  assert.equal(s.reserve, 81);
  s = finalTrick({ scores: s.scores, reserve: s.reserve, points: [80, 61], tricksWon: [4, 3] });
  assert.deepEqual(s.result.gained, [182, 61]);
  assert.equal(s.reserve, 0);
});

test('scoring: capot 252 (+belote)', () => {
  let s = finalTrick({ points: [141, 0], tricksWon: [7, 0] });
  assert.deepEqual(s.result.gained, [252, 0]);
  assert.equal(s.result.capot, 0);
  s = finalTrick({ points: [141, 0], tricksWon: [7, 0], belote: 1 });
  assert.deepEqual(s.result.gained, [252, 20]);
});

test('gameOver at target, tie keeps playing', () => {
  assert.equal(finalTrick({ scores: [990, 0], points: [80, 61], tricksWon: [4, 3] }).phase, 'gameOver');
  assert.equal(finalTrick({ scores: [899, 939], points: [80, 61], tricksWon: [4, 3] }).phase, 'roundEnd'); // 1000 = 1000
  assert.throws(() => apply(finalTrick({ scores: [990, 0], points: [80, 61], tricksWon: [4, 3] }), 0, { type: 'next' }));
});

test('sortHand groups suits, trump first, strongest first', () => {
  assert.deepEqual(sortHand(['7S', 'JH', '9H', 'AS', 'TC'], 'H'), ['JH', '9H', 'TC', 'AS', '7S']);
});

test('fuzz: 300 bot games', () => {
  for (let g = 0; g < 300; g++) {
    let s = seated(), scores = [0, 0], steps = 0;
    while (s.phase !== 'gameOver') {
      assert.ok(++steps < 20000, 'game does not end');
      if (s.phase === 'roundEnd') { s = apply(s, 0, { type: 'next' }); continue; }
      const seat = s.turn, a = botMove(s, seat);
      assert.ok(a, 'bot returned no action');
      if (a.type === 'play') assert.ok(legalCards(s, seat).includes(a.card));
      const prev = s;
      s = apply(s, seat, a);
      assert.equal(s.v, prev.v + 1);
      const cards = allCards(s);
      assert.equal(cards.length, 32);
      assert.equal(new Set(cards).size, 32);
      if (s.result && !prev.result) {
        assert.equal(s.result.points[0] + s.result.points[1], 162);
        scores = scores.map((x, i) => x + s.result.gained[i]);
        assert.deepEqual(s.scores, scores);
      }
    }
    assert.ok(Math.max(...s.scores) >= 1000 && s.scores[0] !== s.scores[1]);
  }
});

test('lobby: pick a team and switch sides', () => {
  let s = newGame({ host: 'h' });
  s = apply(s, null, { type: 'join', name: 'H', uid: 'h', team: 1 });
  assert.equal(s.seats.findIndex(p => p?.uid === 'h'), 1);
  s = apply(s, null, { type: 'join', name: 'A', uid: 'a', team: 1 });
  assert.equal(s.seats[3].uid, 'a');
  assert.throws(() => apply(s, null, { type: 'join', name: 'B', uid: 'b', team: 1 }), /team full/);
  s = apply(s, null, { type: 'join', uid: 'a', team: 0 });
  assert.equal(s.seats[0].name, 'A'); assert.equal(s.seats[3], null);
});
