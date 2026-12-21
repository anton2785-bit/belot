# Graph Report - belot  (2026-12-21)

## Corpus Check
- Corpus is ~9,153 words - fits in a single context window. You may not need a graph.

## Summary
- 158 nodes · 301 edges · 8 communities (7 shown, 1 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Online sync and Firebase
- Rules engine and bots
- App flow and rooms
- Card motion and layout
- App shell and design
- Belot rules and scoring
- CSS build tooling
- Offline service worker

## God Nodes (most connected - your core abstractions)
1. `apply()` - 16 edges
2. `French Belote rules` - 15 edges
3. `suit()` - 12 edges
4. `legalCards()` - 12 edges
5. `update()` - 12 edges
6. `Game state JSON` - 12 edges
7. `Engine API (js/engine.js)` - 12 edges
8. `botMove()` - 10 edges
9. `trickWinner()` - 10 edges
10. `cardPoints()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `Card values trump / non-trump` --references--> `cardPoints()`  [INFERRED]
  SPEC.md → js/engine.js
- `Trick resolution` --references--> `trickWinner()`  [INFERRED]
  SPEC.md → js/engine.js
- `Legal play: follow / overtrump / partner winning` --references--> `legalCards()`  [INFERRED]
  SPEC.md → js/engine.js
- `File ownership by worker (engine/sync/ui)` --references--> `botMove()`  [EXTRACTED]
  SPEC.md → js/bot.js
- `Join room form (5-char code)` --conceptually_related_to--> `newRoomCode()`  [INFERRED]
  index.html → js/store.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Round lifecycle** — spec_phase_lobby, spec_phase_bid1, spec_phase_bid2, spec_phase_play, spec_phase_roundend, spec_phase_gameover [EXTRACTED 1.00]
- **Round scoring outcomes** — spec_made, spec_dedans, spec_litige, spec_capot, spec_belote [EXTRACTED 1.00]
- **Online sync stack** — spec_sync_api, firebase_realtime_database, firebase_firebaseconfig, firebase_database_rules, spec_atomic_update [INFERRED 0.85]

## Communities (8 total, 1 thin omitted)

### Community 0 - "Online sync and Firebase"
Cohesion: 0.10
Nodes (22): FIREBASE.md — Online play setup, Firebase Authentication (unused), database.rules.json rules, firebaseConfig object (databaseURL), GitHub Pages hosting, Firebase Realtime Database, Room link sharing, Home screen (+14 more)

### Community 1 - "Rules engine and bots"
Cohesion: 0.22
Nodes (24): botMove(), apply(), cardPoints(), deal(), legalCards(), newGame(), PLAIN_PTS, rank() (+16 more)

### Community 2 - "App flow and rooms"
Cohesion: 0.14
Nodes (21): act(), actions, bots(), deep, draw(), enter(), home(), join() (+13 more)

### Community 3 - "Card motion and layout"
Cohesion: 0.13
Nodes (22): ALL, current(), els, GLYPH, idleAt, layout(), legal, measure() (+14 more)

### Community 4 - "App shell and design"
Cohesion: 0.12
Nodes (19): index.html — app shell, Inter + Playfair Display fonts, Game screen (table, plates, hand), Glass panels (.glass), Lobby screen, Player plates data-pos 0..3, PWA manifest & Apple web-app meta, Sit down form (+11 more)

### Community 5 - "Belot rules and scoring"
Cohesion: 0.13
Nodes (20): Belote (trump K+Q, +20), Capot (252 points), Card values trump / non-trump, Two-stage deal (5 then 3), Dedans (taker < defence), Dix de der (+10 last trick), Legal play: follow / overtrump / partner winning, Litige (tie → reserve) (+12 more)

### Community 6 - "CSS build tooling"
Cohesion: 0.24
Nodes (9): devDependencies, tailwindcss@^4.3.5, @tailwindcss/cli@^4.3.5, name, private, scripts, build:css, tailwindcss (+1 more)

## Knowledge Gaps
- **15 isolated node(s):** `GitHub Pages hosting`, `Firebase Authentication (unused)`, `Card id = rank+suit`, `Seats 0..3 and teams N–S / E–W`, `Phase: play` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 47 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SPEC.md — Belot build contract` connect `App shell and design` to `Online sync and Firebase`, `Rules engine and bots`, `Belot rules and scoring`?**
  _High betweenness centrality (0.173) - this node is a cross-community bridge._
- **What connects `GitHub Pages hosting`, `Firebase Authentication (unused)`, `Card id = rank+suit` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Online sync and Firebase` be split into smaller, more focused modules?**
  _Cohesion score 0.09885057471264368 - nodes in this community are weakly interconnected._
- **Why does `French Belote rules` connect `Belot rules and scoring` to `App shell and design`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **Should `App flow and rooms` be split into smaller, more focused modules?**
  _Cohesion score 0.14492753623188406 - nodes in this community are weakly interconnected._
- **Why does `index.html — app shell` connect `App shell and design` to `Online sync and Firebase`, `App flow and rooms`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **Should `Card motion and layout` be split into smaller, more focused modules?**
  _Cohesion score 0.13043478260869565 - nodes in this community are weakly interconnected._