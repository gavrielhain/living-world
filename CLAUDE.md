# עולם חי (Living World)

A whole planet that lives by itself, as a real Android app (APK) for one phone.
**This file is the project's memory. A new conversation must be able to continue from it alone. Update it in every push.**

Download page: https://github.com/gavrielhain/living-world/releases/tag/latest
The APK itself: https://github.com/gavrielhain/living-world/releases/latest/download/LivingWorld.apk

## Exact next step
1. The APK is published (0.3.0.15). World version 0.3.1 followed it (2027-01-01): a polish round of stage 1, graphics, interface and writing, no native change. It is the "second version" that must arrive inside the installed app.
2. Ask the owner: is the app installed, did the update to 0.3.1 arrive inside it, and is the world intact? Only then is stage 0 done.
3. Ask how smooth it is on the phone, and whether the art style is approved.
4. Do not start stage 2 until they write "המשך".

## Who we build for, and how to talk
- The owner does not write code and has only a phone (Samsung Galaxy A35, Android 16, Chrome). Never ask them to run commands.
- Speak simple, short, gender-neutral Hebrew. Code and comments in English. All text inside the world in Hebrew, correct RTL.
- They see results only through the APK and the updates inside it. Push to `main` after every working step (they approved this).
- One stage at a time. After a stage: report, then stop until they write "המשך".
- Be honest: never say something works or looks good without checking it.

## Decisions and why
| Decision | Why |
|---|---|
| Globe from afar that unrolls into a map | Owner approved the recommendation |
| Art mood: glowing and magical | Owner approved |
| Stories may hold everything, sad and cruel too, never graphic | Owner: "שיהיה הכל, הכי טבעי בעולם" |
| TypeScript + Vite + PixiJS (WebGL) | Static site, small, fast on the phone, no server |
| Everything is drawn as (ramp, shade, warm light, depth) into a small texture; a last GRADE pass turns it into palette colours | Every pixel on screen is a palette colour by construction. Light, day/night and glow move without blur |
| One art pixel = a whole number of screen pixels (4 on the A35, ~270x585 art px) | Crisp, never mixed pixel sizes |
| Art is painted by code in a background worker, seeded | Tiny download, endless variety, and creatures can be shaped by genes |
| Own pixel typeface (`src/text/font.ts`) | Text belongs to the same pixel grid |
| 1 tick = 1 world minute, x1 = 12 ticks/s, climate moves in fixed 360-tick steps | Same seed and same time give the same world, whatever the frame rate |
| A small Kotlin shell (`android/`) around the TypeScript world, in a WebView | Owner's decision, replaces the PWA. There is no browser, service worker or GitHub Pages any more |
| The page always lives at `https://appassets.androidplatform.net/` | Saved worlds belong to this address. Changing it, or the id `app.livingworld`, would lose every world |
| World updates are a zip with a SHA-256, on the GitHub release "latest"; the shell downloads, checks, switches, and keeps the new one only after the page says `started` | Almost every update needs no new APK. A version that fails to start within 60 seconds, crashes or misses a file is taken back by itself |
| versionCode = run number of `publish.yml`; `SHELL` = fingerprint of the native part | A new APK is offered only when the native part changed |
| One signing key, in the repository with its passwords (`android/signing/`) | Owner accepted the risk. Losing it means no update could ever be installed over the app |
| Saves: IndexedDB, 3 rolling + 3 pre-update backups, terrain stored separately | Damaged save falls back to the one before it; nothing is deleted except on a confirmed request |
| Build id is a fingerprint of app files only | Changing notes or tests never shows "יש עדכון" |
| No API keys, accounts, paid services or AI calls at run time | Owner's rule |

