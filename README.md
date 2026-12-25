# PolyTrack Pro

A low-poly 3D racing game for the browser: 31 tracks across nineteen environments, a
track builder for your own, eight car bodies with a full garage, AI opponents,
ghosts and medals, and online multiplayer for up to eight players. No install,
no build step, no accounts.

## Play

Serve the folder with any static web server and open `index.html`:

```
npm install     # only needed for the dev tools
npm start       # http://localhost:5180
```

It also runs from GitHub Pages or any static host as-is.

**Pre-race intro.** Races against other cars open with 30 seconds of TV-style
build-up to one of the intro songs (a different one from last time): a flyover of the track (its name, then its jumps, loops
and tunnels), then the camera finds every racer on the grid, back row first, and
names them - the song drops on the first - and ends on your car, settling into
the chase camera as the countdown starts. Space, Esc, a click or the pad's A
skips it; Settings turns it off (`?nointro` skips it once). Time trials and
restarts go straight to the countdown.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Accelerate / brake-reverse | W S or arrows | RT / LT |
| Steer | A D or arrows | left stick |
| Drift (handbrake) | Space or Shift | RB |
| Restart (time trial) | Backspace | Back |
| Camera | C | X |
| Look back | Q | |
| Chat (online) | Enter or T | |
| Pause | Esc or P | Start |

Touch screens get on-screen controls automatically.

**Track limits.** There is no manual respawn. Leave the road and a 3 second
clock starts: get back on, or you are put back on the road where you left it.
Water, lava and falling out of the world put you back at once; skipping a
checkpoint or cutting across the infield sends you back too.

**Cars touch.** Bumping and rubbing push cars apart (a car that has just been
put back, or has finished, is see-through and passes through others until it
is clear). Online, each player's car is shown where it is now, not where it
was, so contact lines up with what you see.

**/nuke.** In any race, press Enter or T and type `/nuke` (it never shows in
chat). An air-raid siren and a red alert, a bomb falling on the rival nearest
you, then a wide shot of the flash, the fireball and the mushroom cloud while the
shockwave throws every other car off the track - you're shielded, and they're put
back on the road after the usual 3 s. One at a time; each player can fire one
every 20 s. Online the host starts it for everybody.

**More commands** (Enter or T in a race; names can be shortened, `/yeet ro`):

- `/missile` - a launcher pops out of your roof for 10 s and locks on to every car
  it can see ahead, firing homing missiles; a hit sends that car back to its last
  checkpoint. Reloads in 30 s.
- `/pitstop <name>` - that driver sits out a 10 s film of a pit stop going wrong
  (a wheel rolls off, the jack man slips in oil, a tiny spare goes on) and drives
  the rest of the race on the spare: it pulls to one side, wobbles, and has less
  grip and power. Once per race.
- `/pitstop pro` - a pit stop done right: a 6 s film of a black-and-gold crew
  changing all four wheels in under two seconds, then you launch out on gold
  tyres for the rest of the race - 30% more grip, 40% more power, a higher top
  speed (and any bad tyres are fixed). Once per race.
- `/pitstopnuke <name>` - their wheels are blown off and four wrong ones go on (a
  square one, a tiny one, an oval one and a shopping-trolley wheel): about half the
  power, very little grip, and the car pulls, wobbles and thumps for the rest of the
  race. Once per race.
- `/yeet <name>` - a giant cat swats them to Mars: a 30 s film of the flight,
  the crash, building a rocket and flying home, while their car sits out.
  Reloads in 45 s.
- `/superyeet <name>` - the cat is back with rocket fists: one punch sends them
  past the Moon, Mars, Jupiter, Saturn and Neptune to Pluto, where a UFO lands,
  aliens teach them to build a bigger rocket, they build it together and fly home.
  A 60 s film while their car sits out. Once per race.
- `/1v1 <name>` - you and them, pulled out of the race into a build-and-shoot 1v1
  (online it's player against player; against an AI a bot fights for it): A/D
  move, W jump, aim and click to shoot, Q builds a wall, E a ramp; shield and
  health, 25 s on the clock (more health left wins). The winner goes straight back.
  The loser - either of you - gets the omega yeet: a 120 s film in which an ascended
  cat blasts them 20,000,000,000,000,000,000,000 km to the star Nexus, aliens fly
  them to a training camp in the mountains of Dagestan, three years of training end
  with the car falling over, three more years, and finally home. No limit.
- `/c4 <name>` - sticks C4 up the back of their car. Nothing gets it off: not
  respawns, pit stops, wrecks or films. Set it off whenever you like (G, the button
  on screen, or `/c4` on its own) while they're on the track: they die and go to
  heaven, where a very large God sends them back once they've called him "daddy" out
  loud into the microphone. The browser's speech recognition does the listening (a
  browser without it accepts a good shout); the game records nothing and sends no
  sound to anybody. Typing is offered only when there's no microphone to use, and
  after 90 s he gives up and lets them go. One charge at a time; reloads in 40 s.
