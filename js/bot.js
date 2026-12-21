import { SUITS, suit, rank, cardPoints, legalCards, trickWinner } from './engine.js';

// Returns a legal action for `seat`, or null when the seat has nothing to do (not its turn, or not bidding/playing).
export function botMove(state, seat) {
  if (state.turn !== seat) return null;
  const hand = state.hands[seat];
  if (state.phase === 'bid1') {
    const up = suit(state.upCard), cards = [...hand, state.upCard]; // taker receives the up-card
    const trumps = cards.filter(c => suit(c) === up);
    const take = trumps.includes('J' + up) || (trumps.includes('9' + up) && trumps.length >= 2);
    return { type: take ? 'take' : 'pass' };
  }
  if (state.phase === 'bid2') {
    const s = SUITS.find(s => s !== suit(state.upCard) && hand.includes('J' + s) && hand.filter(c => suit(c) === s).length >= 3);
    return s ? { type: 'name', suit: s } : { type: 'pass' };
  }
  if (state.phase !== 'play') return null;
  const { trump, trick } = state;
  const legal = legalCards(state, seat);
  // Cheapest by points, then by rank as a tiebreak so 7 goes before 8 etc.
  const cheapest = cards => cards.reduce((a, b) =>
    cardPoints(b, trump) < cardPoints(a, trump) || (cardPoints(b, trump) === cardPoints(a, trump) && '789TJQKA'.indexOf(rank(b)) < '789TJQKA'.indexOf(rank(a))) ? b : a);
  const winners = legal.filter(c => trickWinner([...trick, { seat, card: c }], trump) === seat);
  return { type: 'play', card: cheapest(winners.length ? winners : legal) };
}
