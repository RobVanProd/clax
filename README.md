# CLAX — The Unsinkable

**[Play on GitHub Pages](https://robvanprod.github.io/clax/)** · **[Watch the trailer](https://robvanprod.github.io/clax/trailer/)** · Keyboard, controller or touch · No install

Forty-one rejection letters later, a four-inch shrimp has stolen a rescue suit. The suit would like a word. The town of Port Flounder would like its air back. And a whale named Hiccup has just sneezed up the mail.

[![Watch the 40-second trailer for CLAX — The Unsinkable. Hiccup and Clax at the Pressure Trench Carnival.](trailer/share.jpg)](https://robvanprod.github.io/clax/trailer/)

The [trailer page](https://robvanprod.github.io/clax/trailer/) includes captions, a transcript and a clickable **Play free** end card. The [landscape](https://robvanprod.github.io/clax/trailer/clax-landscape.mp4) and [portrait](https://robvanprod.github.io/clax/trailer/clax-vertical.mp4) MP4s carry a QR code and the game address for sharing.

## Six ways to get into trouble

| Sunken Rescue Yard | The Duty Canal |
|---|---|
| ![Clax crossing beneath a whale skeleton suspended from cranes](promo-art/play/yard.webp) | ![Clax jumping over the canal under a hot air balloon](promo-art/play/canal.webp) |
| Chase lifeboats over the scrap heap or dive into the bilge of the S.S. Caution. | Dodge paddle steamers, follow the laundry line and take a ferry through customs. |
| **The Inflatable Fortress** | **The Unrecorded Archive** |
| ![The courtyard and its giant dog fountain](promo-art/play/fortress.webp) | ![A river of ink spirals overhead as Clax and Hiccup meet in the stacks](promo-art/play/archive.webp) |
| Take the balloons over the courtyard or bounce up the Tower of Forms. | Drop through the mail slots. There's a whole floor of unclaimed Tuesdays. |
| **The Admission Gates** | **Pressure Trench Carnival** |
| ![Pufferfish in a sunset parade at the carnival gates](promo-art/play/gates.webp) | ![Clax rides Hiccup through the skeleton on the coaster route](promo-art/play/carnival.webp) |
| Ride the seahorses or slip through a leak in a three-story queue. | Race the high coaster, ride Hiccup through the trench or risk the crumbling service platforms. |

## And then it gets worse

Every stage has a second act. The bosses have moved to the end of it and brought equipment.

| The Yard: the boat factory, running backwards | The Canal: the sluices and Lock Number Nine |
|---|---|
| ![Clax between rubber stamps the size of lifeboats on the condemning line](promo-art/play/yard_2.webp) | ![Clax above the canal in front of a lock gate with a face](promo-art/play/canal_2.webp) |
| Belts, stamps and the opinions of both. Boats go in. Reasons come out. | Currents in every direction and a lock that fills immediately. |
| **The Fortress: the morning rehearsal** | **The Archive: the post room** |
| ![Clax on a gold cushion in front of a walrus built into an organ](promo-art/play/fortress_2.webp) | ![A crowd of rejection letters with teeth chases Clax](promo-art/play/archive_2.webp) |
| A floor that takes part in the anthem. Gold and blue take turns being there. | Post tubes. Then all forty-one rejection letters, at once, behind you. |
| **The Gates: the windpipe** | **The Carnival: accounts receivable** |
| ![Clax by a big wheel in a hall of queues](promo-art/play/gates_2.webp) | ![Something with a lamp follows Clax past the merry-go-round](promo-art/play/carnival_2.webp) |
| A building that breathes. Go out with the exhale. | All of the above, and something with a lamp. |

At half a hull, each boss turns the machinery on.

Every expedition is available from **Stage select**. **Continue** returns to the start of your current expedition. Checkpoints last until you leave that stage.

* Touch stranded locals for help in the boss arena. The **Rescue log** has clues for all 18. Bring everyone home across as many runs as you like to see the full ending.
* Each stage has a hidden postcard. Find one to unlock six panoramas and a little local history in **Stage select → Postcards**.
* Get a living rejection letter every 41 gold tags. It will deny your next hit or fall. A suspicious brass whistle is also worth a snap.
* Forty-one lost breaths are loose, seven to a stage and six at the Carnival. Most are in the second acts, and two in each first act. Each one belonged to somebody. Return them all and the ending has one more picture.
* Best scores, settings, rescues, postcards and campaign progress stay in this browser. The game reads the older three-stage and six-stage saves. You can play with storage disabled, but progress resets when the page closes.

## Controls

| Action | Keyboard | Standard controller |
|---|---|---|
| Move | A / D or ← / → | Left stick or D-pad |
| Jump, double jump, wall kick | Space, W, Z or ↑ | A |
| Snap, return a shot, grab a ring | J or X | X or RB |
| Aim straight up while stationary | Hold I and snap | Up and X |
| Dash | K, Shift or C | B or LB |
| Burst | Q, L or E | Y |
| Drop through a thin deck | S or ↓ plus jump | Down and A |
| Pause or resume | Esc or P | Start |
| Mute, fullscreen | M, F | Pause menu and on-screen controls |

Hold the second jump to float. Tap Snap near a ring while airborne, steer to swing and jump to release. Hold Snap to keep firing. Stop firing to refill air. A yellow segment buys a Burst. Dodge a boss's big move and snap during recovery for double damage.

Jump on Hiccup's plunger for a lift or snap him forward. On the six longer rides, one in each stage, hold Jump to rise, Down to dive and Dash to hop off. Aim for the bonus rings.

On a phone, landscape gives the clearest view. **Settings** includes touch controls, audio, camera shake and Rescue Assist. Assist gives Clax ten hull points and halves damage starting on the next stage or respawn.

## Run locally

Serve the repository root and open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

GitHub Pages serves the root of `main` directly. Keep `index.html` and `assets/` together. The embedded art lets the game run if external files fail to load. The full paintings, illustrated cast and custom fonts load from the adjacent folders.

## Checks

The level data and 120 Hz physics are plain JavaScript. The first two checks need only Node.js.

```sh
node tools/audit.js
node tools/reach.js 1       # One stage. Omit the number for all six.
```

The audit checks terrain, props, patrols, moving platforms and ride clearances. The reachability search can take tens of minutes per stage. It searches for each goal individually, treats spikes as lethal and omits enemies, shots and vents. The campaign replay also exercises combat. `node tools/reach.js 1 --from=215 --to=252` searches one section at a time, from checkpoint to checkpoint, which is the practical way to check a change.

With the server running, install Playwright for the browser checks. If you already have Chromium, set `CHROMIUM_PATH` to its executable instead of downloading it.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
export CLAX_URL=http://127.0.0.1:8000/
node tools/campaign.js    # Normal difficulty, six stages, all rescues, full ending and reload
node tools/postcards.js   # Six optional routes, 36 pictures, captions and saving
node tools/machines.js    # Every belt, stamp, tube, chase and flood, and all 41 breaths
node tools/bosses.js      # Both phases of the six fights, retries included
node tools/fair.js        # Slopes, resting at checkpoints, missed jumps in a chase and interrupted hints
node tools/listen.js      # Measures the score and effects. --wav=dir saves them to listen to
node tools/mechanics.js   # Rings, parries, letters, perfect rides, solo bosses and standard ending
node tools/recovery.js    # Pit falls, wall kicks, checkpoints, retries and mail slots
node tools/scenery.js     # Rapid transitions, art lifetime and the musical props
node tools/interface.js   # Controller input, save migration, assist and fallback art
node tools/touch.js       # Multitouch and three mobile layouts
node tools/soak.js        # Terrain checks during enemy movement
node tools/trailer.js     # Player, captions, rotation, replay and links in both directions
```

## Editing the game

* A second act is written with the same builder as the first. `belt`, `flow`, `beat`, `press`, `tube`, `chase`, `flood`, `dark`, `breath` and `prop` are documented where `function builder` defines them. Follow a change with `node tools/audit.js`, then `node tools/stage.js 3`, which plays that stage's route and prints where Clax is after each command. The routes are in `tools/routes.js`. Some depend on the timing of stamps and beats, so a change early in a stage can upset one further on.
* Edit `index.html` directly. There is no build step. Avoid reflowing the large `CLAX_ASSETS` data block. The scripts after it contain the physics, world data, audio and game loop. `tools/load.js` reads the physics and world scripts from that same file.
* Campaign order, names and stage cards live in `stages`. World coordinates use 64-pixel tiles. The builder resolves grounded actors and props after terrain is complete. For flying enemies, leave room for the entire patrol. Check `crossings` when changing a gap and `addWhales` when changing a ride.
* The `vistas` table lists each stage's scenery paintings and `cuts` in the stage sets the columns where the camera moves from one to the next. Keep the order aligned with `postcards`. The parallax layers live under `assets/vistas/` and `assets/backdrops/`. Materials, arena paintings, story panels, stage thumbnails and character cels have separate folders under `assets/`.
* The 40-second trailer combines captured gameplay with the HUD hidden, illustrated interludes, an original arrangement of the Yard theme and synthesized dialogue. The score uses [FluidR3 GM](https://packages.debian.org/trixie/fluid-soundfont-gm), and the voices use [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M). The two 1080p MP4s run at 60 fps. Data Saver, slower networks and browsers without MP4 support can use the 540p WebM versions at 30 fps. If you replace the videos, keep the timing of the Play free button in sync with the player in `trailer/`.
* New illustrations are original AI-assisted artwork prepared for this game and exported as WebP. The second acts' paintings were made with an image model from the game's own art as reference, following `art/CODEX_ART_BRIEF.md`. Bangers and Lilita One are bundled with their [OFL licenses](assets/fonts/). The screenshots above come from the normal-difficulty replay.