## Code map
- `src/sim/` grid (4002 linked cells), terrain, climate `world.ts`, seeded `rng.ts`, `sim.worker.ts`
- `src/art/` palette, bitmap, cell body and animations, relief sculpting, vent field, pore and close-up, particles, `paint.worker.ts`
- `src/render/` shaders `glsl.ts`, `gpu.ts`, planet, region layers, sprite atlas
- `src/app/` `main.ts` (shell and UI), `director.ts` (zoom levels 0-5, camera, transitions), `actors.ts` (cells on stage), input, painter, save, store, updates
- `src/text/` typeface, Hebrew helpers, place descriptions
- `src/ui/` pixel frames, buttons, icons, css
- `src/app/native.ts` the line to the shell, `updates.ts` updates; `android/app/src/main/java/app/livingworld/`: `MainActivity.kt` (WebView, back, insets, haptics, files, installer), `Packs.kt` (versions of the world, trial and return), `Net.kt` (downloads from our release only)
- `tools/pack.mjs` makes the package, `world.json` and `app.json`; `tools/apk-test.mjs` tests the real APK on a virtual phone (runs in the workflow, screenshots in its `shots` artifact); `tools/e2e.cjs` is the quick page test with a stand-in shell
- `tools/sheet.cjs` renders art sheets from `lab.html`; `tools/phone.cjs` drives the app at the phone's size; both need `npx vite` running
- `tools/stories.mjs` writes the samples in `docs/writing/stage1-narrator.md` from real simulations
- `tests/` world, saves (`tests/saves/` holds a real save of every format ever published: never delete or regenerate one)
- `.github/workflows/publish.yml` tests, builds the APK and the world package, tests them on a virtual phone, and on `main` publishes them to the release "latest". Never rename or recreate it: its run number is the versionCode

- `src/sim/genes.ts` the genome; `life.ts` every strain as numbers; `crew.ts` the cells of the watched place; `report.ts` facts for the story and the cards
- `src/text/grammar.ts` Hebrew grammar; `names.ts`; `src/text/story/` the storyteller (facts come from `report.ts`, memory is in the save); `links.ts` the lines that join an event to an older one, chosen by `tie()` in `teller.ts`, whose truth is checked in `tests/story.test.ts`
- `src/app/narrator.ts` chooses what to tell; `life-ui.ts` cards of cells, strains, chronicle; `src/art/envs.ts` sand (shoal: `prism`, `columns`, `paintStones`) and deep lava (`pillar`, `roof`, `ruins`; close up `sheetAt`, `paintClay`)
- Swaying threads: planted while painting (`rootTuft`, `plant`), drawn from sprites in `particles.ts` by `region.ts`. `Clear` in `pore.ts` skips empty water while painting, and must never change a pixel: it was checked against the full painting

## Rules that must not be broken
- An update or repair never deletes or breaks a world. Changing the save shape means: raise `FORMAT`, add a step to `MIGRATIONS`, add a new fixture, keep all old ones.
- A new native command: raise `API` in `android/app/build.gradle.kts` and `NEEDS` in `src/changelog.ts` together, so an old shell is never given a world it cannot run.
- New release: add an entry on top of `RELEASES` in `src/changelog.ts` (Hebrew, shown in the app) and the same version in `package.json`.
- All art follows `docs/art-guide.md`. Nothing below 8/10 is accepted; at least 5 review rounds for every body plan and environment.
- Writing: batches of ~200, then read 100 generated texts, fix causes, repeat.

## Status

**Stage 0, foundation: built as an Android app, waiting for the owner.**

| Done when | State |
|---|---|
| Works at phone size | 412x915 and 412x780, real touch, all 6 zoom levels, in the page. The APK on a virtual Android 16 phone, 1080x2400 with a camera hole |
| Seeds give different planets | In tests |
| The APK installs and opens, the world is kept after closing | Passed on the virtual phone (`tools/apk-test.mjs`, all checks). NOT yet on the owner's A35 |
| A second version arrives inside the app, no new APK, nothing lost | Passed on the virtual phone, also with a damaged and a broken version, and with old saves of both formats. NOT yet on the owner's A35 |
| Owner approved the art style | Waiting |

**Stage 1, first cells: built, being finished.**

| Done when | State |
|---|---|
| Populations live without exploding or dying out in most seeds | In tests (`life`, `eras-1..3`) |
| Natural selection is measurable | In tests |
| Zoom levels agree | Individuals against numbers over about 20 seeds: mean 1.02, range 0.88-1.23 (`watch`) |
| 50 narrator texts in a row feel alive | Read 100 near cells and about 250 world texts in the last round; samples in `docs/writing/` |

Stages 2-6: not started.

### Progress in numbers
| | Now | Project total |
|---|---|---|
| Body plans | 1 (the cell, shaped by its genome) | 12 |
| Body parts and variants | cell parts only | 250 |
| Environments | 3 (vents, lit sand, cold lava plain), each from far, close and closest, plus ice ceilings, planet and map | 15 |
| Text pieces | about 1,540 for the story and 169 place descriptions | 6,000 |
| Story structures | 27 for news, 8 for moments | 400 |
| Dialogues, rumours, papers, legends, secrets | 0 | see vision |

