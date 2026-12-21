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
- Seats `0..3` in play order (clockwise). `next = (s+1)%4`. Teams: seats 0,2 = team 0 ("N–S"), seats 1,3 = team 1 ("E–W"). Partner = `(s+2)%4`.
- Screen: the viewer's seat at bottom, `me+1` left, `me+2` top, `me+3` right. "Dealer's left" = `dealer+1`.

## State (plain JSON — it is stored as a JSON string in Firebase)

```js
{
  v: 0,                    // increments on every applied action
  phase: 'lobby'|'bid1'|'bid2'|'play'|'roundEnd'|'gameOver',
  host: 'uid',             // creator; runs the bots
  seats: [{name, uid, bot:false}|null, x4],
  target: 1000,
  scores: [0,0],           // game totals
  reserve: 0,              // "litige" points carried to next round winner
  round: 0,                // increments on each new deal (drives shuffle animation)
  dealer: 0,
  turn: 0,                 // seat to act
  hands: [[ids],[ids],[ids],[ids]],
  stock: [ids],            // undealt cards; top = last element
  upCard: 'JH'|null,       // turned card during bidding
  passes: 0,
  trump: 'H'|null,
  taker: seat|null,
  belote: seat|null,       // holder of trump K+Q after the full deal
  trick: [{seat, card}],   // current trick, in play order
  leader: seat,
  piles: [[ids],[ids],[ids],[ids]],   // cards won, per winning seat
  tricksWon: [0,0],        // per team, this round
  points: [0,0],           // card points per team, this round (incl. dix de der)
  last: null | { trick:[{seat,card}], winner },   // last completed trick
  result: null | { points:[a,b], belote:team|null, capot:team|null, made:bool, litige:bool, gained:[a,b] }
}
```

## Engine API (`js/engine.js`)

```js
export const SUITS, RANKS
export function suit(card), rank(card)
export function cardPoints(card, trump)
export function newGame({host, seats}) -> state (phase 'lobby')
export function legalCards(state, seat) -> [ids]     // [] when not seat's turn to play
export function trickWinner(trick, trump) -> seat
export function apply(state, seat, action) -> NEW state (never mutates input), throws Error on illegal action
// actions:
//  {type:'join', name, uid}      lobby: take first free seat (no-op if uid already seated)
//  {type:'start'}                host only; empty seats become bots; deals round 1
//  {type:'take'}                 bid1: trump = suit(upCard)
//  {type:'name', suit}           bid2: any suit except suit(upCard)
//  {type:'pass'}                 bid1/bid2
//  {type:'play', card}           play: must be in legalCards
//  {type:'next'}                 roundEnd: deal the next round (dealer+1); anyone may send
export function sortHand(cards, trump) -> ids   // display order: suits grouped, alternating colours, by trick strength
```

## Rules (French Belote — do not invent anything else)

- Deal: shuffle 32; deal 5 to each starting at dealer+1; turn up the next card (`upCard`).
- bid1: from dealer+1, each player may `take` (trump = upCard suit) or `pass`.
- bid2 (after 4 passes): from dealer+1, each may `name` another suit or `pass`. 4 more passes → reshuffle, dealer+1 deals again (`round`++).
- After a take: taker gets upCard + 2, others 3 (from stock) → 8 each. `belote` = seat holding trump K and Q. Play starts: leader = turn = dealer+1.
- Values trump: J20 9 14 A11 T10 K4 Q3 8 0 7 0. Non-trump: A11 T10 K4 Q3 J2 9 0 8 0 7 0. Order trump J 9 A T K Q 8 7; plain A T K Q J 9 8 7.
- Legal play: must follow suit. If trump led, must beat the highest trump on the trick if able. If void in led suit: if partner is currently winning the trick → any card; else must trump if holding trump (must overtrump a trump already on the trick if able, else any trump); else any card.
- Trick: highest trump wins, else highest of led suit. Winner leads next. Cards go to `piles[winner]`.
- Last trick: +10 (dix de der). Total card points = 162.
- Round end: taker team total = card points + 20 if belote holder is on that team. Same for defence.
  - Capot (one team took all 8 tricks): that team gets 252 (+20 belote if theirs); other gets only its belote.
  - Taker total > defence total: each team scores its own total.
  - Taker total < defence total ("dedans"): defence 162 + its belote; taker team only its belote.
  - Equal ("litige"): defence scores its total; taker team's total goes to `reserve`, added to the winning team of the next round.
- After scoring: if a team ≥ target → `gameOver` (higher wins; if both equal keep playing). Else `roundEnd`.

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
