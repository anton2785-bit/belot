import { suit, rank, cardPoints, legalCards, legalBids, trickWinner } from './engine.js';

// Cheap hand evaluation per contract: is this hand worth bidding it?
const worth = (hand, c) => {
  const has = r => hand.filter(x => rank(x) === r).length;
  if (c === 'A') return has('J') >= 2;
  if (c === 'N') return has('A') >= 3;
  const of = hand.filter(x => suit(x) === c);
  return of.includes('J' + c) && (of.includes('9' + c) || of.length >= 4);
};

// Returns a legal action for `seat`, or null when the seat has nothing to do (not its turn, or not bidding/playing).
export function botMove(state, seat) {
  if (state.turn !== seat) return null;
  const hand = state.hands[seat];
  if (state.phase === 'bid') {
    const bids = legalBids(state, seat).filter(b => b.type === 'bid' && worth(hand, b.contract));
    return bids.at(-1) ?? { type: 'pass' }; // legalBids lists bids lowest → highest; never contra/recontra
  }
  if (state.phase !== 'play') return null;
  const { contract, trick } = state;
  const legal = legalCards(state, seat);
  // Cheapest by points, then by rank as a tiebreak so 7 goes before 8 etc.
  const cheapest = cards => cards.reduce((a, b) =>
    cardPoints(b, contract) < cardPoints(a, contract) || (cardPoints(b, contract) === cardPoints(a, contract) && '789TJQKA'.indexOf(rank(b)) < '789TJQKA'.indexOf(rank(a))) ? b : a);
  const winners = legal.filter(c => trickWinner([...trick, { seat, card: c }], contract) === seat);
  return { type: 'play', card: cheapest(winners.length ? winners : legal) };
}