- `/fly` - your car grows wings and flies for 10 s: it hovers over the road, turns
  on the steering with no grip to lose, speeds up on the throttle, and eases back
  over the road when you let go. Then it settles down and the wings fold. Reloads
  in 30 s.
- `/fullbox <name>` - four wooden walls and a roof slam up round their car, then
  you hit the shot: 200, the box blows apart, and their car crashes and has to be
  rebuilt (the minigame below). Reloads in 40 s.

- `/crash <name>` - their car crashes spectacularly and burns; they rebuild it in a
  minigame (drag the parts back on, bolt the wheels, get the engine to start -
  it stalls the first time). Reloads in 40 s.
- `/precalc <name>` - a precalc pop quiz, answered with 1-4 while driving. Wrong (or
  out of time) and the engine overheats, catches fire and blows up, and it's the
  rebuild minigame. Reloads in 30 s.
- `/advertisement <name>` (or `/ad`) - 30 s of an ad for PolyBurger, with a Skip Ad
  button that isn't. Reloads in 60 s.

Online the victim watches the film on their own screen; against the AI you watch
it yourself (the race waits; Space skips).

**Finishing.** Cross the line and your car throws itself into a drift and slides
to a stop (in slow motion, except online) while the camera swings round and a
full-screen FINISH (or VICTORY) card shows your place and time; then the results.

**Jumps.** In the air the car lines itself up with its flight path and the road
it will land on; brake lifts the nose, accelerate dips it a touch, steering turns
it while held. On a ramp, steering is softened so jumps launch where the ramp
points. Braking cancels a boost pad's push.

## Modes

- **Time Trial** - race the clock; your best run is saved as a ghost and earns
  bronze / silver / gold / author medals.
- **Race vs AI** - one to seven bots at four difficulty levels, laps adjustable
  on circuits.
- **Multiplayer** - create a room and share its five-letter code (or the invite
  link). Players connect peer-to-peer through the public PeerJS broker, with
  Metered TURN relays for networks that block direct connections; the host
  relays positions and runs any AI drivers, and the race clock is the host's, so
  finish times are fair. Chat in the lobby (with quick messages) and during the
  race. The host can pick any of their own tracks; it is sent to everyone. With
  the host's pre-race intro on, the start waits for it and everyone watches it
  together (skip it and a clock counts down to the start).
  `?net=local` swaps in a same-browser transport for testing with two tabs.

## Track Builder

Fly around a 3D world and build a track out of blocks on a 20 m grid, stacked in
4 m layers:

- **Road** - straight, long straight
- **Turns** - hairpin, turn, wide turn, sweeper, S-bends
- **Height** - slopes, steep slopes, big climb and drop
- **Stunts** - ramp and big ramp (leave empty squares after them: that's the
  gap you jump; land on road up to 8 squares on, level or lower), loops
- **Special** - start, checkpoint, finish, boost pad

Each placed block can be given a surface (asphalt, dirt, ice, sand, grass),
barriers, banking on turns and a tunnel. The route is traced from the Start
block along connected road ends: back into the Start makes a circuit, a Finish
block makes a sprint. The glowing line shows the route, blue arrows the open road
ends, red pins the problems. After each block, the build height and direction
follow the road, so a track can be laid down block after block.

| Action | Keys |
| --- | --- |
| Fly | W A S D / arrows, Space up, Shift down |
| Look around | drag with the right or middle mouse button; wheel zooms |
| Place / erase / copy | left click / right click / middle click |
| Pick a block | 1-9 (Tab for the next group) |
| Rotate | R (Shift+R back) |
| Build height | E / Q or Page Up / Page Down |
| Undo / redo | Ctrl+Z / Ctrl+Y |
| Whole track / test drive / help | F / T / H |

Tracks save in the browser as you go. Tracks from the earlier piece-by-piece
builder still race and share; they just can't be opened in this one.

- **Test drive** jumps straight into a time trial and back.
- **AI test** lets a bot race it to prove it can be finished and set medal times.
- **Share** gives a track code (`PT1.…`) or a `.polytrack.json` file;
  **Import** takes either (or drop the file on the window).
- Your tracks appear under **My tracks** in track select and in the multiplayer
  host's track list.

## Tracks

Tracks 1-20 run from easy to expert across nine themes. The Pro set (21-31,
the **Pro** tab) is harder, each in an environment of its own, with its own
twist:

