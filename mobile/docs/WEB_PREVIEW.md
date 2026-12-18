# Browser preview of the app

The site serves a web export of this app at https://rannashikhun.github.io/Cooking/app-preview/ (folder public/app-preview on main).

To refresh it after app changes:

1. In app.json set expo.experiments.baseUrl to "/Cooking/app-preview" (only for this export; undo after).
2. `EXPO_OFFLINE=1 npx expo export --platform web --output-dir /tmp/web`
3. Rename /tmp/web/assets/node_modules to assets/nm and replace "assets/node_modules/" with "assets/nm/" in the files (the repo .gitignore skips node_modules/ and build/).
4. Copy it to public/app-preview on main, plus index.html into each tab folder (recipes, profile, ...) so a reload works, and `git add -f public/app-preview`.

Google sign-in does not work in the browser preview; email sign-in does.
