import test from 'node:test';
import assert from 'node:assert/strict';
import { SUITS, RANKS, cardPoints, newGame, legalCards, legalBids, trickWinner, apply, sortHand, declarations } from '../js/engine.js';
import { botMove } from '../js/bot.js';

const DECK = SUITS.flatMap(s => RANKS.map(r => r + s));
const seated = () => {
  let s = newGame({ host: 'h' });
  s = apply(s, null, { type: 'join', name: 'H', uid: 'h' });
  return apply(s, 0, { type: 'start' });
};
// A play-phase state with explicit hands and trick.
const playState = (o) => ({ ...newGame({ host: 'h' }), phase: 'play', contract: 'H', taker: 0, dealer: 3, ...o });
const allCards = s => [...s.hands.flat(), ...s.stock, ...s.trick.map(t => t.card), ...s.piles.flat()];
const tr = cards => cards.map((card, seat) => ({ seat, card }));
const types = bids => bids.map(b => b.contract ?? b.type);

test('card points: suit 152, NT 120, AT 248 (+10 last trick)', () => {
  for (const t of SUITS) assert.equal(DECK.reduce((n, c) => n + cardPoints(c, t), 0), 152);
  assert.equal(DECK.reduce((n, c) => n + cardPoints(c, 'N'), 0), 120);
  assert.equal(DECK.reduce((n, c) => n + cardPoints(c, 'A'), 0), 248);
});

test('trickWinner: suit, NT, AT', () => {
  assert.equal(trickWinner(tr(['TS', 'AS', 'KS', '7S']), 'H'), 1);
  assert.equal(trickWinner(tr(['TS', 'AD', '7H', 'AS']), 'H'), 2); // small trump beats ace
  assert.equal(trickWinner(tr(['9H', 'AH', 'TH', 'QH']), 'H'), 0); // trump 9 > A
  assert.equal(trickWinner(tr(['9H', 'AH', 'JH', 'TH']), 'H'), 2);
  assert.equal(trickWinner(tr(['9S', 'JS', 'AH', 'TS']), 'N'), 3); // plain T > J > 9, off-suit ace loses
  assert.equal(trickWinner(tr(['TS', '9S', 'JH', 'AS']), 'A'), 1); // AT: 9 > A > T, off-suit J loses
});

test('legal: follow suit, not your turn', () => {
  const s = playState({ turn: 1, trick: [{ seat: 0, card: 'AS' }], hands: [[], ['7S', 'KS', 'JH', 'AD'], [], []] });
  assert.deepEqual(legalCards(s, 1), ['7S', 'KS']);
  assert.deepEqual(legalCards(s, 2), []);
});

test('legal suit: must beat when trump led', () => {
  const hands = [[], ['7H', 'AH', 'JS'], [], []];
  assert.deepEqual(legalCards(playState({ turn: 1, trick: [{ seat: 0, card: 'TH' }], hands }), 1), ['AH']);
  assert.deepEqual(legalCards(playState({ turn: 1, trick: [{ seat: 0, card: 'JH' }], hands }), 1), ['7H', 'AH']);
});

test('legal suit: void → trump, partner winning → any, overtrump else any card', () => {
  assert.deepEqual(legalCards(playState({ turn: 1, trick: [{ seat: 0, card: 'AS' }], hands: [[], ['7H', 'AD'], [], []] }), 1), ['7H']);
  const partner = [{ seat: 0, card: 'AS' }, { seat: 1, card: '7S' }];
  assert.deepEqual(legalCards(playState({ turn: 2, trick: partner, hands: [[], [], ['7H', 'AD'], []] }), 2), ['7H', 'AD']);
  const trumped = [{ seat: 0, card: 'AS' }, { seat: 1, card: 'AH' }];
  assert.deepEqual(legalCards(playState({ turn: 2, trick: trumped, hands: [[], [], ['7H', 'JH', 'AD'], []] }), 2), ['JH']);
  assert.deepEqual(legalCards(playState({ turn: 2, trick: trumped, hands: [[], [], ['7H', '8H', 'AD'], []] }), 2), ['7H', '8H', 'AD']); // no undertrump obligation
});