Art scores and rounds: `docs/art/reviews.md`. Writing: `docs/writing/stage1-narrator.md` (50 texts in a row, world news, chapters after a skip; made by `tools/stories.mjs`), `stage1-compare.md` (20 generated beside 20 written freely). The storyteller now ties two events together (who overthrew whom and when, what the mountain left behind, whom we saw born). Own score 9; the free writing is still sharper in about a third of the pairs.

### How it is checked
- `npm test` (29 tests; run in groups, in parallel), `npm run build`.
- `node tools/e2e.cjs <dir>`: 29 checks of the page with a stand-in shell, including a slow phone. Put a build of the published version in `<dir>/A` to test the real update from it.
- `cd android && gradle testDebugUnitTest`: 9 tests of installing, trial and return of versions.
- `tools/apk-test.mjs`, in the workflow: the real APK on a virtual phone. Nothing is published to `main`'s release unless it passes.

### Known problems and limits
- The virtual phone downloads updates from a local stand-in server. The real release page was checked by hand (addresses, sizes, hashes, signature), not yet from inside the app.
- Never run on a real Galaxy A35. Smoothness is unknown; ask the owner.
- Skipping 100 million years took about 3 s on the build machine, not measured on the phone (target: under 20 s).
- Uninstalling the app, or "clear data" in Android's settings, deletes the worlds; the backup button saves a file.
- The signing key is public, by the owner's decision: install the APK only from our release page.
- `package.json` version must be kept equal to the newest entry in `RELEASES`.
- Local Android builds: SDK at `$ANDROID_HOME`, Gradle 9.9.4 (not the 8.x on the machine), `android/local.properties` with `sdk.dir`.


## רעיונות (not approved, do not build without asking)
- A close, huge moon in the young sky
- Continents that drift over hundreds of millions of years
- A lighter weight of the typeface for long stories

## The full vision (the owner's own words)

Build me "עולם חי": a whole planet that runs by itself, as a real Android app on my phone. It starts with the first single-celled organisms, and I watch life evolve: cells, colonies, animals, minds, and maybe one day civilizations. I can skip any number of years, fast-forward, and zoom from the entire planet down to one organism.

THE TWO MOST IMPORTANT THINGS, above speed and above number of features:
1. GRAPHICS: the most beautiful pixel art you can make.
2. WRITING AND DEVELOPMENT: text and life stories so rich that it feels as if a live writer is inside the world.
Never rush these two. Do them over many rounds and sessions.

=== FIRST: PLAN AND WAIT ===
Don't write any code yet. Show me a short plan in simple Hebrew (up to one phone screen): technologies and why, stages, main risks, up to 3 questions. Then STOP and wait until I write "מאשר".

=== ABOUT ME ===
- I don't write code. Talk to me in simple Hebrew. Code and comments in English. All text in the world in Hebrew, correct RTL.
- I only have a phone: Samsung Galaxy A35, Android 16, Chrome. Never ask me to run commands.
- I see results only through the APK and its updates. Push to main after every working step. If you can't, open a pull request and explain how to merge it from my phone.
- Everything is free and works alone: no API keys, accounts, paid services or AI calls while the app runs. Never ask me for a key.

=== THE VISION ===
- The WHOLE planet: oceans, continents, climate zones, volcanoes, deep sea, ice. Life everywhere, in billions.
- Start about 3.8 billion years ago with simple cells near warm vents. Everything later evolves from them. I can start a new world from a chosen moment.
- Nothing is scripted. Plants, animals, eyes, legs, brains, language and society appear only if evolution leads there. Different seeds give different planets, and intelligence is never guaranteed.
- When creatures become complex enough, individuals gain personality, memory, goals, fears, relationships and secrets. With speech they gossip, trade, fall in love, quarrel, have children and die. Rumors spread and get distorted. Culture, laws, religions and leaders emerge from interactions.
- The world continues from the same point after closing and reopening.
- A Hebrew newspaper: at first the planet's chronicle, and once there are villages, a daily village paper with the dramas.
- I can tap any organism, species or place, control time, and intervene like a god.

