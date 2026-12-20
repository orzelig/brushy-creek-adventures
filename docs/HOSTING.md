# Hosting

This is for whoever runs the public copy of the game, or wants to run their own. You don't need any of it to contribute: `npm start` is enough.

The public game is two pieces:

- **The game page** is published from `client/` to GitHub Pages on every push to `main`.
- **The online world** is the small server in `server/`, running on Render's free plan. The page connects to it only when it is opened from a `github.io` address (see `client/config.js`).

Render redeploys the server by itself on every push to `main`, because the Render GitHub App is installed on this repository and the service's Auto-Deploy setting is "On Commit". Each deploy restarts the server, so players who are online drop out for a few seconds and reconnect. Without that app Render never hears about a push, and a maintainer has to click "Manual Deploy" on the service in the Render dashboard.

## The game page on GitHub Pages

The `client/` folder is a complete static site (three.js is bundled in `client/vendor`; run `npm run vendor` after upgrading three).
`.github/workflows/pages.yml` publishes it on every push to `main`. It also stamps each build's name into the file addresses and writes the list of files into `client/sw.js`, which is what lets the published game be installed and played offline. A copy served straight from `client/` (`npm start`) skips that step and always loads from the network. Render does not serve the game page: opening the server's own address sends people to the GitHub Pages game (the `GAME_URL` setting in `render.yaml`), so nobody lands on an old copy. In the repository, set Settings → Pages → Source to "GitHub Actions".

Pages can only serve files, so **Play alone** works there by itself. **Play online** needs the small server from `server/` running somewhere else:

1. Run the server on any host that supports Node and WebSockets (the Dockerfile works as is).
2. Put its address in `client/config.js`.
3. Optionally set the server's `ALLOWED_ORIGINS` environment variable to the Pages address (for example `https://yourname.github.io`) so only your page can connect.

A free server that sleeps when idle is fine: the first player to go online waits while it wakes up.

## The online server on Render (free plan)

`render.yaml` describes the service, so Render needs no manual settings.

1. Push this project to a GitHub repository.
2. At render.com, sign in with GitHub, choose New → Blueprint, and pick the repository. When asked for `ALLOWED_ORIGINS`, leave it empty for now.
3. When the service is live, copy its address (it looks like `https://brushy-creek-adventures.onrender.com`) into `client/config.js` and push. GitHub Pages republishes by itself.
4. In the Render dashboard, set `ALLOWED_ORIGINS` to your Pages origin, for example `https://yourname.github.io` (no path after it).
5. For automatic deploys, install the Render GitHub App on the repository (github.com/apps/render, "Only select repositories"). Until then, use "Manual Deploy" after a change to `server/`.

The free plan puts the server to sleep after about 15 minutes with nobody online, and the shared world's state resets when it does.

## Alternative: one server on Google Cloud Run

Game rooms live in the server's memory, so run exactly one instance.

```bash
gcloud run deploy brushy-creek-adventures --source . --region us-central1 --allow-unauthenticated --min-instances 1 --max-instances 1 --timeout 3600 --session-affinity --cpu 1 --memory 512Mi --no-cpu-throttling
```

- `--max-instances 1` keeps every player on the same server, so there really is one world.
- `--timeout 3600` lets a connection stay open for up to an hour; the game reconnects by itself after that.
- `--allow-unauthenticated` makes the address public: anyone who has it can join the online world.

To try the container locally first:

```bash
docker build -t brushy-creek-adventures .
```

```bash
docker run --rm -p 8080:8080 brushy-creek-adventures
```
