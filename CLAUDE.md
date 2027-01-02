# עולם חי (Living World)

The real Earth and its real history of life, as a real Android app (APK) for one phone.
**This file is the project's memory. A new conversation must be able to continue from it alone. Update it in every push.**
On 2027-01-01 the owner replaced the whole vision. The new one is at the end of this file, word for word. Everything older is void.

Download page: https://github.com/gavrielhain/living-world/releases/tag/latest

## Exact next step
1. **Stage 1, step 2: waiting for the owner to approve the STYLE** (Triceratops + sunset valley; pictures and films were sent). Build no other animal before that.
2. If they want changes: change, look again, send again.
3. After approval, in this order: Tyrannosaurus, Edmontosaurus, Ankylosaurus, pterosaur (each sculpted separately, true sizes) → herd guards, hunt, flight, rest → joystick → 10 powers (time speed, create, move, heal, feed, freeze, kill, rain, lightning, undo) → the life story of one animal → put the valley into the app in place of the old world, old worlds kept as an archive → remove the old code → tests → publish → report. Then stop until "המשך".

## The owner, and how to talk
- Does not write code, has only a phone (Samsung Galaxy A35, Android 16). Never ask them to run commands. Simple, short, gender-neutral Hebrew. Code and comments in English, all app text Hebrew, correct RTL.
- Never say something works or is beautiful without having looked at it.
- Earlier screenshots they mentioned never arrived.

## Decisions
| Decision | Why |
|---|---|
| Plan for stage 1 approved ("1/2 תעשה את שניהם לפי ההמלצה שלך, מאשר") | Both holdings of the phone, portrait and landscape; real hunting with death and a little blood, nothing shocking |
| Each species is sculpted by hand as one 3D body with bones (`tools/sculpt`), and baked offline into pixel sheets | One designed body that stays right from every side and in every step; no generic parts |
| Sheets hold direction of the surface, tone and material, not colours | The sun, shade, lightning and night light the same picture; a mirrored animal is still lit from the right side |
| Own small WebGL2 renderer, 1 art pixel = 3 screen pixels on the A35, palette of 8 tones per material | Crisp pixels, planned colours |
| Two distances: 13 px and 26 px per metre | Triceratops is ~105 and ~210 px long, always whole pixels |
| Facts are checked first and written in `docs/facts/` | Unsure things are marked משוער |
| The giant pterosaur (Quetzalcoatlus) is known from Texas, not from this valley | If it is shown, mark it משוער and tell the owner |
| No grass in the valley | None was found with certainty in that flora |
| Keep: `android/` shell, signing key, updates, saves, workflow | The good part of the old app |

## Code map
**New** `tools/sculpt/` (C++, offline): `core.h` (body, bones, pixel settling), `mats.h` (materials, in step with `src/gfx/palette.ts`), `triceratops.h`, `flora.h`, `bake.cpp`, `try.cpp` and `tryflora.cpp` (sheets to look at).
Build: `g++ -O3 -march=native -ffast-math -std=c++20 -Itools/sculpt tools/sculpt/bake.cpp -lz -lpthread -o bake`, run `bake public/art trike trike26 trees low ground clouds` (trike26 takes about 2 minutes; name only what changed).
`public/art/`: baked sheets. `src/gfx/`: `palette.ts`, `gl.ts`, `shaders.ts`.
`src/valley/`: `land.ts` (ground, bank, plants), `herd.ts` (needs, goals, way finding, steps), `view.ts` (drawing), `main.ts` + `valley.html` (a page that shows only the valley; click changes the distance).
Tools, all need `npx vite --port 5173`: `valley-shot.cjs` (pictures), `valley-film.cjs` (frame sequences and a log of who does what and why). `herd-trace.ts` (no graphics; measures goals, sliding, collisions; run after any change of `herd.ts`: `npx rolldown tools/herd-trace.ts --file X.mjs --platform node`).
**Old, kept**: `android/`, `tools/pack.mjs`, `apk-test.mjs`, `e2e.cjs`, `src/app/` `store save native updates`, `src/text/font.ts`, `tests/saves/`.
**Old, to be removed when the valley enters the app**: `src/sim`, `src/life`, `src/art`, `src/render`, `src/text/saga`, `public/worlds/`, and the rest of `src/app`. Worth reading again in stages 4-5, for people only: `src/sim/society.ts`, `src/text/saga/talk*.ts`, `paper*.ts` (talk with an aim, rumours that change beside the true event, a daily paper). `index.html` still opens the old world.

## Rules that must not be broken
- An update never deletes or breaks a world. Worlds live at `https://appassets.androidplatform.net/` under the id `app.livingworld`: never change either. `tests/saves/` holds real saves of every format: never delete one.
- A new native command: raise `API` in `android/app/build.gradle.kts` and `NEEDS` in `src/changelog.ts` together.
- New release: entry on top of `RELEASES` in `src/changelog.ts`, same version in `package.json` and `package-lock.json`.
- `.github/workflows/publish.yml` publishes only from `main`. Never rename or recreate it: its run number is the versionCode.
- The signing key is in the repository with its passwords, by the owner's decision. Losing it means no update could be installed.
- Never invent a species. Nothing below 8 is accepted in the reviews (`docs/art/reviews.md`).