=== SIMULATING A WHOLE PLANET ON A PHONE ===
Three connected levels:
1. Planet: a map of a few thousand cells, each with temperature, water, light, oxygen, nutrients and the population of every species, as numbers. Movement, food, predation, reproduction and extinction run for the whole planet all the time.
2. Region: when I zoom in, the numbers become real visible organisms, up to about 500 on screen, true to that place. What happens there feeds back. When I leave, they return to numbers.
3. Individual: organisms I follow, and important ones (leaders, founders, first of their kind), stay full individuals even when I'm not watching.
- Zoom is smooth and the numbers must agree: nothing invented or lost at the switch.

=== EVOLUTION ===
- Every species has a genome that really controls it: size, body plan, cell cooperation, energy source, movement, senses, armor, temperature range, reproduction, nervous system, social behavior, limbs, coloring.
- At least 60 traits, each with several levels, a price and a benefit, and requirements that make sense (legs before running, a nervous system before learning).
- Mutation, natural selection, isolation, splitting into new species, arms races between predator and prey, cooperation between species, parasites, and extinctions that open space for others.
- Several different roads to every big step. Intelligence can appear in the sea, on land or in the air, in one creature or a colony, and each kind builds a different society.
- Organisms change the planet, for example by raising oxygen.
- Big steps need the right genes AND conditions. They can be early, late or never.
- A tree of life with ancestors, living species, extinct ones and fossils.

=== GRAPHICS: AS BEAUTIFUL AS POSSIBLE ===
- First write docs/art-guide.md: a limited master palette with ramps that shift hue between shadow and light, a fixed pixel scale, one light direction, outline rules, and a mood for every environment and era. Everything follows it.
- Crisp pixels only: integer scaling, no blur, no mixed pixel sizes, no smooth gradients, no plain circles or rectangles as creatures. Hand-placed shading, highlights, selective outlines and careful dithering.
- Creatures are assembled from the genome out of well-drawn parts: at least 12 body plans and 250 parts and variants (membranes, tails, eyes, fins, shells, spines, limbs, mouths, feathers, patterns), attached naturally and shaded as ONE body. Related species look related.
- Animation for every body plan: idle, move, eat, divide or give birth, sleep, fight, fear, die. At least 4-8 frames, with weight and character.
- Living environments: animated water with caustics and light rays, bubbles, glowing vents, plankton, currents, reefs, waves, forests moving in the wind, rain, snow, storms, lava, day and night, seasons, reflections, parallax and drifting mist.
- At least 15 clearly different environments. The planet view is a piece of art too, with clouds, city lights when they exist, and a color that changes across eras (early hazy orange, green oceans, blue skies, ice ages).
- Settlements are drawn in the style of the culture that built them.
- Beautiful pixel UI made for thumbs: framed cards, portraits of creatures from their genome with expressions, original icons, readable Hebrew text.
- VISUAL REVIEW LOOP, mandatory: render contact sheets and full screenshots, LOOK at them enlarged, score 1-10 for shape, color, readability, animation and charm, write what's wrong, and fix. Nothing below 8 is accepted. At least 5 rounds for every creature body plan and environment. Finish ONE creature and ONE environment to top quality first and show them to me before making the rest. Save the sheets in docs/art/.

