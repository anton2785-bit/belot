# Belot — build contract (shared by all workers)

Static site for GitHub Pages. No bundler. ES modules loaded directly by the browser.
Ponytail rules: smallest complete code, no speculative options, no extra deps.

## Files (each owned by one worker)

| File | Owner | Purpose |
|---|---|---|
| `js/engine.js` | engine | Pure game rules. No DOM, no network. |
| `test/engine.test.js` | engine | `node --test test/*.test.js` |
| `js/bot.js` | engine | `botMove(state, seat)` → action |
| `js/store.js` | sync | Room stores: Firebase RTDB + local (localStorage/memory) |
| `js/firebase-config.js` | sync | `export default null` until the user pastes a config |
| `database.rules.json` | sync | RTDB rules |
| `index.html`, `src/app.css` → `css/app.css`, `js/main.js`, `js/ui.js`, `js/motion.js` | ui | Screens, table, animations |
| `manifest.webmanifest`, `sw.js`, `icons/*` | ui | PWA |

## Cards & seats

- Card id = rank + suit, e.g. `"JH"`, `"TS"` (T = ten). Ranks `7 8 9 T J Q K A`, suits `S H D C`.
- Seats `0..3` in play order (counter-clockwise, see Rules). `next = (s+1)%4`. Teams: seats 0,2 = team 0 ("N–S"), seats 1,3 = team 1 ("E–W"). Partner = `(s+2)%4`.

## State (plain JSON — stored as a JSON string by the sync layer)

```js
{
  v: 0, phase: 'lobby'|'bid'|'play'|'roundEnd'|'gameOver',
  host: 'uid', seats: [{name, uid, bot}|null, x4],
  target: 151, scores: [0,0],
  reserve: 0,              // "висяща" game points carried to the next deal's winner
  round: 0, dealer: 0, turn: 0,
  hands: [[ids]x4], stock: [ids],
  contract: null|'C'|'D'|'H'|'S'|'N'|'A',   // clubs<diamonds<hearts<spades<no trumps<all trumps
  taker: seat|null,        // last bidder
  mult: 1|2|4,             // contra / re-contra
  passes: 0,               // consecutive passes in bidding
  decl: [[{type:'seq'|'carre'|'belot', cards:[ids], points}]x4],  // fixed when play starts; belot added when played
  trick: [{seat, card}], leader: seat,
  piles: [[ids]x4], tricksWon: [0,0], points: [0,0],    // raw card points per team incl. last-10
  last: null | { trick, winner },
  result: null | { raw:[a,b], cards:[a,b], decl:[a,b], belot:[a,b], capot:team|null, made:bool, hanging:bool, gained:[a,b] }
}
```

## Engine API (`js/engine.js`)

```js
export const SUITS, RANKS, CONTRACTS = ['C','D','H','S','N','A']
export function suit(card), rank(card)
export function isTrump(card, contract)          // contract==='A' || suit(card)===contract
export function cardPoints(card, contract)       // trump or plain value (no doubling here)
export function newGame({host}) -> state (phase 'lobby')
export function legalCards(state, seat) -> [ids]
export function legalBids(state, seat) -> [actions]   // every bid/pass/contra/recontra action allowed now ([] if not seat's turn)
export function trickWinner(trick, contract) -> seat
export function apply(state, seat, action) -> NEW state, throws on illegal
// actions: {type:'join', name, uid, team?} | {type:'start'} | {type:'bid', contract} | {type:'pass'}
//          {type:'contra'} | {type:'recontra'} | {type:'play', card} | {type:'next'}
export function sortHand(cards, contract) -> ids
export function declarations(hand, contract) -> [{type, cards, points}]   // seq + carre found in an 8-card hand
```

## Rules — Bulgarian Belot (source: belot.bg/belot/rules). Do not invent anything else.

