# Contributing to Brushy Creek Adventures

Thank you for helping. This game belongs to the families who play it, and changes come in as pull requests (PRs): you propose a change, someone looks it over, and when it is merged it goes live for every kid.

This guide assumes you may never have sent a pull request before.

## The rules of the world

Every change has to keep these true. A PR that breaks one of them won't be merged.

1. **Gentle.** No violence, weapons, scares, or ways to hurt or bully another player. Nothing to lose or fail.
2. **Private.** No accounts, ads, analytics or tracking. The game makes no requests to other websites, and collects nothing about players.
3. **No free-text between players.** Players talk only through the fixed phrases and emotes. Player names are the single typed thing; don't add more.
4. **Free.** No purchases, no currencies that cost real money.
5. **Runs on a school-age kid's tablet.** Test on a tablet or phone if you can, and keep it smooth.
6. **Yours to give.** Only add code, art and sounds you made or that are clearly licensed for reuse; say where they came from in the PR.

## Your first pull request

### 1. Get your own copy

On the [repository page](https://github.com/orzelig/brushy-creek-adventures), click **Fork**. That makes a copy under your GitHub account. Then download your copy (replace `YOUR-NAME`):

```bash
git clone https://github.com/YOUR-NAME/brushy-creek-adventures.git
```

```bash
cd brushy-creek-adventures
```

### 2. Run the game

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
```

```bash
npm start
```

Open `http://localhost:8080`. There is no build step: change a file in `client/`, reload the page, and you see it. (The offline copy is only made on the published site, so it never hides your change.) (If you change `server/server.js`, stop the server with Ctrl+C and start it again.)

### 3. Make your change on a branch

```bash
git checkout -b add-armadillo-hat
```

Keep a PR to one idea. Small PRs get reviewed quickly.

### 4. Try it

- Play with your change, alone and online. Open two browser tabs and choose **Play online with everyone** in both to see what another player sees.
- Open the browser's developer console and check there are no red errors.
- If you have a tablet on the same Wi-Fi, open the Wi-Fi address that `npm start` prints and try it there.

### 5. Send it

```bash
git add -A
```

```bash
git commit -m "Add an armadillo hat"
```

```bash
git push -u origin add-armadillo-hat
```

GitHub prints a link to open the pull request, or go to your fork on github.com and click **Compare & pull request**. Fill in the short form: what changed, how you tested it, and a screenshot if it's something you can see.

### 6. Review and going live

A maintainer reads the change and plays it. You may get questions or requests; push more commits to the same branch to answer them. When the PR is merged:

- Changes in `client/` are live at the play link within a couple of minutes.
- Changes in `server/` go live a few minutes after they are merged: the online server redeploys by itself (see [docs/HOSTING.md](docs/HOSTING.md)).

## Where things are

| You want to… | Look in |
|---|---|
| Add a phrase or emote, a backpack item, a fish, a bug, a bird, a treat, something to dig up | `client/js/game.js` (the lists at the top) |
| Add a word for the ready-made names ("Sunny Otter"), or a word the name filter should block | `client/js/names.js` |
| Add a hat, hair or shirt colour, a vehicle, an animal | `client/js/models.js` |
| Add a small thing to do (one line each) | `client/js/things.js` |
| Add a mini game or button to the Cybercab screen | `client/js/cab.js` |
| Change how the cab finds its way along the streets | `client/js/roads.js` |
| Give your own street its real-life colours | `client/js/streets.js` (the `STREETS` list) |
| `client/js/school.js` | Great Oaks Elementary: the building, grounds and props, measured from one corner. Copy it to do another school. |
| `client/js/dive.js` | What you see under the water when you dive: the bottom, weeds, rocks and fish. |
| `client/js/units.js` | Miles or kilometres: turns a distance in metres into words for the player ("400 ft", "1.2 km", "14 feet"). Show every distance through it, never with a bare "m". |
| `client/js/indoor.js` | The rooms inside buildings (grocery store, fire station, school, community center, restaurant) and how you walk in and out |
| `client/js/acts.js` | The small tools for an activity in a room: soft timing, paths, and an arm that puts its hand on a point |
| `client/js/cafe.js`, `fire.js`, `shop.js`, `classroom.js`, `center.js` | The things and activities of each room: restaurant, fire station, grocery store, school, community center. Start with `cafe.js` |
| `client/js/sports.js` | The real games (soccer, basketball, disc golf, net rallies, ping-pong, four square, tetherball, hopscotch, baseball, the dash and long jump) and how two players share them |
| `client/js/outfit.js` | The explorer picker on the first screen: the parts, colours, **Mix outfit** and the turning preview. |
| `client/js/driving.js` | How cars, buses, fire trucks and golf carts steer, brake and reverse, and the trick names on the round button. |
| `client/js/smallrides.js`, `client/js/motors.js` | How bikes, scooters, skateboards, carts and kayaks look and do their tricks; the moving parts of the cars, bus and fire truck. |
| `client/js/sprint.js` | The 2× run when you hold forward. |
| `client/js/kayakwake.js`, `client/js/glider.js` | The kayak's wake and the paper plane's flight and wingtip trails. |
| `client/js/shore.js` | The fishing line, the catch and the ducks coming for duck food. |
| `client/js/kite.js`, `client/js/breath.js`, `client/js/stringtoys.js` | The kite, the bubbles and harmonica, and the jump rope and yo-yo. |
| `client/js/garden.js`, `client/js/chalk.js` | Digging, the bug net and the watering can; chalk drawings. |
| `client/js/optics.js`, `client/js/fieldcard.js`, `client/js/finds.js` | The binoculars, magnifier and camera, the picture cards they show, and the small drawing for each find. |
| `client/js/builder.js`, `client/js/builderart.js` | The Creek Builder puzzle and its block drawings. |
| `client/js/patches.js` | The trail patches made from treasure pins. |
| `client/js/sums.js` | The duckling counting puzzles at the classroom whiteboard. |
| `client/js/treasures.js` | The six keepsakes in the backpack's Treasures pocket and the clue for each. |
| `client/js/birds.js`, `client/js/birdart.js` | The Bird Detective quiz: the questions, hints and facts, and the bird drawings. |
| `client/js/trails.js` | The treasure hunts as data (where each chest is, its clues, hints and treasure) and the rules for solving a clue. Add a hunt by adding an entry to `TRAILS`. |
| `client/js/trail.js` | The treasure hunts in the world: the chests, flags, raft and gold chest, the clue card with its hints, answers and music lock, and the clue pill at the top. |
| `client/js/evening.js` | The optional sunset: the light, the glow on the lake and the fireflies. |
| `client/js/fireworks.js` | The New Year's fireworks over the lake on December 31 and January 1. Add `?fireworks` to the address to see them on any day. |
| `client/js/progress.js` | Loading and saving the scrapbook, diving gear and the treasure hunt being followed in the browser. |
| `client/sw.js`, `client/offline.js` | Playing with no internet: `sw.js` keeps a copy of the game on the device, `offline.js` starts it and says when a new version is waiting. |
| `tools/offline-files.js` | Lists every file in `client/` for that copy when the game is published. A new file is picked up by itself. |
| `client/manifest.webmanifest`, `client/icons/` | The name, colours and pictures used when the game is added to a home screen. The pictures are drawn from `client/icon.svg`. |
| `client/js/update.js` | The “A new version is ready!” bubble with its Refresh button: how an open page notices a newer game, and the one place the page reloads. |
| `client/js/destinations.js` | The places the map and the Cybercab can go, and the short names shared between online players. |
| Change how streets, houses, trees or park equipment look | `client/js/world.js` |
| Change how stores, schools and other real places look, or what you can do at their doors | `client/js/places.js` (looks), `client/js/game.js` (what the button does) |
| Change the lobby, buttons, menus or map screen | `client/index.html`, `client/style.css`, `client/js/main.js` |
| Change what is shared between online players | `server/server.js` and `client/js/net.js` |
| Fix something wrong on the map (a missing trail, park or bench) | Fix it on [OpenStreetMap](https://www.openstreetmap.org), then rebuild the map with `tools/` |

Two things to keep in mind when changing the world:

- **Everyone must see the same world.** Anything placed by chance uses the seeded random helper (`rng` in `client/js/util.js`), never `Math.random()`, so it lands in the same spot for every player.
- **The map is real.** Don't hand-edit `client/data/map.json`; it is generated from OpenStreetMap.
- **Treasure hunt clues must be true.** A clue may only describe what is really drawn in the game at that spot, every place must be somewhere you can stand (the browser console warns if one is inside a building or in water), and clues never send a child onto a road. Keep the words short: `test/trails.test.js` checks the length of every word and sentence. A clue that needs a mini game uses `did` with an event name the game reports through `G.did(name)` (goal, hit, catch and hopscotch so far, in `sports.js`); every hunt is played from start to finish in the tests.

## Ideas that need someone

- More to do at the real places: the Community Center pool, the Sports Park fields, the disc golf course.
- Seasons and weather: bluebonnets in spring, a rain shower, autumn leaves.
- More animals: deer, armadillos, turtles on the logs.
- Sounds and music (that you made or that are free to reuse).
- A neighborhood near you that looks wrong or empty.

Not a coder? Open an [issue](https://github.com/orzelig/brushy-creek-adventures/issues) with an idea or a bug, ideally with a screenshot and the name shown at the top of the screen where it happened. Kids' ideas are especially welcome.

## License

The project is under the [MIT License](LICENSE). By sending a pull request you agree that your contribution is released under the same license, and like everything else here it is offered "as is" with no warranty.

## Being a good neighbor

This is a neighborhood project for children. Be kind and patient in issues and reviews, assume good intent, and remember that some contributors are doing this for the first time. Maintainers may edit or close anything that isn't appropriate for a kids' project.