=== WRITING: IT MUST FEEL LIKE A LIVE WRITER ===
You are the writer. Since no AI runs inside the app, YOU write the material now, and it's stored in the app. Not simple fill-in-the-blank sentences.
- The text engine works in layers: real event → what matters about it → point of view → tone → structure → sentences → polish. Facts always come from the simulation.
- A small Hebrew grammar engine: gender, number, tense, definiteness, prefixes, construct state, pronouns, numbers and natural word order. Every noun and verb is stored with its correct forms.
- Minimum amounts, all written by you with care: 6,000 sentence and phrase pieces, 400 story structures, 300 dialogue scenes with branches, 200 rumors and how they get distorted, 150 newspaper formats, 120 legends and myths, 100 thoughts for every personality type, 150 customs, beliefs and laws with the events that can create them, and 80 kinds of secrets. Amount never replaces quality.
- Language evolves with the mind: cells are told by a narrator, simple animals have feelings and images ("חם. רעב. צל גדול."), early speech is short and concrete, and later come humor, lies, metaphors, poetry and philosophy. Metaphors come from each species' own life: a deep-sea people doesn't speak about the sun.
- Every character has its own voice: favorite words, sentence length, humor, honesty, what it avoids saying. The voice changes with age, love, loss and power. I should recognize who is speaking without seeing the name.
- Dialogue has intentions: each side wants something, hides something, remembers earlier conversations and reacts. Words can change relationships, plans and beliefs.
- Long memory: texts mention real past events, old jokes, broken promises and ancestors.
- Story arcs across days and generations: feuds, forbidden love, rise and fall of a leader, a rumor that becomes a religion, a lie revealed 40 years later. A story director notices such chains in the simulation and follows them, but never forces events.
- Each people develops its own naming sounds, sayings, taboos, holidays and stories, which change over generations.
- Never repeat a full sentence within 200 texts, or a structure within 15. Track what was used in the save.
- WRITING REVIEW LOOP, mandatory: write in batches of about 200. After every batch generate 100 texts from real simulations, READ them all, and mark anything robotic, repetitive, unclear, wrong in Hebrew or not matching the facts. Fix the cause and repeat. Also put 20 generated texts next to 20 you write freely about the same events, and improve until the gap is small. Save samples in docs/writing/ so I can read them.

=== TIME ===
- Pause, x1, x10, x100, and evolution speeds of thousands or millions of years per second.
- A "דלג" button: any number of days, years, thousands, millions or billions of years, with progress and cancel. Skipping 100 million years should take under 20 seconds on my phone.
- "דלג עד ש...": many-celled life, eyes, life on land, speech, first village, a mass extinction, or the end of a species I follow. Stop with a clear message if it doesn't happen.
- After every skip, "מה קרה בינתיים", written as a gripping story of the era.
- A skip and slow watching should lead to similar kinds of results. Family lines, legends and beliefs continue, changed according to the time that passed.

=== MEMORY (creatures with a brain) ===
- Grows with the brain, from "danger here" to full life memories: what, who, where, when, emotion, importance, source and confidence.
- Each decision uses only the 5 most relevant, by recency, importance and match. Weak ones fade, similar ones merge into opinions.
- A rumor is a memory that passes on and may change each time. Keep the true event separately, so I can compare.

