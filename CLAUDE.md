# עולם חי (Living World)

The real Earth and its real history of life, as a real Android app (APK) for one phone.
**This file is the project's memory. A new conversation must be able to continue from it alone. Update it in every push.**
On 2027-01-01 the owner replaced the whole vision. The new one is at the end of this file, word for word. Everything older is void.

Download page: https://github.com/gavrielhain/living-world/releases/tag/latest

## Exact next step
1. Stage 1 was approved and merged on 2027-01-02 (version 0.7.0, PR #2).
2. On 2027-01-02 the owner wrote: "כן, תפרסם את גרסה 0.7.0, ותמשיך עם כל השלבים". So the stages go on one after the other **without stopping for "המשך"**. Everything else in the vision still holds: both review loops, honest scores, the end-of-stage list, a short Hebrew report after every stage.
3. **Now: stage 2, the planet and time.** The order of work, tick off as it is done:
   - [x] Map data of the real past continents, with credits (`tools/planet`, `public/planet`)
   - [x] The globe: drawn in pixels, turned by a finger, changing with time, zoom from the whole Earth to a place
   - [x] The timeline: eras, famous events, jumps, climate, oxygen, "איפה זה היום"
   - [x] The existing valley becomes one place among others (Cretaceous)
   - [x] Ice Age (the upper Rhine valley, 35 thousand years ago): mammoth, bison, giant deer, woolly rhino, cave lion
   - [ ] Jurassic (land, same engine: a realm of its own in `src/valley/realms.ts`, `UNIT` below 1 for giants)
   - [ ] Devonian, Cambrian and Ediacaran (water), first cells (under a microscope)
   - [ ] Reviews, publishing, report

## The owner, and how to talk
- Does not write code, has only a phone (Samsung Galaxy A35, Android 16). Never ask them to run commands. Simple, short, gender-neutral Hebrew. Code and comments in English, all app text Hebrew, correct RTL.
- Never say something works or is beautiful without having looked at it.
- Earlier screenshots they mentioned never arrived.

## Decisions
| Decision | Why |
|---|---|
| Plan for stage 1 approved ("1/2 תעשה את שניהם לפי ההמלצה שלך, מאשר") | Both holdings of the phone, portrait and landscape; real hunting with death and a little blood, nothing shocking |
| Each species is sculpted by hand as one 3D body with bones (`tools/sculpt`), posed live and settled into pixels every frame | One designed body, right from every side; smooth turning, feet that stay on their spot |
| Pictures hold direction of the surface, tone and material, not colours | The sun, shade, lightning and night light the same picture; a mirrored animal is still lit from the right side |
| Own small WebGL2 renderer, 1 art pixel = 3 screen pixels on the A35, palette of 8 tones per material | Crisp pixels, planned colours |
| Two distances: 13 px and 26 px per metre | Triceratops is ~105 and ~210 px long, always whole pixels |
| Facts are checked first and written in `docs/facts/` | Unsure things are marked משוער |
| The giant pterosaur (Quetzalcoatlus) is known from Texas, not from this valley | If it is shown, mark it משוער and tell the owner |
| No grass in the valley | None was found with certainty in that flora |
| New worlds live in a database of their own (`living-world-2`) | If an update is taken back, the old version still opens its own worlds |
| Time on the ruler runs from right (the beginning) to left (today) | Like a Hebrew line |
| Every visited place waits exactly as it was left | Saves stay simple, nobody dies while we look away |
| Keep: `android/` shell, signing key, updates, saves, workflow | The good part of the old app |

## Code map
**Bodies** `tools/sculpt/` (C++, offline): one file per species (`triceratops.h`, `rex.h`, `edmo.h`, `anky.h`, `quetz.h`) makes `public/art/<id>.body`, a skinned mesh with materials and bones; `flora.h` + `bake.cpp` make the plant, ground and cloud sheets. Build lines stand at the top of each tool.
`src/gfx/`: `palette.ts` (materials, 8 tones, sky, storm), `body.ts` (poses a mesh and settles it into art pixels every frame), `gl.ts`, `shaders.ts`, `m34.ts`.
`src/beast/`: `gait.ts` (planted feet), `rig.ts`, `body.ts` (Frame: what a body does now), one file per species, `kinds.ts`. Look at them with `beasts.html` and `tools/beasts.cjs`.
**The valley** `src/valley/`: `land.ts` (ground, bank, plants), `way.ts` (way finding), `life.ts` (State = plain data that is saved; movement, senses, blows, flying, being led), `minds.ts` (what each kind wants, and the reason in Hebrew), `evening.ts` (an evening lasts 600 s, then 4-8 months pass: births, growth, deaths, comings), `powers.ts` (ten powers, `Memory` = undo), `view.ts` (drawing, touching), `load.ts`, `names.ts`. `valley.html` + `main.ts`: the valley alone, for the tools.
**More places** `src/valley/realms.ts`: one recipe for each place (who lives there, plants, first herds, texts, rain or snow). The engine counts in *steps*; `UNIT` in `src/beast/species.ts` says how many steps are in a metre, so small or giant animals fill the picture and no rule has to change. What a kind does is data in `NATURE` (`src/valley/beast.ts`): hunts, flies, guards in a line or alone. Art of each place in its own folder (`public/art/steppe`), loaded by `Studio` (`load.ts`) when first needed. Colours: `PAINTS` in `palette.ts`. Stories of each place: `src/story/books.ts` (the first valley's lines without those that name its things, plus `words-ice.ts`). `State.realm` says which place a save is (missing = the first valley).
**The Earth** `src/planet/`: `maps.ts` (the packed maps, where known places lay, how ground moves between two maps), `winds.ts` (a thread: deserts from winds, ice sheets), `globe.ts` (the shader), `climate.ts`, `time.ts` (eras, moments, old names, the ruler), `places.ts` (places one can go down to). `src/app/planet.ts` is the Earth on the screen. Data is made by `tools/planet/follow.py` and `bake.py` (sources in `docs/facts/earth.md`). Look with `planet.html` and `tools/planet/shot.cjs`.
**Stories** `src/story/`: `words.ts` (every sentence; `{m|f}` = the hero, `<m|f>` = the other one, `%N %O %M`), `teller.ts` (turns deeds into chapters; the same deeds always give the same words).
**App** `src/app/`: `main.ts` (start, saves, worlds, settings, updates), `play.ts` (camera, touch, cards, joystick, powers, story sheets), `screen.ts` (sheets and notices), `save.ts` (format 5: the Earth's `gaze`, `at` = the place we are in or '', and `places`), `store.ts` (database `living-world-2`), `archive.ts` (database `living-world`, the worlds of 0.1-0.6: never written over, version stays 1), `native.ts`, `updates.ts`. `src/ui/`: pixel buttons, icons, style. `src/text/`: typeface, `facts.ts` (real facts on the cards).
**Checks**: `npx vitest run` (parts: save text, life, story); `node tools/e2e.cjs <dir> 4180 play` and `... 4181 shell` (built page with a stand-in phone); `tools/apk-test.mjs` (real APK on GitHub's virtual phone); `tools/trace.sh [seeds] [minutes]` (stuck, sliding, overlaps); `tools/life-stories.ts` (reads out stories). With `npx vite --port 5173`: `tools/valley-shot.cjs`, `tools/valley-film.cjs`, `tools/phone.cjs out script.cjs` (drives the whole app; `?test&still&seed=name` stops its clock).

## Rules that must not be broken
- An update never deletes or breaks a world. Worlds live at `https://appassets.androidplatform.net/` under the id `app.livingworld`: never change either. `tests/saves/` holds real saves of every format: never delete one.
- A new native command: raise `API` in `android/app/build.gradle.kts` and `NEEDS` in `src/changelog.ts` together.
- New release: entry on top of `RELEASES` in `src/changelog.ts`, same version in `package.json` and `package-lock.json`.
- `.github/workflows/publish.yml` publishes only from `main`. Never rename or recreate it: its run number is the versionCode.
- The signing key is in the repository with its passwords, by the owner's decision. Losing it means no update could be installed.
- Shaders, learned on the virtual phone (the `phone` job): (1) never ask a local list at a place known only while running (`vote[m]`): its graphics crashed until the settling shader was rewritten with plain numbers. (2) Never use `textureSize`: it answered wrongly there and the whole valley was black; proven by putting it back alone. Pass sizes as uniforms. (3) Never read a picture outside its edges. "The app runs" says nothing about the picture: `tools/apk-test.mjs` checks that the valley and the animals are really drawn. Look at its screenshots (artifact `shots`) too.
- Never invent a species. Nothing below 8 is accepted in the reviews (`docs/art/reviews.md`).

## Status
| Stage 1 | |
|---|---|
| Five species, sculpted one by one | done |
| Behaviour: herds, guards, hunt, line of horns, flight, flying, rest, young | done |
| Joystick, ten powers, undo | done |
| Evenings and months, life stories | done, samples in `docs/writing/` |
| The valley inside the app, old worlds in the archive, old code removed | done |
| Published | merged on 2027-01-02, the owner said yes |

Pictures: `docs/art/`. Scores: `docs/art/reviews.md`.

### Known problems and limits
- Speed on the real phone is not measured. Settings shows pictures per second.
- The virtual phone on GitHub sometimes dies ("device not found"); the workflow tries once more by itself. It died twice in a row in the release run of 0.7.0 on code that had just passed, and passed when run again; the cause is not known. The test now prints its memory and keeps its crash files in `shots`. If it dies twice, suspect our drawing: serve `dist/` to its Chrome with single WebGL commands switched off, a few variants at once, let the page send back `canvas.toDataURL()`, and look at the pictures (an example is in the git history: `tools/probe`, commit 76426e7).
- Android's word that the app was left can come seconds late (6.7 s measured on the virtual phone, and no `blur` at all). So the world is saved about every 10 s, and at once when the distance or the followed animal changes.
- No sound yet. Courting is not shown. Only evenings: no full day and night.
- The evening a pterosaur lands beside a conifer, a wing can brush the trunk.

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
