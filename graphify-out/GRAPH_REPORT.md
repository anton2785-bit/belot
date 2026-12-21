# Graph Report - belot  (2026-12-21)

## Corpus Check
- Corpus is ~1,778 words - fits in a single context window. You may not need a graph.

## Summary
- 48 nodes · 94 edges · 8 communities (7 shown, 1 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.85)
- Token cost: 101,914 input · 0 output

## Community Hubs (Navigation)
- Screens and table design
- Peer-to-peer tables
- Claude shared-db tables
- Belot card rules
- Move commit and round end
- Dealing and hand sorting
- Bidding turns
- Declarations and game state

## God Nodes (most connected - your core abstractions)
1. `render()` - 12 edges
2. `commit()` - 11 edges
3. `play()` - 9 edges
4. `G (global game state)` - 9 edges
5. `bid()` - 8 edges
6. `legal()` - 6 edges
7. `p2pHost()` - 6 edges
8. `onGuest()` - 6 edges
9. `P2P host-authoritative game (PeerJS)` - 6 edges
10. `newRound()` - 5 edges

## Surprising Connections (you probably didn't know these)
- `declare()` --implements--> `Bulgarian Belot rules (bidding, trumps, declarations, scoring)`  [INFERRED]
  index.html → index.html  _Bridges community 7 → community 3_
- `endRound()` --implements--> `Bulgarian Belot rules (bidding, trumps, declarations, scoring)`  [INFERRED]
  index.html → index.html  _Bridges community 4 → community 3_
- `P2P host-authoritative game (PeerJS)` --semantically_similar_to--> `Online mode via shared db (window.claude)`  [INFERRED] [semantically similar]
  index.html → index.html  _Bridges community 1 → community 2_
- `startPlay()` --calls--> `sortHand()`  [EXTRACTED]
  index.html → index.html  _Bridges community 5 → community 7_
- `Trick rules self-check` --calls--> `sortHand()`  [EXTRACTED]
  index.html → index.html  _Bridges community 5 → community 3_

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Turn action flow (bid/play → next → commit → render/broadcast)** — index_bid, index_play, index_next, index_commit, index_render, index_broadcast [EXTRACTED 1.00]
- **P2P table networking** — index_p2phost, index_p2pjoin, index_onguest, index_broadcast, index_view, index_loadpeer [INFERRED 0.95]
- **Trick resolution rules** — index_power, index_winner, index_legal, index_strength [INFERRED 0.95]

## Communities (8 total, 1 thin omitted)

### Community 0 - "Screens and table design"
Cohesion: 0.20
Nodes (10): cardHtml(), FELTS table colours, feltSel(), Kafene card-table design (felt, brass, cream cards), loadPeer(), Pass-and-play local mode, render(), sweep() (+2 more)

### Community 1 - "Peer-to-peer tables"
Cohesion: 0.39
Nodes (8): broadcast(), netErr(), onGuest(), p2pHost(), p2pJoin(), readMenu(), setNames(), view()

### Community 2 - "Claude shared-db tables"
Cohesion: 0.36
Nodes (7): alertMsg(), goOnline(), leave(), resetTable(), seatRef(), sit(), tableRef()

### Community 3 - "Belot card rules"
Cohesion: 0.60
Nodes (6): bidOK(), Bulgarian Belot rules (bidding, trumps, declarations, scoring), legal(), power(), Trick rules self-check, winner()

### Community 4 - "Move commit and round end"
Cohesion: 0.83
Nodes (4): commit(), endRound(), next(), play()

### Community 6 - "Bidding turns"
Cohesion: 0.67
Nodes (3): bid(), myTurn(), remote()

### Community 7 - "Declarations and game state"
Cohesion: 1.00
Nodes (3): declare(), G (global game state), startPlay()

## Knowledge Gaps
- **3 isolated node(s):** `Pass-and-play local mode`, `Trick sweep animation to winner`, `Kafene card-table design (felt, brass, cream cards)`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 6 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `render()` connect `Screens and table design` to `Peer-to-peer tables`, `Claude shared-db tables`, `Belot card rules`, `Move commit and round end`, `Bidding turns`, `Declarations and game state`?**
  _High betweenness centrality (0.475) - this node is a cross-community bridge._
- **What connects `Pass-and-play local mode`, `Trick sweep animation to winner`, `Kafene card-table design (felt, brass, cream cards)` to the rest of the system?**
  _3 weakly-connected nodes found - possible missing edges._
- **Why does `commit()` connect `Move commit and round end` to `Screens and table design`, `Peer-to-peer tables`, `Claude shared-db tables`, `Dealing and hand sorting`, `Declarations and game state`?**
  _High betweenness centrality (0.287) - this node is a cross-community bridge._
- **Why does `G (global game state)` connect `Declarations and game state` to `Screens and table design`, `Peer-to-peer tables`, `Move commit and round end`, `Dealing and hand sorting`, `Bidding turns`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._