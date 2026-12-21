# Online play with Firebase (free tier)

Without this the game runs in local mode (several tabs on one device). To play over a shared link:

1. Go to https://console.firebase.google.com → **Add project** (Analytics not needed).
2. **Build → Realtime Database → Create database**. Pick a location, start in **locked mode**.
3. Open the **Rules** tab, replace everything with the contents of `database.rules.json`, click **Publish**.
4. **Project settings (gear) → General → Your apps → Web (`</>`)**. Register an app (no Hosting).
5. Copy the `firebaseConfig` object it shows. Make sure it contains `databaseURL`
   (if not, copy the URL shown at the top of the Realtime Database page).
6. In `js/firebase-config.js` replace `export default null;` with:

   ```js
   export default {
     apiKey: "…",
     authDomain: "…",
     databaseURL: "https://<project>-default-rtdb.<region>.firebasedatabase.app",
     projectId: "…",
     appId: "…",
   };
   ```

7. Commit and push. GitHub Pages serves the new config; players join with the room link.
8. Only if you later add Firebase Authentication: **Authentication → Settings → Authorized domains**,
   add `<user>.github.io`. The current setup does not use Auth, so this step is not needed.

The web config is not a secret; access is controlled by the rules. Note: anyone who knows a
room code can read that room, including every hand. Fine for friends, not for stakes.