test('legal NT: only follow suit', () => {
  const hands = [[], ['7S', 'KS', 'JH'], [], []];
  assert.deepEqual(legalCards(playState({ contract: 'N', turn: 1, trick: [{ seat: 0, card: 'AS' }], hands }), 1), ['7S', 'KS']);
  assert.deepEqual(legalCards(playState({ contract: 'N', turn: 1, trick: [{ seat: 0, card: 'AD' }], hands }), 1), ['7S', 'KS', 'JH']);
});

test('legal AT: follow and beat if able, void → any', () => {
  const hands = [[], ['7S', 'AS', 'JS', 'QH'], [], []];
  assert.deepEqual(legalCards(playState({ contract: 'A', turn: 1, trick: [{ seat: 0, card: 'TS' }], hands }), 1), ['AS', 'JS']);
  assert.deepEqual(legalCards(playState({ contract: 'A', turn: 1, trick: [{ seat: 0, card: '9S' }], hands }), 1), ['JS']);
  const noBeat = [[], ['7S', 'AS', 'QH'], [], []];
  assert.deepEqual(legalCards(playState({ contract: 'A', turn: 1, trick: [{ seat: 0, card: 'JS' }], hands: noBeat }), 1), ['7S', 'AS']);
  assert.deepEqual(legalCards(playState({ contract: 'A', turn: 1, trick: [{ seat: 0, card: 'JD' }], hands }), 1), hands[1]);
});

test('deal: 5 each, stock 12, bidding from dealer+1', () => {
  const s = seated();
  assert.equal(s.phase, 'bid');
  assert.equal(s.round, 1);
  assert.equal(s.turn, 1);
  assert.ok(s.hands.every(h => h.length === 5));
  assert.equal(s.stock.length, 12);
  assert.ok(s.seats.slice(1).every(p => p.bot));
  assert.equal(s.target, 151);
});

test('bidding: order, legality, contra/recontra permissions, higher bid resets mult', () => {
  let s = seated();
  assert.deepEqual(types(legalBids(s, 1)), ['pass', 'C', 'D', 'H', 'S', 'N', 'A']);
  assert.deepEqual(legalBids(s, 2), []);
  assert.throws(() => apply(s, 2, { type: 'pass' }), /turn/);
  assert.throws(() => apply(s, 1, { type: 'contra' }));
  s = apply(s, 1, { type: 'bid', contract: 'H' });
  assert.equal(s.taker, 1);
  assert.deepEqual(types(legalBids(s, 2)), ['pass', 'S', 'N', 'A', 'contra']);
  assert.throws(() => apply(s, 2, { type: 'bid', contract: 'D' }));
  assert.throws(() => apply(s, 2, { type: 'recontra' }));
  s = apply(s, 2, { type: 'pass' });
  assert.ok(!types(legalBids(s, 3)).includes('contra')); // taker's partner
  s = apply(s, 3, { type: 'pass' });
  s = apply(s, 0, { type: 'contra' });
  assert.equal(s.mult, 2);
  assert.equal(s.passes, 0);
  assert.ok(!types(legalBids(s, 2)).includes('contra')); // seat 2: already contra'd
  s = apply(s, 1, { type: 'pass' });
  assert.ok(!types(legalBids(s, 2)).includes('recontra'));
  s = apply(s, 2, { type: 'pass' });
  assert.ok(types(legalBids(s, 3)).includes('recontra'));
  s = apply(s, 3, { type: 'recontra' });
  assert.equal(s.mult, 4);
  assert.equal(s.phase, 'bid');
  assert.deepEqual(types(legalBids(s, 0)), ['pass', 'S', 'N', 'A']);
  s = apply(s, 0, { type: 'bid', contract: 'S' });
  assert.equal(s.mult, 1);
  assert.equal(s.taker, 0);
  s = apply(s, 1, { type: 'pass' });
  s = apply(s, 2, { type: 'pass' });
  assert.equal(s.phase, 'bid');
  s = apply(s, 3, { type: 'pass' });
  assert.equal(s.phase, 'play');
  assert.equal(s.contract, 'S');
  assert.ok(s.hands.every(h => h.length === 8));
  assert.equal(s.stock.length, 0);
  assert.equal(new Set(s.hands.flat()).size, 32);
  assert.equal(s.turn, 1);
  assert.equal(s.leader, 1);
  assert.deepEqual(s.decl, s.hands.map(h => declarations(h, 'S')));
});

