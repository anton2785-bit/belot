# Belot

Bulgarian Belot (rules per belot.bg) for four players in two teams, as a mobile-first PWA for GitHub Pages.

- **Play:** open the site, tap *Practice with bots*, or *Create room* and share the link. Pick N–S or E–W when you sit down.
- **Online play:** works out of the box over WebRTC (PeerJS); the room creator keeps their tab open. Optional: [FIREBASE.md](FIREBASE.md) for server-held rooms.
- **Rules and architecture:** [SPEC.md](SPEC.md). Code map: `graphify-out/graph.html`.
- **Tests:** `node --test test/*.test.js`
- **CSS:** `npm i && npm run build:css` after changing `src/app.css` or class names. Bump `CACHE` in `sw.js` on every deploy.