- Seats `0..3` in play order: `next = (s+1)%4`. Play is counter-clockwise, so on screen `me+1` sits on the RIGHT, `me+2` top, `me+3` LEFT. Dealer's right = `dealer+1`: bids first and leads the first trick.
- Deal: shuffle; deal 3 to each then 2 to each starting at dealer+1 (5 each). Bidding. Then 3 more each (8 each). If all four pass with no bid: next dealer (dealer+1) deals again (`round`++).
- Bidding (phase 'bid', from dealer+1): `bid` a contract strictly higher than the current one (resets mult to 1), `pass`, `contra` (only a player of the team opposing `taker`, only when mult===1), `recontra` (only the taker's team, only when mult===2). Bidding ends after 3 consecutive passes following any bid/contra/recontra.
- Ranking: trump (or every suit in All Trumps) J 9 A T K Q 8 7, values J20 9:14 A11 T10 K4 Q3 8:0 7:0. Plain (or every suit in No Trumps) A T K Q J 9 8 7, values A11 T10 K4 Q3 J2 others 0.
- Legal play:
  - Always follow the led suit if able.
  - Suit contract: if trump led, must beat the highest trump on the trick if able. If void in led suit: partner winning the trick → any card; else must trump if holding trump; if a trump is already on the trick must overtrump if able, else ANY card (no undertrump obligation).
  - No Trumps: only follow suit.
  - All Trumps: follow suit and must beat the highest card of the led suit on the trick if able; void → any card.
- Trick winner: suit contract highest trump else highest of led suit; NT/AT highest of led suit.
- Last trick +10. Capot (one team takes all 8 tricks): +90 premium to that team.
- Declarations (not in No Trumps), computed automatically for every hand when play starts and stored in `decl`:
  - Sequences in one suit, rank order 7 8 9 T J Q K A: 3 = terce 20, 4 = quarte 50, 5+ = quinte 100 (a run of 8 = quinte + terce).
  - Carré (four of a rank): J 200, 9 150, A/K/Q/T 100; 7s and 8s nothing. A card used in a carré is not reused in a sequence (shortcut: site lets the player choose).
  - Team comparison: only the team holding the single best sequence (longest; then highest top card) scores ALL its sequences; if the best sequences of both teams are equal, no sequence scores. Same for carrés: the team with the best carré (J > 9 > A > T > K > Q) scores all its carrés.
  - Belot: K+Q of trump (in All Trumps: K+Q of any suit, 20 each pair), held by one player; added to `decl` and scored when the first of the pair is played. Never compared, never in No Trumps.
- Round score (raw points): team total = card points + scoring declarations + belots + capot 90. In No Trumps card points (incl. last 10) are doubled (total 260), premiums not. Totals: suit 162, NT 260, AT 258 (+ premiums).
  - Made: taker's team total > other team's total → each team gets round(own total).
  - Failed ("вкарана"): taker's team total < other → the other team gets round(both totals).
  - Hanging ("висяща", equal): other team gets round(own); round(taker team total) is added to `reserve`, which the winner (made: taker team / failed: defenders) of the next non-hanging deal receives.
  - Contra/recontra (mult 2/4): the winning team gets round(both totals) × mult; hanging with contra puts round(both)×mult into reserve.
  - round(x) for game points = floor((x + 10 - t) / 10) with t = 6 for suit contracts, 5 for No Trumps, 4 for All Trumps (shortcut: site's tie-rounding subtleties not modelled).
- Game: first team to ≥151 wins; if both, higher; if equal keep playing. A game never ends on a capot deal ("с капо не се излиза"): play another deal.

## Sync API (`js/store.js`)

```js
export async function openRoom(code) -> { subscribe(cb) -> unsubscribe, update(fn) -> Promise<boolean> }
// cb(state|null) on every change (and once immediately). update(fn): fn(current|null) returns new state or undefined to abort;
// atomic (Firebase transaction). Uses Firebase if firebase-config.js exports a config, else local store
// (localStorage + 'storage' event so several tabs on one machine can play; memory fallback if storage is blocked).
export function myUid() -> random id: per browser (localStorage) online, per tab (sessionStorage) local
export function newRoomCode() -> 5 chars, no ambiguous letters
export const online: boolean
```

## Design

"Modern Classic" + Apple restraint: felt `#1a472a`, cards `#fdfaf0`, gold `#d4af37` only for active turn/highlights. Playfair Display for headings, Inter for stats. Frosted translucent panels (backdrop-filter), hairline borders, continuous rounded corners, no gradients-as-decoration, no neon, no bubbly buttons, flat vector cards. 100dvh, no scrollbars, all interactive elements in bottom 30%. Spring easing `cubic-bezier(0.34, 1.56, 0.64, 1)`.