test('bidding: 4 passes redeal with dealer+1', () => {
  let s = seated();
  for (let i = 0; i < 4; i++) s = apply(s, s.turn, { type: 'pass' });
  assert.equal(s.phase, 'bid');
  assert.equal(s.dealer, 1);
  assert.equal(s.round, 2);
  assert.equal(s.turn, 2);
  assert.equal(s.passes, 0);
  assert.ok(s.hands.every(h => h.length === 5));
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

test('declarations: sequences', () => {
  const pts = h => declarations(h, 'S').map(d => [d.type, d.points]);
  assert.deepEqual(pts(['7H', '8H', '9H', 'KS', 'AD', 'JC', 'QD', '7C']), [['seq', 20]]);
  assert.deepEqual(pts(['TH', 'JH', 'QH', 'KH', 'AD', '9C', '7D', '7C']), [['seq', 50]]);
  assert.deepEqual(pts(['9D', 'TD', 'JD', 'QD', 'KD', 'AD', '7S', '7C']), [['seq', 100]]);
  assert.deepEqual(pts(RANKS.map(r => r + 'C')), [['seq', 120]]); // quinte + terce
  assert.deepEqual(declarations(['7H', '8H', '9H', 'TH'], 'N'), []);
});

test('declarations: carrés J/9/A, 7s none, carré cards not reused', () => {
  const pts = h => declarations(h, 'H').map(d => [d.type, d.points]);
  assert.deepEqual(pts(['JS', 'JH', 'JD', 'JC', '7S', '9D', 'KC', 'AH']), [['carre', 200]]);
  assert.deepEqual(pts(['9S', '9H', '9D', '9C', '7S', 'JD', 'KC', 'AH']), [['carre', 150]]);
  assert.deepEqual(pts(['AS', 'AH', 'AD', 'AC', '7S', 'JD', 'KC', '9H']), [['carre', 100]]);
  assert.deepEqual(pts(['7S', '7H', '7D', '7C', '9S', 'JD', 'KC', 'AH']), []);
  assert.deepEqual(pts(['JS', 'JH', 'JD', 'JC', '9H', 'TH', 'QH', 'KH']), [['carre', 200]]); // 9-K run broken by JH
});

test('belot announced on play: trump pair, any pair in AT, never NT', () => {
  const lead = (contract, hand, card) => apply(playState({ contract, turn: 0, hands: [hand, [], [], []] }), 0, { type: 'play', card }).decl[0];
  assert.deepEqual(lead('H', ['KH', 'QH', '7S'], 'KH'), [{ type: 'belot', cards: ['KH', 'QH'], points: 20 }]);
  assert.deepEqual(lead('H', ['KS', 'QS', '7H'], 'QS'), []);
  assert.deepEqual(lead('A', ['KS', 'QS', '7H'], 'QS'), [{ type: 'belot', cards: ['QS', 'KS'], points: 20 }]);
  assert.deepEqual(lead('N', ['KS', 'QS', '7H'], 'QS'), []);
  assert.deepEqual(lead('H', ['KH', '7S'], 'KH'), []);
});

// Final trick: seat 0 leads and wins. Suit/NT: AS → 11 + 10 last = 21 raw for team 0. AT: JS + QS → 23 + 10 = 33.
const finalTrick = (o, hands = [['AS'], ['7S'], ['8S'], ['9S']]) => {
  const s = playState({ turn: 0, leader: 0, hands, ...o });
  return [0, 1, 2, 3].reduce((st, seat) => apply(st, seat, { type: 'play', card: st.hands[seat][0] }), s);
};
const atHands = [['JS'], ['7S'], ['8S'], ['QS']];

test('scoring: made, rounding thresholds (suit 86→9, 85→8)', () => {
  let s = finalTrick({ points: [80, 61], tricksWon: [4, 3] });
  assert.deepEqual(s.result.raw, [101, 61]);
  assert.deepEqual(s.result.gained, [10, 6]);
  assert.equal(s.result.made, true);
  assert.equal(s.phase, 'roundEnd');
  assert.deepEqual(finalTrick({ points: [65, 76], tricksWon: [4, 3] }).result.gained, [9, 8]); // 86, 76
  assert.deepEqual(finalTrick({ points: [64, 77], tricksWon: [4, 3] }).result.gained, [8, 8]); // 85, 77
});

test('scoring: failed → defenders take all', () => {
  const s = finalTrick({ points: [40, 101], tricksWon: [3, 4] });
  assert.equal(s.result.made, false);
  assert.deepEqual(s.result.gained, [0, 16]);
});

test('scoring: hanging → reserve → paid to next winner', () => {
  let s = finalTrick({ points: [60, 81], tricksWon: [4, 3] });
  assert.equal(s.result.hanging, true);
  assert.deepEqual(s.result.gained, [0, 8]);
  assert.equal(s.reserve, 8);
  s = finalTrick({ scores: s.scores, reserve: s.reserve, points: [40, 101], tricksWon: [3, 4] }); // failed: defenders win it
  assert.deepEqual(s.result.gained, [0, 24]);
  assert.equal(s.reserve, 0);
  assert.deepEqual(s.scores, [0, 32]);
});

test('scoring: contra ×2, recontra ×4, hanging contra to reserve', () => {
  assert.deepEqual(finalTrick({ mult: 2, points: [80, 61], tricksWon: [4, 3] }).result.gained, [32, 0]);
  assert.deepEqual(finalTrick({ mult: 4, points: [80, 61], tricksWon: [4, 3] }).result.gained, [64, 0]);
  assert.deepEqual(finalTrick({ mult: 2, points: [40, 101], tricksWon: [3, 4] }).result.gained, [0, 32]);
  const h = finalTrick({ mult: 2, points: [60, 81], tricksWon: [4, 3] });
  assert.deepEqual(h.result.gained, [0, 0]);
  assert.equal(h.reserve, 32);
});

test('scoring: NT doubles card points (260), rounding 86→9, 84→8', () => {
  let s = finalTrick({ contract: 'N', taker: 1, points: [22, 87], tricksWon: [3, 4] });
  assert.deepEqual(s.result.cards, [86, 174]);
  assert.deepEqual(s.result.gained, [9, 17]);
  s = finalTrick({ contract: 'N', taker: 1, points: [21, 88], tricksWon: [3, 4] });
  assert.deepEqual(s.result.gained, [8, 18]);
});

test('scoring: AT totals 258, rounding 84→9, 83→8', () => {
  let s = finalTrick({ contract: 'A', taker: 1, points: [51, 174], tricksWon: [3, 4] }, atHands);
  assert.deepEqual(s.result.raw, [84, 174]);
  assert.deepEqual(s.result.gained, [9, 18]);
  s = finalTrick({ contract: 'A', taker: 1, points: [50, 175], tricksWon: [3, 4] }, atHands);
  assert.deepEqual(s.result.gained, [8, 18]);
});

test('scoring: declarations team comparison and belot', () => {
  const seq = (cards) => ({ type: 'seq', cards, points: cards.length === 3 ? 20 : 50 });
  const carre = (r, points) => ({ type: 'carre', cards: SUITS.map(s => r + s), points });
  const belot = { type: 'belot', cards: ['KH', 'QH'], points: 20 };
  const res = decl => finalTrick({ decl, points: [80, 61], tricksWon: [4, 3] }).result;
  // team 1 has the best sequence (quarte) → scores all its sequences; team 0's terce does not count.
  let r = res([[seq(['JD', 'QD', 'KD'])], [seq(['7C', '8C', '9C', 'TC'])], [], [seq(['7D', '8D', '9D'])]]);
  assert.deepEqual(r.decl, [0, 70]);
  // equal best sequences cancel
  r = res([[seq(['JD', 'QD', 'KD'])], [seq(['JC', 'QC', 'KC'])], [], []]);
  assert.deepEqual(r.decl, [0, 0]);
  // best carré takes all carrés; belot never compared
  r = res([[carre('9', 150), belot], [carre('J', 200)], [], [carre('A', 100)]]);
  assert.deepEqual(r.decl, [0, 300]);
  assert.deepEqual(r.belot, [20, 0]);
  assert.deepEqual(r.raw, [121, 361]);
  assert.equal(r.made, false);
});

test('scoring: capot +90, no game over on a capot deal', () => {
  const s = finalTrick({ scores: [140, 0], points: [141, 0], tricksWon: [7, 0] });
  assert.equal(s.result.capot, 0);
  assert.deepEqual(s.result.raw, [252, 0]);
  assert.deepEqual(s.result.gained, [25, 0]);
  assert.equal(s.phase, 'roundEnd');
});

test('gameOver at 151, tie keeps playing', () => {
  assert.equal(finalTrick({ scores: [145, 0], points: [80, 61], tricksWon: [4, 3] }).phase, 'gameOver');
  assert.equal(finalTrick({ scores: [141, 145], points: [80, 61], tricksWon: [4, 3] }).phase, 'roundEnd'); // 151 = 151
  assert.throws(() => apply(finalTrick({ scores: [145, 0], points: [80, 61], tricksWon: [4, 3] }), 0, { type: 'next' }));
});

test('sortHand groups suits, trump first, strongest first', () => {
  assert.deepEqual(sortHand(['7S', 'JH', '9H', 'AS', 'TC'], 'H'), ['JH', '9H', 'TC', 'AS', '7S']);
  assert.deepEqual(sortHand(['9S', 'AS', 'JS'], 'A'), ['JS', '9S', 'AS']);
});

test('fuzz: 300 bot games', () => {
  const TOTAL = { N: 260, A: 258 };
  for (let g = 0; g < 300; g++) {
    let s = seated(), scores = [0, 0], steps = 0;
    while (s.phase !== 'gameOver') {
      assert.ok(++steps < 20000, 'game does not end');
      if (s.phase === 'roundEnd') { s = apply(s, 0, { type: 'next' }); continue; }
      const seat = s.turn, a = botMove(s, seat);
      assert.ok(a, 'bot returned no action');
      assert.equal(botMove(s, (seat + 1) % 4), null);
      if (a.type === 'play') assert.ok(legalCards(s, seat).includes(a.card));
      else assert.ok(legalBids(s, seat).some(b => b.type === a.type && b.contract === a.contract));
      const prev = s;
      s = apply(s, seat, a);
      assert.equal(s.v, prev.v + 1);
      const cards = allCards(s);
      assert.equal(cards.length, 32);
      assert.equal(new Set(cards).size, 32);
      if (s.result && !prev.result) {
        assert.equal(s.result.cards[0] + s.result.cards[1], TOTAL[prev.contract] ?? 162);
        scores = scores.map((x, i) => x + s.result.gained[i]);
        assert.deepEqual(s.scores, scores);
      }
    }
    assert.ok(Math.max(...s.scores) >= 151 && s.scores[0] !== s.scores[1]);
  }
});
