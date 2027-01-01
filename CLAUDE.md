# עולם חי (Living World)

A whole planet that lives by itself, as a real Android app (APK) for one phone.
**This file is the project's memory. A new conversation must be able to continue from it alone. Update it in every push.**

Download page: https://github.com/gavrielhain/living-world/releases/tag/latest
The APK itself: https://github.com/gavrielhain/living-world/releases/latest/download/LivingWorld.apk

## Exact next step
1. The owner wrote "תמשיך עם כל השלבים עד הסוף". Read as: do not stop between the stages; go on through 3-6 in order, each with its review loops and its "Done when" list.
2. 0.4.0 is published. 0.5.0 (stage 3, minds) was never published by itself: the virtual phone on GitHub died twice in the middle of its test. It arrives together with 0.6.0 (stage 4, speech). Check on the release "latest" which version is really published before saying so.
3. Next: stage 5 (culture and civilization): customs, beliefs, leaders, laws, art, several peoples, trade and conflict. Ready for it: `People.lead`, `skills`, `foes`, rumours and how common each version is (`common` in `src/text/saga/talk.ts`): a belief can begin from a rumour that everybody believes. "Done when": results differ across 10 seeds, every one has a traceable cause, and a law or a belief measurably changes behaviour.
4. Ask the owner when they write: did the update arrive inside the app, how smooth is it, how long does a skip of 100 million years take on the phone.

## Who we build for, and how to talk
- The owner does not write code and has only a phone (Samsung Galaxy A35, Android 16, Chrome). Never ask them to run commands.
- Speak simple, short, gender-neutral Hebrew. Code and comments in English. All text inside the world in Hebrew, correct RTL.
- They see results only through the APK and the updates inside it. Push to `main` after every working step (they approved this).
- After each stage: a short report. They asked to go on through all the stages without waiting.
- Be honest: never say something works or looks good without checking it. Polish is not what matters to them: the world must evolve, move with a purpose, and look and tell differently each time.

## Decisions and why
| Decision | Why |
|---|---|
| Globe from afar that unrolls into a map | Owner approved the recommendation |
| Art mood: glowing and magical | Owner approved |
| Stories may hold everything, sad and cruel too, never graphic | Owner: "שיהיה הכל, הכי טבעי בעולם" |
| TypeScript + Vite + PixiJS (WebGL) | Static site, small, fast on the phone, no server |
| Everything is drawn as (ramp, shade, warm light, depth) into a small texture; a last GRADE pass turns it into palette colours | Every pixel on screen is a palette colour by construction. Light, day/night and glow move without blur |
| One art pixel = a whole number of screen pixels (4 on the A35, ~270x585 art px) | Crisp, never mixed pixel sizes |
| Art is painted by code in a background worker, seeded | Tiny download, endless variety, and creatures are shaped by genes |
| Own pixel typeface (`src/text/font.ts`) | Text belongs to the same pixel grid |
| 1 tick = 1 world minute, x1 = 12 ticks/s, climate moves in fixed 360-tick steps, evolution in fixed steps of 500,000 years (and fine steps when slow) | Same seed and same time give the same world, whatever the frame rate |
| 68 traits in `src/sim/traits.ts`, each with levels, a price and needs; what it gives depends on the place | The owner's rule. Nothing is scripted: no event is on a schedule |
| A species is numbers on 4002 cells; near by, up to ~60 of them become actors with the same genes, food and enemies | Planet and close view agree |
| Room for 320 species at once | Skip speed on the phone. The richest worlds come close to it |
| A small Kotlin shell (`android/`) around the TypeScript world, in a WebView | Owner's decision, replaces the PWA. There is no browser, service worker or GitHub Pages any more |
| The page always lives at `https://appassets.androidplatform.net/` | Saved worlds belong to this address. Changing it, or the id `app.livingworld`, would lose every world |
| World updates are a zip with a SHA-256, on the GitHub release "latest"; the shell downloads, checks, switches, and keeps the new one only after the page says `started` | Almost every update needs no new APK. A version that fails to start within 60 seconds, crashes or misses a file is taken back by itself |
| versionCode = run number of `publish.yml`; `SHELL` = fingerprint of the native part | A new APK is offered only when the native part changed |
| One signing key, in the repository with its passwords (`android/signing/`) | Owner accepted the risk. Losing it means no update could ever be installed over the app |
| Saves: IndexedDB, 3 rolling + 3 pre-update backups, terrain stored separately | Damaged save falls back to the one before it; nothing is deleted except on a confirmed request |
| Old worlds (formats 1 and 2) go on with the new rules: `src/sim/adopt.ts` turns every old strain into a species with the nearest genes | Owner: existing worlds may continue, a new one is recommended |
| Build id is a fingerprint of app files only | Changing notes or tests never shows "יש עדכון" |
| No API keys, accounts, paid services or AI calls at run time | Owner's rule |