## Status
| Stage 1 | |
|---|---|
| Facts on Triceratops and the plants | done, `docs/facts/triceratops.md` |
| Triceratops: stand, walk, graze, drink, stop, turn | done; own score anatomy 9, beauty 9, readability 9, motion 8 |
| Sunset valley | done; portrait 8, landscape 9, close 9 |
| Owner's approval of the style | **waiting** |
| Everything else of stage 1 | not started |

Pictures: `docs/art/valley-*.png`. The published app is 0.6.0, the old world with talking villages (made by another conversation from the old vision, before the new one; 0.5.0 came out inside it).

### Known problems and limits
- The virtual phone on GitHub dies in about half of the runs ("device not found"); the workflow tries once more by itself.
- Speed on the real phone is not measured.
- A turning animal changes its picture in steps of 20 degrees.
- No sleeping, running, fighting, hurt, courting or young Triceratops yet; no weather or night; no sound.
- In 0.2% of the frames a head passes over a low rock or log.

## רעיונות (not approved, do not build without asking)
- A close, huge moon in the young sky

## The vision (the owner's own words, 2027-01-01)

This repo contains an app called "עולם חי". I'm not happy with it: ugly graphics, random movement, invented animals that even build villages, and weak stories. Rebuild it by this prompt. It REPLACES all earlier prompts and the vision in CLAUDE.md. Keep only code that is really good (building, signing, updates, saving). Rewrite the rest without mercy.

=== FIRST: PLAN AND WAIT ===
Run the current app, look at my screenshots and your own, and tell me in short, simple Hebrew why it looks and moves badly, what you keep and what you replace. Then the plan. STOP and wait until I write "מאשר".

=== ABOUT ME ===
I don't write code and only have a phone (Samsung Galaxy A35, Android 16). Talk to me in simple Hebrew. Code in English. All app text in Hebrew, correct RTL. No API keys, accounts or payments.

=== THE VISION ===
This is the real EARTH and its real history of life, from the first cells about 3.8 billion years ago until humans, villages and civilizations. I watch it live, jump to any time, follow individuals, read their stories, and control everything like a god.

1. REAL CREATURES ONLY. Every species really existed, and appears in its real period, region and habitat: stromatolites, Dickinsonia, trilobites, Anomalocaris, Dunkleosteus, Tiktaalik, Dimetrodon, dinosaurs, pterosaurs, ichthyosaurs, mammoths and more, up to today's animals. Each has real size, diet, predators, body, movement and way of life. Check facts against reliable sources (Paleobiology Database, Wikipedia). Where science isn't sure, mark it "משוער". Never invent a species.
2. REAL EVOLUTION. Species are connected by real ancestry. I can choose any living thing and watch its road: fish → Tiktaalik → early land animals → mammals → primates → humans. Show the changes of the body step by step, with real intermediate species, and explain why each helped.
3. INTELLIGENCE COMES FROM REAL EVOLUTION. Animals behave like animals, each at its real level: herds, parental care, play, learning, tools in chimpanzees and crows. Only the human line develops advanced tools, fire, language, art, burial, farming, villages, trade, laws and civilizations: Australopithecus → Homo habilis → Homo erectus → Neanderthals and Homo sapiens → farming villages about 10,000 years ago → cities. No other animal builds villages.
4. LIVING, NOT A SLIDESHOW. The big history is real, but individual lives are not scripted. Who survives, mates, leads, loves, lies or betrays comes from the simulation, different every time.
5. MY CHOICES CHANGE HISTORY. If I intervene, history can leave the real path, for example if I stop the asteroid. Then descendants develop slowly and logically from real species, marked "היסטוריה חלופית". This never happens by itself.

=== EARTH ===
- The real planet, with real continents for each period (Pangaea, Gondwana and so on), from open-license reconstructions with credits. Real climate, oxygen, ice ages, seas, and the real mass extinctions.
- Smooth zoom from the whole Earth to a region to one animal. Place names, and "איפה זה היום".
- Populations over the planet are numbers. Where I look, they become real individuals, and the two must agree.

=== GRAPHICS: THE MAIN FAILURE SO FAR ===
- Stop assembling creatures from generic parts. Draw EVERY species separately as its own pixel art, based on its real anatomy and proportions, recognizable without a name.
- Animals are shown from the side or at a three-quarter angle on a rich landscape, like the best pixel-art games, not as shapes seen from above.
- Large, detailed sprites (main animals 64-160 pixels long), a planned palette, light from one direction, shading that shows muscles, skin, scales or fur, and crisp pixels at whole-number scaling.
- Draw each species as layered parts of ONE designed body with joints, redrawn cleanly for the key frames. Real gaits: four-legged walk, trot and run, two-legged walk, swimming, flying. Also eating, drinking, sleeping, attacking, hurt, courting, and young animals.
- Landscapes with at least 6 layers of depth, correct plants for the period (no grass or flowers among early dinosaurs), moving water, light rays, weather, day and night, dust and footprints.
- You may use high-quality open-license art (CC0 or CC-BY, with credits) where it's accurate and fits the style. Never mix styles.
- REVIEW LOOP: render every sprite and animation enlarged, LOOK at it, compare with descriptions of the real animal, score anatomy, beauty, readability and motion 1-10, and redraw everything below 8. Quality over quantity: 40 superb species are better than 200 ugly ones.

