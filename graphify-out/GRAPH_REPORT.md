# Graph Report - belot  (2026-12-21)

## Corpus Check
- 18 files · ~14,099 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 1, .LICENSE 1, .webmanifest 1)

## Summary
- 391 nodes · 801 edges · 21 communities (14 shown, 7 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d05b07fb`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- store.js
- engine.js
- main.js
- motion.js
- French Belote rules
- eZ
- package.json
- sw.js
- peerjs.min.js
- eK
- a
- e$
- s
- eN
- d
- e
- t
- toString
- eG
- N
- m

## God Nodes (most connected - your core abstractions)
1. `eZ` - 28 edges
2. `s` - 20 edges
3. `apply()` - 19 edges
4. `a` - 19 edges
5. `French Belote rules` - 15 edges
6. `e$` - 14 edges
7. `eW` - 13 edges
8. `legalCards()` - 12 edges
9. `update()` - 12 edges
10. `Engine API (js/engine.js)` - 12 edges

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

## Communities (21 total, 7 thin omitted)

### Community 0 - "store.js"
Cohesion: 0.10
Nodes (28): FIREBASE.md — Online play setup, Firebase Authentication (unused), database.rules.json rules, firebaseConfig object (databaseURL), GitHub Pages hosting, Firebase Realtime Database, Room link sharing, Home screen (+20 more)

### Community 1 - "engine.js"
Cohesion: 0.11
Nodes (37): botMove(), worth(), apply(), cardPoints(), CARRE_PTS, carreKey(), CONTRACTS, deal() (+29 more)

### Community 2 - "main.js"
Cohesion: 0.13
Nodes (27): act(), actions, deep, draw(), enter(), home(), join(), savedName() (+19 more)

### Community 3 - "motion.js"
Cohesion: 0.14
Nodes (21): ALL, current(), els, GLYPH, idleAt, layout(), legal, measure() (+13 more)

### Community 4 - "French Belote rules"
Cohesion: 0.06
Nodes (39): index.html — app shell, Inter + Playfair Display fonts, Game screen (table, plates, hand), Glass panels (.glass), Lobby screen, Player plates data-pos 0..3, PWA manifest & Apple web-app meta, Sit down form (+31 more)

### Community 5 - "eZ"
Cohesion: 0.11
Nodes (3): eH, eV, eZ

### Community 6 - "package.json"
Cohesion: 0.24
Nodes (9): devDependencies, tailwindcss@^4.3.5, @tailwindcss/cli@^4.3.5, name, private, scripts, build:css, tailwindcss (+1 more)

### Community 8 - "peerjs.min.js"
Cohesion: 0.08
Nodes (4): error(), log(), _print(), warn()

### Community 9 - "eK"
Cohesion: 0.14
Nodes (5): ek(), eK, eq, eX, eY

### Community 14 - "d"
Cohesion: 0.25
Nodes (7): B(), d(), eg(), eJ, J(), n, X()

### Community 15 - "e"
Cohesion: 0.29
Nodes (6): e(), ea(), ec(), g(), u(), y()

### Community 16 - "t"
Cohesion: 0.43
Nodes (7): blobToArrayBuffer(), e_(), f(), i(), L(), o(), t()

### Community 17 - "toString"
Cohesion: 0.53
Nodes (6): getBrowser(), getVersion(), isBrowserSupported(), isUnifiedPlanSupported(), isWebRTCSupported(), toString()

### Community 20 - "m"
Cohesion: 0.67
Nodes (3): el(), m(), q()

## Knowledge Gaps
- **15 isolated node(s):** `Firebase Authentication (unused)`, `GitHub Pages hosting`, `PWA manifest & Apple web-app meta`, `Toast status`, `Card id = rank+suit` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 105 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `eZ` connect `eZ` to `peerjs.min.js`, `d`, `e`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **What connects `Firebase Authentication (unused)`, `GitHub Pages hosting`, `PWA manifest & Apple web-app meta` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `store.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09747899159663866 - nodes in this community are weakly interconnected._
- **Why does `s` connect `s` to `peerjs.min.js`, `t`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `engine.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11193339500462535 - nodes in this community are weakly interconnected._
- **Why does `SPEC.md — Belot build contract` connect `French Belote rules` to `store.js`, `engine.js`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `main.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12643678160919541 - nodes in this community are weakly interconnected._