=== APP AND UPDATES (the owner's change of 2027-01-01: a real Android app, not a website) ===
THE APP
- A real Android app called "עולם חי", with its own icon and animated splash, full screen, working completely offline. No browser, no address bar.
- Keep the world itself in TypeScript, and wrap it in a small native Kotlin app with a WebView. Bundle all files inside the APK, and serve them with WebViewAssetLoader from one fixed address, so Web Workers and IndexedDB work and saved worlds never disappear.
- Handle the Android back button, pausing in the background, saving when the app closes, screen cutouts, haptics, and exporting and importing worlds through Android's file picker.
- Hardware acceleration on. If the phone's WebView is missing something, show a clear Hebrew message.
BUILD
- GitHub Actions builds the APK on every push to main and publishes LivingWorld.apk to a Release tagged "latest". versionCode = the run number.
- Kotlin, Gradle Kotlin DSL, recent stable compatible versions, minSdk 29, JDK 17. No Gradle wrapper jar: use gradle/actions/setup-gradle with a fixed version.
- Every build is signed with the SAME key: generate it once and commit it with its passwords (personal project, I accept the risk).
UPDATES
1. World updates (almost all of them: graphics, writing, creatures, rules): the app finds them by itself, shows "יש עדכון" with what's new in Hebrew, and "עדכן עכשיו" downloads and applies them INSIDE the app, with no new APK and no installation.
   - Publish each one as a versioned package with a hash. Download over HTTPS from this repo only, verify it, switch to it only when it's complete, and go back to the previous version automatically if the new one fails to start.
2. App updates (rare, only when the native part changes): download the new APK from inside the app with a progress bar, and open Android's installer.
- Always save and back up the world first. An update must NEVER delete or break a world. Convert old saves, and test it on saves from every earlier version.
- Check on opening, on returning to the app, and with a "בדוק עדכונים" button. Silent when offline. Show both version numbers in settings.
- The repo must be public for this. If it's private, tell me in Hebrew how to change it.
PREVIEW
You may also keep a web preview link for quick checks, but the APK is the real product, and every stage must be tested and delivered as an APK.
STAGE 0 IS DONE ONLY WHEN
I have an APK link, it installs and opens on my phone, the world is kept after closing, and a second version arrives inside the app without a new APK and with nothing lost.

=== TECHNOLOGY ===
- TypeScript, Vite, PixiJS or Canvas/WebGL, inside the Android app. No server.
- Simulation in Web Workers, typed arrays, seeded random generator, separate from drawing. Same seed and actions give the same world.
- Save in IndexedDB every 30 seconds and when the page is hidden, keeping the last 3 saves. Persistent storage, several worlds, export and import. Time stops while the app is closed.
- 30+ FPS on my phone, a first load under 8 MB with the rest loaded in the background, a graphics quality setting, and a battery-saving mode.

=== STAGES ===
One at a time. Never start the next until I write "המשך". Graphics and writing get their full review loops in EVERY stage, for what that stage adds. The amounts above are totals for the whole project: show progress toward them in CLAUDE.md.

Stage 0, foundation: publishing, the Android app, updates, saving, CLAUDE.md, the art guide, a beautiful living planet with oceans, land, climate and smooth zoom, and one finished sea environment with one finished cell.
Done when: it works at phone size, seeds give different planets, reopening keeps my place, a second version updates from inside with nothing lost, and I approved the art style (and see "STAGE 0 IS DONE ONLY WHEN" above).

Stage 1, first cells: cells across the oceans that move, feed, divide, mutate and die. A card with a portrait, genome, age, energy and ancestors. The narrator begins. Speeds and a basic skip.
Done when: populations live without exploding or dying out in most seeds, natural selection is measurable, zoom levels agree, and 50 narrator texts in a row feel alive.

Stage 2, evolution: new species, bodies from genes, light, oxygen, predators, colonies, many-celled life, tree of life, chronicle, "דלג עד ש...".
Done when: 10 seeds give clearly different histories, some reach many-celled life with no script, 100 million years meets the time target, every trait has a traceable origin, and random species look beautiful and believable.

Stage 3, animals and minds: senses, brains, life on land, plants, families, learning, memory, personality, thoughts, following a life from birth to death.
Done when: I can see why an animal acted as it did, and its life story is interesting to read.

Stage 4, speech and society: dialogue, relationships, secrets, trade, rumors, love, quarrels, settlements, and the daily newspaper. Include a ready-made world with a social species for testing.
Done when: rumors can be traced with their changes, every news item links to a real event, characters are recognizable by voice, and 30 editions in a row stay fresh.

Stage 5, culture and civilization: customs, beliefs, leaders, laws, inventions, art, several peoples, trade and conflict.
Done when: results differ across 10 seeds, everything has a traceable cause, and a law or belief measurably changes behavior.

Stage 6, god powers: drought, ice age, volcano, meteor (with confirmation), abundance, disease, changing oxygen, moving or blessing a species, causing a mutation, a mysterious stranger, a dream I write. Creatures don't know it was me and invent explanations.
Done when: every power has short and long-term effects, spectacular visuals, and echoes in the stories.

=== END OF EVERY STAGE ===
1. Run tests, type check and build, and fix every failure.
2. Run at least 5 seeds without graphics. Check for crashes, impossible numbers, instant extinction or one species taking over, and balance it.
3. Finish both review loops with their scores.
4. Check screenshots at 412x915 at every zoom level.
5. Publish, check that the live version is new and that updating keeps the world, update CLAUDE.md.
6. Tell me in short, simple Hebrew: the link, what's new, 3 things to try, where the art and writing samples are, honest scores, what you couldn't check, known problems. Then stop.
Never say something works or looks good if you didn't check it.

=== CLAUDE.md ===
Create it in stage 0 and update it in every push: the full vision, my situation, decisions and why, code structure, these rules, writing and art progress with numbers, every stage with its "done when" list and status, known problems, and the exact next step. A new conversation must be able to continue from this file alone.

=== WORKING RULES ===
- Small commits. Never leave main broken. If my usage limit may run out, push what works and update CLAUDE.md first.
- Don't lower the quality bar to finish faster. If it needs more sessions, tell me and continue in the next one.
- Don't add features I didn't ask for. Write ideas in CLAUDE.md under "רעיונות".
- If something can't work on my phone, tell me plainly and offer 2 options.

Now show me the plan, and wait.