=== MOVEMENT: NO RANDOMNESS ===
- Every animal always has a goal from its needs and senses: thirst, hunger, fear, tiredness, young, mate, herd, territory. It remembers where water, food and danger are. Tapping it shows the goal and the reason.
- Real behavior for each species: herds graze and move together with guards, predators stalk, choose a weak target, chase and give up when tired, prey notices and flees, parents protect, fish school, animals gather at water, rest at midday, migrate by season.
- Paths go around obstacles and never through them. Gradual speeding up and turning by body weight. The feet match the ground speed, so nothing slides. Standing and resting are normal: no shaking, circling or sudden changes of direction.
- TEST: record 30-second scenes as frame sequences, look at them in order, and write what each animal is doing and why. If you can't tell, neither can I, and it isn't ready.

=== STORIES ===
- You are the writer. Write the material now, carefully, and store it in the app. Every story grows from events that really happened in the simulation.
- Three kinds: life stories of individual animals (true to their nature, without human speech), the story of a species or era (rise, struggle, fall), and human dramas with names, personality, family, secrets, love, jealousy, rumors, leaders and beliefs.
- Every story has a main character, a wish, an obstacle, a turning point and an ending, and remembers the past: parents, old wounds, earlier enemies, promises. Follow families across generations.
- Each human character has a recognizable voice. Rumors pass and change. Villages have a daily Hebrew newspaper.
- No generic sentences that fit any animal. No repeated structures close together. Correct, natural Hebrew.
- REVIEW LOOP: after each batch read 100 real outputs, mark everything dry, repetitive or unnatural, and rewrite. Save samples in docs/writing/.

=== GOD MODE: CONTROL EVERYTHING ===
- Time: pause, slow, fast, jump to any year or famous event, and "חזור אחורה" to the moment before my action.
- Living things: create any real species anywhere, move, heal, feed, kill, multiply, protect, freeze, change size, speed, strength, aggression or intelligence, make two fall in love or fight.
- CONTROL DIRECTLY: take over any animal or person, move it with a joystick, and attack, eat, call or talk.
- Nature: rain, drought, storm, flood, lightning, volcano, earthquake, ice age, heat, oxygen, asteroid (create or stop), raise and lower land, draw rivers, plant forests.
- Humans: dreams, signs, a mysterious stranger, ideas and inventions, choose a leader, change a relationship, reveal a secret, protect a village or destroy it. They don't know it was me, and may explain it in their own ways.
- Every power has beautiful effects, immediate and long-term results, and appears in the stories. Big destructive actions ask for confirmation. A simple menu with categories, search and favorites. Everything can be undone.

=== APP AND UPDATES ===
- A real Android app (APK), working offline. GitHub Actions builds LivingWorld.apk and publishes it to the "latest" Release, always signed with the same existing key.
- World updates (art, stories, rules) are downloaded and applied inside the app with "עדכן עכשיו", with no new APK. Only a change in the native part opens Android's installer. Verify every download, and go back automatically if a version fails.
- Updates never delete worlds. Old worlds that don't fit the new version are kept as an archive, and I start a new one.
- Choose the rendering technology by testing what gives the best graphics at 30+ FPS on my phone. You may replace the current one.

=== STAGES ===
One at a time. Never continue until I write "המשך".
Stage 1, one perfect scene: a Late Cretaceous river valley at sunset, with Triceratops, Tyrannosaurus, Edmontosaurus, Ankylosaurus and a large pterosaur, correct plants, full movement and behavior, direct control of one animal, 10 basic god powers, and the life story of one animal. Nothing else. I must approve how it looks before anything more is built.
Stage 2, the planet and time: the real Earth with its changing continents, zoom, timeline and jumps, and 6 eras with 5 or more species each: first cells, Ediacaran and Cambrian, Devonian, Jurassic, Cretaceous, Ice Age.
Stage 3, evolution: the tree of life, following any evolutionary road step by step, extinctions, at least 40 species, population changes across the planet.
Stage 4, humans: the whole human line, groups, tools, fire, language, art, relationships, memories, secrets and rumors.
Stage 5, villages and civilizations: farming, trade, leaders, laws, beliefs, conflicts, newspaper.
Stage 6, all god powers and alternative history. Then more species and stories.

=== END OF EVERY STAGE ===
Run all tests and both review loops. Check frame sequences and phone-size screenshots (412x915). Publish, and check that the update works and worlds are kept. Update CLAUDE.md so a new conversation can continue from it alone. Then tell me in short, simple Hebrew: the link, what's new, 3 things to try, where the pictures are (docs/art/), honest scores, and what you couldn't check. Never say something is beautiful or works if you didn't look at it. If usage may run out, push what works and write the exact next step in CLAUDE.md.

Now look at the current app, show me the plan, and wait.