## Code map
**The world** `src/sim/`: `grid` (4002 linked cells), `terrain`, `world.ts` (climate, air, ice, disasters, `advance` for days and `age` for millions of years), `traits.ts` (the genome, `mutate`, `planOf` = which body), `body.ts` (what a genome is worth in a place: food, price, heat, speed, defence), `biota.ts` (species, food web, splitting, spreading, extinction), `folk.ts` (peoples, villages, persons, inventions), `society.ts` (talking: 12 kinds of secrets, rumours with the true event kept beside every told version, trade, what a talk does to feelings), `journey.ts` (a skip: runs it, notes firsts, falls and followed families), `report.ts` (facts for cards and stories), `sim.worker.ts`, `rng.ts`.
**Life up close** `src/life/`: `mind.ts` (memory, temper, the chapters of one life), `arena.ts` (the ground and water of a place), `stage.ts` (every actor chooses what to do and why, steering, hunts, schools, nests, villages), `micro.ts` (the same for cells among grains), `cast.ts` (sprites, shadows, lamps).
**Art** `src/art/`: `palette`, `relief`, `envs` (shoal, deep), `vent-field`, `pore`, `habitats.ts` (reef, forest, plain, desert, tundra, shore), `life/` (`sculpt.ts` the clay, `creature.ts` swimmers and the entry `drawCreature`, `land.ts` beasts, fliers, folk, `plants.ts` clusters and everything rooted, `village.ts`, `hue.ts` leaf colours), `cell.ts` the single cell, `particles`, `paint.worker.ts`.
**Drawing** `src/render/`: shaders `glsl.ts`, `gpu.ts`, planet, region layers, sprite atlas.
**App** `src/app/`: `main.ts` (shell, skip, speed, firsts), `director.ts` (zoom levels 0-5, camera), `narrator.ts` (what to tell and when), `bubbles.ts` (speech over the heads), `life-ui.ts` and `folk-ui.ts` (cards), `painter`, `save`, `store`, `native.ts` the line to the shell, `updates.ts`.
**Words** `src/text/`: `grammar.ts`, `places.ts`, and `saga/`: `teller.ts` (the storyteller; its memory is in the save), `era-lines` (chapters after a skip), `news-lines` (what happens here and now), `folk-lines` (villages), `talk.ts` and `talk-lines.ts` (conversations; a voice = temper + a habit of the tongue + a beloved subject), `paper.ts` and `paper-lines.ts` (the village paper; every item keeps its source), `firsts` (every first), `traits` (what a trait did for its owner), `why` (why it does what it does), `mind.ts` and `mind-lines.ts` (thoughts, memories, because, whole lives), `names`, `words` (`fill`: melts the article after ב, ל, כ; new slots that hold a definite phrase go into `DEF`).
**Shell** `android/app/src/main/java/app/livingworld/`: `MainActivity.kt`, `Packs.kt` (versions, trial and return), `Net.kt` (downloads from our release only).
**Tools** `tools/`: `ages.ts` (many worlds without graphics, one JSON line each: the table in `docs/progress/results.md`), `stories.ts` (writing samples: modes era, news, folk), `lives.ts` (thoughts, memories and whole lives from a saved world), `village.ts` (talks, rumours and papers of one village, day by day), `ready.ts` (makes `public/worlds/village.world`, the ready village, from a saved world), `creatures.ts` (sheets of bodies: plans, many, acts, world), `sheet.cjs` (places from `lab.html`) and `phone.cjs` (drives the app at the phone's size), both need `npx vite`; `e2e.cjs` (page test with a stand-in shell), `apk-test.mjs` (the real APK on a virtual phone), `pack.mjs`. The `.ts` tools run after `npx rolldown tools/X.ts --file X.mjs --platform node`.
**Tests** `tests/` (`tests/saves/` holds a real save of every format ever published: never delete or regenerate one).
**Workflow** `.github/workflows/publish.yml`: tests, builds, tests on a virtual phone, and on `main` publishes to the release "latest". Never rename or recreate it: its run number is the versionCode.

## Rules that must not be broken
- An update or repair never deletes or breaks a world. Changing the save shape means: raise `FORMAT`, add a step to `MIGRATIONS`, add a new fixture, keep all old ones. (Adding an optional field needs nothing.)
- A new native command: raise `API` in `android/app/build.gradle.kts` and `NEEDS` in `src/changelog.ts` together, so an old shell is never given a world it cannot run.
- New release: add an entry on top of `RELEASES` in `src/changelog.ts` (Hebrew, shown in the app) and the same version in `package.json` and `package-lock.json`.
- After any change to the rules of life (`traits`, `body`, `biota`, `world`, `folk`): run `tools/ages.ts` on 50 seeds again and renew `docs/progress/results.md`.
- All art follows `docs/art-guide.md`. Nothing below 8/10 is accepted; at least 5 review rounds for every body plan and environment. Two species must never be the same figure in another colour.
- Writing: batches of ~200, then read 100 generated texts, fix causes, repeat. Every sentence states a fact of the simulation.
- Every movement on stage has a reason in `why.ts`.

## Status

**Stage 0, foundation: the APK runs on the owner's Galaxy A35** (their screenshot, 0.3.x). Not confirmed by them: an update arriving inside the app. The art style was not accepted as it was; 0.4.0 redraws it.

**Stage 1, first cells: replaced by the real evolution below.**

**Stage 2, evolution: built, waiting for the owner.**

| Target (50 worlds, no script) | Asked | Result |
|---|---|---|
| Several cell species within 300 million years | 95% | 100% |
| Many-celled life | 80% | 100% |
| Animals with senses | 60% | 98% |
| Life on land (animals; plants) | 40% | 64%; 90% |
| Speech, some villages | 15% | 84% |
| Species alive | dozens to hundreds | 176-314 at the end |
| No ruler for ever | yes | 32-71 different leaders in each world |
| 100 million years in under 20 s on the phone | yes | 2.3-3 s on the build machine; about 17 s is only an estimate for the phone |

Tables, species over time and honest notes: `docs/progress/results.md`. Why nothing evolved before: `docs/progress/before.md`. Pictures of one world at 0, 0.5, 1, 2, 3 and 3.8 billion years: `docs/progress/world-*.png`.

**Stage 3, animals and minds: built, waiting for the owner (0.5.0).**
- Nerves keep a fright, a small brain keeps places and faces, a large one a whole life (`mindLevel` 1-3). Memories join into opinions, fade, and at most five are used at a time.
- They change what it does: bitten animals run earlier, hungry ones go back to a good place, friends are sought, a winner is avoided, the dead are mourned, a voice warns the others. The card says which memory or trait decided (`becauseText`).
- Parents guard, feed and teach; the young play. A followed animal keeps its memory in the save (`Friend.mind`, optional) and its whole life goes to the chronicle when it dies.
- Measured on the same saved world while building it: deaths by hunger among animals with minds fell from about two thirds to about a quarter, after full hunters stopped frightening everybody.
- Own score: thoughts 9, memories 8, whole lives 8 (the middle of a life is still a list). Samples: `docs/writing/minds.md`.

**Stage 4, speech and society: built, waiting for the owner (0.6.0).**
- Conversations with an aim (ask, trade, gossip, confide, blame, sorry, court, comfort, boast, warn, advice, a child's question) and three outcomes; they change feelings, secrets and who knows what. Seen as bubbles over the heads, and kept on the cards.
- A rumour passes from mouth to mouth and may grow, lose its name, get another name, or mix up what was lost. Its card shows the truth first and then every telling.
- A paper for each village: 30 kinds of items, all from real events. A test follows one village for more than 30 papers: every item has a source, at most two texts come back, no page is built like one of the last 15.
- Voices: a simple word count guesses who said a line, out of 16 people or so, in about 30% of the lines; by chance it would be 6-8%.
- The ready village is in "העולמות שלי", at the bottom. It opens as one more world.
- Own score: talks 8, rumours 9, paper 8.5. Samples, and 20 beside 20: `docs/writing/talk.md`.

Stages 5-6: not started, except first inventions.

### Progress in numbers
| | Now | Project total |
|---|---|---|
| Body plans | 18, each with 3-10 figures | 12 |
| Traits | 68 | 60 |
| Body parts and variants | not counted yet; count them in stage 3 | 250 |
| Environments | 9: vents, lit sand, lava plain, reef, forest, plain, desert, snow land, shore; planet and map | 15 |
| Text pieces | about 1,740 for stories, 630 for minds and lives, 169 place descriptions, 917 for talks and rumours, 401 for papers | 6,000 |
| Story structures | 5 kinds of chapters with changing parts, and about 40 kinds of news and village events | 400 |
| Dialogues | 14 aims with 3 outcomes each, built from lines; not 300 written scenes | 300 |
| Rumours | 12 kinds of events, 5 ways to go wrong | 200 |
| Paper formats | 30 kinds of items | 150 |
| Legends | 0 | 120 |
| Kinds of secrets | 12 | 80 |

Art scores and rounds: `docs/art/reviews.md`. Writing samples: `docs/writing/eras-12.md`, `eras-7.md`, `news.md`, `villages.md`, `minds.md`, `talk.md`, and 20 beside 20 in `compare.md`. Own score for the writing 8.5; the weakness is that all chapters share a skeleton.

### How it is checked
- `npx vitest run save text world mind society`, `evolution stage story`, `long` (about 2 minutes), `npm run build`.
- `node tools/e2e.cjs <dir>`: 32 checks of the page with a stand-in shell. Build with `LW_BUILD=e2e-B LW_SEQ=2 npx vite build --outDir <dir>/B`, and put a build of a published version in `<dir>/A`.
- `cd android && gradle testDebugUnitTest`: 9 tests of installing, trial and return of versions.
- `tools/apk-test.mjs`, in the workflow. Nothing is published unless it passes.

### Known problems and limits
- The virtual phone on GitHub dies in the middle of the test in about half of the runs ("device not found"). Measured: the page itself holds steady memory (12 textures, 42 MB for 90 seconds), so it is not our leak. The workflow tries once more on a fresh virtual phone, only when the phone died (`check/lost`); a failure of the app is never tried again.
- While watching one village, the caption may tell news of another one.
- Speed on the real phone is not measured: frames per second and the time of a skip are unknown.
- From space, a world of 2, 3 and 3.8 billion years looks alike: continents do not move.
- Speech is much more common (84%) than asked (15%), mostly under the sea.
- A quiet place in a young or poor world can look empty (plain, deep).
- Uninstalling the app, or "clear data" in Android's settings, deletes the worlds; the backup button saves a file.
- The signing key is public, by the owner's decision: install the APK only from our release page.
- Local Android builds: SDK at `$ANDROID_HOME`, Gradle 9.9.4 (not the 8.x on the machine), `android/local.properties` with `sdk.dir`.

## רעיונות (not approved, do not build without asking)
- A close, huge moon in the young sky
- Continents that drift over hundreds of millions of years
- A lighter weight of the typeface for long stories

## The owner's request after the first test (2027-01-01, comes before the stages)
Three problems: everything moves randomly; nothing evolves, even after long skips; graphics and story are weak. "Stop adding anything else and fix these, in this order."
1. Find out why, first: 10 seeds without graphics, told in simple Hebrew. (Done: `docs/progress/before.md`)
2. Real evolution that can be seen: every trait with a price and a benefit that depend on light, heat, food, oxygen, predators, crowding; pressure to change; many roads (cell, light or hunting, complex cell, colony, body, senses, shells, fins, jaws, land, limbs, lungs, wings, brains, society, speech, tools, villages, civilizations), nothing on a schedule; the targets of the table above over 50 seeds; skipping really runs evolution; a pop-up with a portrait for every big first, before and after pictures, a growing tree of life, a timeline to tap, buttons to the newest, strangest and most advanced; "קצב אבולוציה" (רגיל / מהיר / פראי); "דלג לאירוע הבא", "קח אותי למקום הכי מעניין"; if civilization is reached its first version works: names, relationships, settlements, stories.
3. Life that moves with a purpose: a reason for every movement, seen by tapping; movement fits the body, smooth, never shaking or sliding; the world moves with logic too (currents, tides, day and night, seasons, growth, weather).
4. Graphics: the full review loop, redraw everything below 8; every step of evolution visible in the body, a new species never the same cell in another colour; depth, living light and mood in every place; a planet that changes with the eras; first one amazing reef with at least 8 species, sent as a picture, then everything at that level.
5. The story: what really happened, who, why, whom it defeated, what was lost; after every skip an era told as a story with characters, a struggle, a turning point and an ending that invites; a few family lines followed over billions of years, with reminders of where they came from; no empty sentences that fit any world.
6. Prove it: table of 50 seeds, species over time, where the target was missed; pictures in `docs/progress/` at the start and after 0.5, 1, 2, 3, 3.8 billion years, looked at; play it: open, skip 5 times, tap 10 creatures, read 30 texts, fix what is boring, ugly or confusing; existing worlds may continue, a new one is recommended.
Report in short simple Hebrew: why nothing evolved, what changed, results, 3 things to try. Never say it works unless numbers and pictures prove it.
Later they wrote: "תמשיך עם כל השלבים עד הסוף".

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
