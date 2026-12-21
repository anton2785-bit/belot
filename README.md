# Belot

French Belote for four players in two teams, as a mobile-first PWA for GitHub Pages.

- **Play:** open the site, tap *Practice with bots*, or *Create room* and share the link. Pick N–S or E–W when you sit down.
- **Online play:** follow [FIREBASE.md](FIREBASE.md) and paste your config into `js/firebase-config.js`. Without it, rooms only work between tabs of one browser.
- **Rules and architecture:** [SPEC.md](SPEC.md). Code map: `graphify-out/graph.html`.
- **Tests:** `node --test test/*.test.js`
- **CSS:** `npm i && npm run build:css` after changing `src/app.css` or class names. Bump `CACHE` in `sw.js` on every deploy.