| # | Track | Environment | Twist |
| --- | --- | --- | --- |
| 21 | Jungle Run | Jungle, rain | mud hairpins, river jumps |
| 22 | Frostbite | Polar Night, snow, aurora | glare-ice circuit |
| 23 | Red Planet | Mars, dust storm | half gravity, very long jumps |
| 24 | Gridrunner | Synthwave | 40 degree wall-ride banking, a loop |
| 25 | Sugar Rush | Sugar Land | rollercoaster: spiral lift hill, drop, two loops |
| 26 | Eye of the Storm | Thunderstorm, lightning | flooded plain, no barriers in places |
| 27 | Cloud Nine | Cloud Kingdom | a sky road with nothing below |
| 28 | Toxic Meltdown | Toxic Works, embers | catwalks over an acid lake |
| 29 | Haunted Hollow | Haunted Hollow, fireflies | switchbacks by moonlight |
| 30 | Apex Gauntlet | Synthwave | all of it: ice, wall rides, a spiral, loops |
| 31 | BCC Special | Bethesda, MD (real) | real streets, finishing at Bethesda-Chevy Chase High School |

**BCC Special** is built from the real place. The route - Bethesda Avenue,
Woodmont Avenue, Cordell Avenue, Wisconsin Avenue and East-West Highway to
B-CC - is the street centrelines from OpenStreetMap, redrawn as straights with a
curve at each corner (within 7.5 m of the real line); the climbs are real ground
elevation (USGS 3DEP). Around it are the town's real buildings (footprints and,
where mapped, heights), side streets, parks and pitches, with street signs at
the corners and the school's sign at the finish. The map data is loaded only
for that track (`src/track/maps/`, © OpenStreetMap contributors, ODbL); the tools
that made it are in `.scratch/bcc/` (not committed).

Themes can carry weather (rain, snow, dust, embers, fireflies -
`src/render/weather.js`), lightning with thunder, an aurora, a striped
synthwave sun, a neon grid floor, a sea of clouds and floating islands; a track
can set its own gravity (`gravity: 0.5`).

Tracks are written as piece lists in `src/track/tracks.js`, e.g.

```js
'S 80', 'R 90 r50 b10', 'K 12 a12', 'J 30 d4', 'LOOP r12', 'S ? boost'
```

(straights, turns with radius/bank, kicker ramps, jump gaps, loops, boost pads,
ice/dirt surfaces, tunnels, checkpoints). Built-in circuits close by solving
two `S ?` straights; custom ones get an automatic closing section
(`src/track/custom.js`). The grammar is documented at the top of
`src/track/builder.js`. Builder tracks are block lists (`src/track/blocks.js`)
that the route solver turns into the same piece strings.

## Development tools

- `node tools/check.mjs` - syntax-checks every module and builds all tracks,
  flagging roads that cross at the same height.
- `node tools/sim.mjs [trackId...]` - an AI driver races each track on the real
  physics (with boost pads and the live track-limit rules) and must finish
  without being put back (`--trace` prints its state). The track builder's AI
  test runs the same code (`src/game/verify.js`).
- `node tools/medals.mjs [trackId...]` - regenerates medal times from AI runs (named
  tracks only, if given; the rest keep theirs).
- `node tools/physics-test.mjs` - acceleration, braking, cornering and drift checks.
- `node tools/browse.mjs <script>` - drives the game in headless Chrome and saves
  screenshots to `.shots/` (see `.scratch/` for examples; not committed). It opens
  the local server at `/?nointro` by default (`--url=/` keeps the pre-race intro);
  `--url=https://chezburgar.github.io/polytrack/` tests the live site.
- `dev/preview.html` - top-down map and elevation profile of every track.
- `npm run vendor` - recopies three.js and PeerJS from `node_modules` into `vendor/`.

## Layout

```
src/physics   car (raycast suspension, tyre model, air + ramp assists), car contact, collision world
src/track     piece builder, road geometry, terrain, themes, the 31 tracks, medals, custom tracks,
              builder blocks + route solver
src/game      race session, checkpoints/laps, track limits, AI driver, camera, ghosts, verifier,
              finish celebration, the pre-race intro
src/render    renderer + bloom, sky, scenery, props, weather, effects
src/car       procedural car bodies, liveries, presets
src/net       PeerJS / BroadcastChannel transports, room + race protocol
src/ui        screens (incl. the track builder), HUD, chat, touch controls, styles
src/core      input, audio (synthesised engines/tyres/effects, menu and intro songs)
assets/audio  menu-song.mp3 and the four pre-race intro songs (menu-2, prerace-*); the menu
              plays its song, then the intro songs in full, round and round
```

Everything visual is generated in code, and so is every sound except the
songs; the only third-party code is three.js and PeerJS in `vendor/`.
