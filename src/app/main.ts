import '../ui/style.css';
import { RELEASES, VERSION } from '../changelog';
import { sinceText } from '../text/hebrew';
import { button, el, heading, icon, installFrames, text, Text, toggle } from '../ui/kit';
import type { IconName } from '../ui/icons';
import { Life } from '../valley/life';
import { GL } from '../gfx/gl';
import { Maps } from '../planet/maps';
import { PLACES, type Place } from '../planet/places';
import { measure, Studio } from '../valley/load';
import { Archive, type OldMeta } from './archive';
import { ask, haptic, hello, inApp, on, say, type Insets } from './native';
import { Planet } from './planet';
import { Play } from './play';
import { FIRST, FORMAT, KIND, OLD_KIND, packWorld, unpackJson, upgradeSave, type SaveData, type Spot, type WorldMeta } from './save';
import { closeSheet, confirmSheet, fit, hush, openName, openSheet, screen, toast, ui } from './screen';
import { Store } from './store';
import { allowInstall, BUILD, failed, findUpdates, repair, started, updateApp, updateWorld, type Updates } from './updates';
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T, canvas = $<HTMLCanvasElement>('view'), query = new URLSearchParams(location.search);
const prefs = { get: (k: string): string | null => { try { return localStorage.getItem(`lw.${k}`); } catch { return null; } }, set: (k: string, v: string): void => { try { localStorage.setItem(`lw.${k}`, v); } catch { /* full or private */ } } };
let studio: Studio, play: Play | undefined, planet: Planet | undefined, /** the place we are in, or '' above the Earth */ at = '', /** every place of the open world that was visited */ spots: Record<string, Spot> = {}, store: Store | undefined, archive: Archive | undefined, meta: WorldMeta | undefined, saving: Promise<void> = Promise.resolve(), lastSaved = 0, savedView = '', updating = false, battery = prefs.get('battery') === '1';
const broken = (): boolean => !!document.querySelector('.veil');

// ---- saving
const snapshot = (): SaveData => { if (at) spots[at] = { state: play!.life.pack(), look: play!.look }; return { format: FORMAT, app: VERSION, savedAt: Date.now(), gaze: planet!.gaze, at, places: { ...spots } }; };
const view0 = (): string => (!play || !planet ? '' : at ? `${at} ${play.look.near} ${play.look.who}` : `${planet.gaze.track}`);
function saveNow(): Promise<void> {
  if (!store || !meta || !play) return saving; const id = meta.id, data = snapshot(); savedView = view0(); lastSaved = Date.now(); saving = saving.catch(() => {}).then(async () => { await store!.save(id, data); lastSaved = Date.now(); });
  saving.catch((e) => { console.error('save failed', e); toast('השמירה נכשלה. ייתכן שאין מקום פנוי בטלפון.'); }); return saving;
}

// ---- worlds
const NAMES = ['ערפל', 'גחלת', 'אדווה', 'בזלת', 'שחק', 'ענבר', 'צדף', 'אגם', 'סהר', 'להבה', 'מעיין', 'אופק', 'גביש', 'דמדומים', 'סערה', 'אלון', 'שפירית', 'ברוש', 'שרך', 'חולות'];
const randomName = (): string => `${NAMES[Math.floor(Math.random() * NAMES.length)]} ${Math.floor(Math.random() * 900) + 100}`;
const seedOf = (t: string): number => { let h = 2166136261; for (const c of t.trim()) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return (h >>> 0) % 1000003; };
function veil(title: string): { line: Text; fill: HTMLElement; done: () => void } { const line = new Text(title, 'body', screen.text, true), fill = el('div'), v = el('div', 'veil', text('עולם חי', 'title'), line.el, el('div', 'meter', fill)); ui.append(v); return { line, fill, done: () => v.remove() }; }
function enter(m: WorldMeta, save: SaveData): void { meta = m; prefs.set('valley', m.id); spots = { ...save.places }; at = ''; play!.show(false); planet!.show(save.gaze); if (save.at) { const p = PLACES.find((q) => q.id === save.at); if (p) land(p, false); } }
/** Goes into a place: the one that was left there, or a new one. */
function land(p: Place, fresh = true): void {
  const was = spots[p.id], life = was ? new Life(was.state) : Life.begin(seedOf(`${meta!.name}${p.id === 'hell' ? '' : p.id}`), p.id); planet!.hide(); hush(); at = p.id; play!.memory.clear(); play!.pace(1); play!.show(true); play!.enter(life, was?.look); play!.clear(fresh); if (was) return; const h = life.get(life.s.hero); if (!h) return; play!.go(h.id); void saveNow();
  setTimeout(() => { if (at === p.id) toast(`${h.name} ${h.male ? 'הוא הקטן' : 'היא הקטנה'} ביותר בעדר. מכאן מתחיל הסיפור.`, { label: h.male ? 'להכיר אותו' : 'להכיר אותה', onTap: () => play!.beastSheet(h.id) }, 9000); }, 1400);
}
/** Back up, through the clouds. The place waits exactly as it was. */
function rise(): void { const p = PLACES.find((q) => q.id === at); if (!p) return; void saveNow().catch(() => {}); spots[at] = { state: play!.life.pack(), look: play!.look }; closeSheet(); play!.show(false); at = ''; planet!.rise(p); void saveNow().catch(() => {}); }
async function createWorld(name: string): Promise<void> {
  await saveNow().catch(() => {}); const m: WorldMeta = { id: `v${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, name, created: Date.now(), played: Date.now() }; enter(m, { format: FORMAT, app: VERSION, savedAt: Date.now(), gaze: { ...FIRST }, at: '', places: {} }); if (store) await store.addWorld(m, snapshot());
  setTimeout(() => { if (!at && !planet!.falling && meta?.id === m.id) toast('זה כדור הארץ לפני 67 מיליון שנה. אפשר לסובב אותו, לנסוע בזמן, או לרדת אל המקומות המסומנים.', undefined, 9000); }, 900);
}
async function openWorld(m: WorldMeta): Promise<void> { const { save, skipped } = await store!.load(m.id); if (save.at) await studio.need(save.at); enter(m, save); if (skipped) toast('השמירה האחרונה לא נקראה, אז חזרתי לזו שלפניה. הישנה נשמרה בצד.'); }
const base64 = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1]!); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** Writes a file through the phone's own file chooser. */
async function writeFile(name: string, make: () => Promise<Blob>): Promise<void> {
  try { const blob = await make(), file = `olam-hai-${name.replace(/[^\wא-ת]+/g, '-')}.world`; if (inApp) { const r = await ask<{ saved: boolean; cancelled: boolean }>('export', { name: file, data: await base64(blob) }); if (!r.cancelled) toast(r.saved ? `הגיבוי של "${name}" נשמר.` : 'הגיבוי לא הצליח. העולם עצמו לא נפגע.'); return; } const a = el('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('קובץ הגיבוי ירד לתיקיית ההורדות.'); } catch (e) { console.error(e); toast('הגיבוי לא הצליח. העולם עצמו לא נפגע.'); }
}
const exportWorld = (m: WorldMeta): Promise<void> => writeFile(m.name, async () => { if (m.id === meta?.id) await saveNow(); return packWorld(m, (await store!.load(m.id)).save); });
async function importWorld(f: Blob): Promise<void> {
  try { const o = await unpackJson(f); if (o.kind === OLD_KIND) { const m = await archive!.add(o); closeSheet(); toast(`"${m.name}" חזר הביתה, אל הארכיון.`, { label: 'לארכיון', onTap: () => void archiveSheet() }); return; }
    if (o.kind !== KIND) throw new Error('not a world'); const save = upgradeSave(o.save), m: WorldMeta = { ...(o.meta as WorldMeta), id: `v${Date.now().toString(36)}i`, played: Date.now() }; await saveNow().catch(() => {}); await store!.addWorld(m, { ...save, savedAt: Date.now() }); closeSheet(); await openWorld(m); toast(`"${m.name}" חזר הביתה.`); } catch (e) { console.error(e); toast('הקובץ הזה לא נראה כמו גיבוי של עולם.'); }
}
async function removeWorld(m: WorldMeta): Promise<void> { const here = m.id === meta?.id; if (here) { meta = undefined; await saving.catch(() => {}); } await store!.remove(m.id); if (here) { const next = (await store!.worlds())[0]; if (next) await openWorld(next); else await createWorld(randomName()); } void worldsSheet(); }
async function worldsSheet(): Promise<void> {
  const list = store ? await store.worlds() : [], old = archive ? await archive.worlds().catch(() => []) : [], w = screen.text, input = el('input', 'field'); input.placeholder = 'שם לעולם (אותו שם, אותה התחלה)'; input.maxLength = 24; input.setAttribute('aria-label', 'שם העולם'); const file = el('input'); file.type = 'file'; file.hidden = true; file.onchange = () => { const f = file.files?.[0]; if (f) void importWorld(f); };
  const items = list.map((m) => { const here = m.id === meta?.id, row = el('div', 'row'); if (!here) row.append(button({ label: 'פתח', hot: true, onTap: () => { closeSheet(); void saveNow().catch(() => {}).then(() => openWorld(m)).catch((e) => { console.error(e); toast('לא הצלחתי לפתוח את העולם. הוא לא נמחק.'); }); } })); row.append(button({ icon: 'out', label: 'גיבוי', aria: 'ייצוא לקובץ', onTap: () => void exportWorld(m) }), button({ icon: 'trash', ramp: 'coral', aria: 'מחיקה', onTap: () => confirmSheet('למחוק את העולם?', `"${m.name}" יימחק לתמיד, עם כל מה שקרה בו. אי אפשר לבטל.`, 'כן, למחוק', () => void removeWorld(m)) })); return el('div', `item${here ? ' now' : ''}`, text(m.name, here ? 'title' : 'body', w - 14), text(here ? 'העולם הפתוח עכשיו' : `ביקור אחרון: ${sinceText(Date.now() - m.played)}`, 'soft', w - 14), row); });
  openSheet('worlds', 'העולמות שלי', [...items, el('div', 'rule'), heading('star', 'עולם חדש'), input, el('div', 'row', button({ label: 'צור עולם', hot: true, onTap: () => { const s = input.value.trim() || randomName(); input.blur(); closeSheet(); void createWorld(s); } }), button({ icon: 'dice', aria: 'שם אקראי', onTap: () => { input.value = randomName(); } }), button({ icon: 'in', label: 'ייבוא', onTap: () => file.click() })), file, ...(old.length ? [el('div', 'rule'), heading('worlds', 'ארכיון'), text(old.length === 1 ? 'עולם אחד מהגרסאות הקודמות שמור כאן.' : `${old.length} עולמות מהגרסאות הקודמות שמורים כאן.`, 'soft', w), button({ label: 'לארכיון', onTap: () => void archiveSheet() })] : [])]);
}
async function archiveSheet(): Promise<void> { const old = await archive!.worlds(), w = screen.text, item = (m: OldMeta): HTMLElement => el('div', 'item', text(m.name, 'body', w - 14), text(`ביקור אחרון: ${sinceText(Date.now() - m.played)}`, 'soft', w - 14), el('div', 'row', button({ icon: 'out', label: 'גיבוי', aria: 'ייצוא לקובץ', onTap: () => void writeFile(m.name, () => archive!.pack(m.id)) }))); openSheet('archive', 'ארכיון העולמות', [text('אלה העולמות מלפני שעולם חי עבר לכדור הארץ האמיתי. הם לא מתאימים לגרסה הזאת, ולכן אי אפשר להיכנס אליהם, אבל שום דבר מהם לא נמחק. אפשר לשמור כל אחד לקובץ.', 'body', w), ...old.map(item), button({ label: 'חזרה', onTap: () => void worldsSheet() })]); }

// ---- settings
const named = (face: IconName, t: string): HTMLElement => el('div', 'heading', icon(face), text(t));
function settingsSheet(): void {
  const w = screen.text, flip = (face: IconName, label: string, info: string, now: boolean, act: () => void): HTMLElement => el('div', 'row apart', el('div', '', named(face, label), text(info, 'soft', w - 50)), toggle(label, now, () => { act(); settingsSheet(); })), fps = new Text(speedText(), 'soft', w); clearInterval(meter); meter = window.setInterval(() => (openName() === 'settings' ? fps.set(speedText()) : clearInterval(meter)), 1000);
  openSheet('settings', 'הגדרות', [button({ icon: 'worlds', label: 'העולמות שלי', onTap: () => void worldsSheet() }), el('div', 'rule'), flip('battery', 'חיסכון בסוללה', 'פחות תמונות בשנייה', battery, () => { battery = !battery; prefs.set('battery', battery ? '1' : '0'); }), fps.el, el('div', 'rule'), el('div', 'row', button({ icon: 'refresh', label: 'בדוק עדכונים', onTap: () => void checkUpdate(true) }), button({ icon: 'wrench', label: 'תיקון', onTap: () => confirmSheet('תיקון', 'התיקון מנקה קבצים ישנים של האפליקציה וטוען אותם מחדש. העולמות לא נמחקים.', 'לתקן עכשיו', () => void saveNow().catch(() => {}).then(repair)) })), el('div', 'row', button({ icon: 'news', label: 'מה חדש', onTap: () => notesSheet() }), button({ icon: 'heart', label: 'תודות', onTap: () => thanksSheet() })), text(`גרסת העולם: ${VERSION}`, 'soft'), ...(shell ? [text(`גרסת האפליקציה: ${shell}`, 'soft')] : []), text(lastSaved ? `נשמר ${sinceText(Date.now() - lastSaved)}` : 'עוד לא נשמר בביקור הזה', 'soft')]);
}
let meter = 0;
const notesSheet = (): void => { openSheet('notes', 'מה חדש', RELEASES.slice(0, 4).flatMap((r) => [text(`גרסה ${r.version}`, 'warm'), ...r.notes.map((n) => text(`· ${n}`, 'body', screen.text))])); };
const thanksSheet = (): void => { const w = screen.text; openSheet('thanks', 'תודות ומקורות', [heading('map', 'היבשות של פעם'), text('עד 540 מיליון שנה: המפות של כריסטופר סקוטיזה וניקי רייט, 2018 (PALEOMAP PaleoDEMs, רישיון CC BY 4.0). הוקטנו וצוירו מחדש.', 'body', w), text('לפני כן: המודל של קאו ואחרים, 2024, דרך השירות של GPlates (CC BY 4.0). הגבהים והחופים שם הם ניחוש שלנו.', 'body', w), heading('thermo', 'אוויר וחום'), text('סקוטיזה ואחרים 2021, מילס ואחרים 2023, טירני ואחרים 2020.', 'body', w), heading('paw', 'החיות'), text('מאגר המאובנים Paleobiology Database, ויקיפדיה, והמאמרים שנזכרים שם. כל הציורים נוצרו במיוחד לעולם חי.', 'body', w)]); };

// ---- updates
let shell = '', found: Updates = {}, checking: Promise<void> | null = null, asked = '';
const mega = (n: number): string => `${Math.max(0.1, n / 1048576).toFixed(1)} מגה`;
async function checkUpdate(loud: boolean): Promise<void> { if (!inApp) { if (loud) toast('זו תצוגה מקדימה. עדכונים יש באפליקציה.'); return; } if (updating || (checking && !loud)) return; await checking; checking = lookForUpdate(loud).finally(() => { checking = null; }); await checking; }
async function lookForUpdate(loud: boolean): Promise<void> {
  try {
    found = await findUpdates(); const w = found.world, a = found.app, W = screen.text; if (w?.bad && !a) { if (loud) toast('יש גרסה חדשה, אבל היא לא עלתה בטלפון הזה. נחכה לגרסה הבאה.'); return; } const key = w && !w.bad ? w.build : a ? a.version : ''; if (!key) { if (loud) toast('זו הגרסה החדשה ביותר.'); return; }
    if (!loud && (asked === key || (openName() && openName() !== 'update') || (at && play?.life.lead) || broken())) return; asked = key; // never in the middle of something, and only once a visit
    const keep = text('העולם יישמר ויגובה לפני העדכון, ונמשיך בדיוק מאותו רגע.', 'soft', W), row = (go: () => void): HTMLElement => el('div', 'row', button({ label: 'עדכן עכשיו', hot: true, onTap: go }), button({ label: 'אחר כך', onTap: () => closeSheet() }));
    if (w && !w.bad) { const known = new Set(RELEASES.map((r) => r.version)), fresh = w.releases.filter((r) => !known.has(r.version)), notes = fresh.length ? fresh.flatMap((r) => r.notes) : ['שיפורים ותיקונים קטנים']; openSheet('update', 'יש עדכון', [text(`גרסת עולם ${w.version} · ${mega(w.size)}`, 'warm', W), ...notes.map((n) => text(`· ${n}`, 'body', W)), keep, row(() => void updateNow('world'))]); }
    else openSheet('update', 'יש עדכון לאפליקציה', [text(`גרסת אפליקציה ${a!.version} · ${mega(a!.size)}`, 'warm', W), text('הפעם השתנה גם החלק של אנדרואיד. ההורדה כאן בפנים, ובסופה אנדרואיד יבקש אישור להתקין.', 'body', W), keep, row(() => void updateNow('app'))]); haptic('good');
  } catch (e) { console.warn(e); if (loud) toast('לא הצלחתי לבדוק. אולי אין אינטרנט כרגע.'); }
}
/** Save, copy the open world aside, and only then touch the files of the app. */
async function updateNow(kind: 'world' | 'app'): Promise<void> {
  closeSheet(); const v = veil('שומר ומגבה את העולם…'); on('progress', ({ p }) => { v.fill.style.width = `${Math.round(p * 148)}px`; if (p >= 1) v.line.set('בודק ומחליף…'); });
  try { await saveNow(); if (store && meta) await store.backup(meta.id, snapshot(), VERSION); v.line.set('מוריד את הגרסה החדשה…'); if (kind === 'world') { updating = true; await updateWorld(); return; } // the shell reloads us into the new version
    const r = await updateApp(); v.done(); if (r.permission === false) openSheet('allow', 'צריך אישור אחד', [text('אנדרואיד שואל פעם אחת אם מותר לעולם חי להתקין את העדכונים של עצמו.\n\nבמסך שייפתח מדליקים את המתג, וחוזרים לכאן.', 'body', screen.text), button({ label: 'לפתוח את ההגדרה', hot: true, onTap: () => { closeSheet(); void allowInstall().then((q) => { if (q.allowed) void updateNow('app'); else toast('בלי האישור אי אפשר להתקין. העולם ממשיך כרגיל.'); }); } })]);
  } catch (e) { console.error(e); updating = false; v.done(); haptic('bad'); toast(String(e).includes('space') ? 'אין מספיק מקום פנוי בטלפון לעדכון. העולם שמור.' : 'העדכון לא הושלם. העולם שמור, ואפשר לנסות שוב.'); }
}

// ---- living inside Android
function setInsets(i: Insets): void { ui.style.setProperty('--inT', `${i.top}px`); ui.style.setProperty('--inB', `${i.bottom}px`); ui.style.setProperty('--keys', `${i.keys}px`); }
/** The back button climbs out the way we came in, and only then leaves. */
function goBack(): void { if (updating || broken()) return; if (at) { if (!play?.back()) rise(); return; } if (planet?.back()) return; void saveNow().catch(() => {}).then(() => say('leave')); }
let wentBack = false;
async function meetShell(): Promise<void> { if (!inApp) return; on('insets', (m) => setInsets(m.insets)); on('back', goBack); on('pause', () => { void (updating ? Promise.resolve() : saveNow()).catch(() => {}).then(() => say('saved')); }); on('resume', () => void checkUpdate(false)); const h = await hello(); shell = h.app; setInsets(h.insets); wentBack = !!h.reverted; }

// ---- every frame
const gaps: number[] = []; let last = 0;
const speedText = (): string => { const g = gaps.reduce((a, b) => a + b, 0) / (gaps.length || 1); return g ? `עכשיו: ${Math.round(1000 / g)} תמונות בשנייה` : 'מודד את המהירות…'; };
function frame(now: number): void { requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const gap = now - last; if (gap < (battery ? 31 : 14)) return; last = now; if (gap < 500) gaps.push(gap); if (gaps.length > 90) gaps.shift(); const dt = Math.min(0.1, gap / 1000); if (at) { play!.step(dt); play!.view.draw(); } else { planet!.step(dt); planet!.draw(); } }

async function main(): Promise<void> {
  installFrames(document.documentElement); fit(); await meetShell(); const test = query.has('test'), [, maps] = await Promise.all([(studio = new Studio(canvas, new GL(canvas, test))).need('hell'), Maps.open()]), sky = new GL(canvas, test); play = new Play((l) => studio.view(l), canvas, Life.begin(1), { settings: settingsSheet, rise });
  planet = new Planet(() => { sky.drop(0); return { gl: sky, ...measure(canvas) }; }, canvas, maps, { settings: settingsSheet, enter: (p) => land(p), ready: (p) => { if (studio.has(p.id)) return true; studio.need(p.id).catch((e) => { console.error(e); if (planet!.turnBack()) toast('לא הצלחתי לרדת לשם. אפשר לנסות שוב.'); }); return false; } }); play.onEvening = () => void saveNow();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); void saveNow().finally(() => location.reload()); });
  try { store = await Store.open(); } catch (e) { console.error(e); toast('הטלפון לא מאפשר שמירה כרגע. אפשר לשחק, אבל העולם לא יישמר.'); } try { archive = await Archive.open(); } catch (e) { console.error(e); } void navigator.storage?.persist?.();
  const list = store ? await store.worlds() : [], lastId = prefs.get('valley'), order = [...list].sort((a, b) => Number(b.id === lastId) - Number(a.id === lastId)); let open = false;
  for (const m of order) { try { await openWorld(m); open = true; break; } catch (e) { console.error(e); if (m.id === lastId) failed('the last world did not open'); toast(`לא הצלחתי לפתוח את "${m.name}". הוא לא נמחק.`); } }
  if (!open) await createWorld(query.get('seed') ?? randomName()); if (!at) await planet.globe.load(); if (at) play.view.draw(); else planet.draw(true); last = performance.now(); if (!query.has('still')) requestAnimationFrame(frame);
  (window as unknown as { __booted: boolean }).__booted = true; $('boot').remove(); let wait = 0, size = `${innerWidth}x${innerHeight}`;
  addEventListener('resize', () => { if (document.activeElement instanceof HTMLInputElement) return; clearTimeout(wait); wait = window.setTimeout(() => { const s = `${innerWidth}x${innerHeight}`; if (s === size) return; size = s; if (at) { play!.turned(); play!.view.draw(); } else { planet!.turned(); planet!.draw(true); } }, 180); }); // the keyboard also resizes, and that is not a turn
  const seen = prefs.get('version'), old = archive ? (await archive.worlds().catch(() => [])).length : 0; if (seen && seen !== BUILD) { if (old && !list.length) openSheet('notes', 'עולם חדש לגמרי', [text('עולם חי הוא מעכשיו כדור הארץ האמיתי, עם חיות שבאמת חיו. מתחילים בעמק אחד, בסוף תור הקרטיקון.', 'body', screen.text), text('העולמות הקודמים לא נמחקו. הם בארכיון, בתוך "העולמות שלי".', 'body', screen.text), button({ label: 'אל העמק', hot: true, onTap: () => closeSheet() })]); else toast(`עודכן לגרסה ${VERSION}. העולם ממשיך מאותו רגע.`); } prefs.set('version', BUILD);
  setInterval(() => { if (Date.now() - lastSaved > 10000 || view0() !== savedView) void saveNow(); }, 1000); // often, and at once when the distance or the animal we follow changes: on a slow phone Android's word that we left comes seconds too late
  if (!inApp) { document.addEventListener('visibilitychange', () => { if (document.hidden) void saveNow(); }); addEventListener('pagehide', () => void saveNow()); } // in the app the shell tells us when to save
  if (wentBack) setTimeout(() => toast('הגרסה החדשה לא הצליחה לעלות, אז חזרנו לקודמת. העולם לא נפגע.', undefined, 12000), 800); started(); setTimeout(() => void checkUpdate(false), 2500);
}
// a small handle for the automatic tests
Object.assign(window, { lw: { get play() { return play; }, get planet() { return planet; }, get at() { return at; }, rise, place: (id: string) => PLACES.find((p) => p.id === id), land: async (id: string) => { await studio.need(id); land(PLACES.find((p) => p.id === id)!); }, get life() { return play?.life; }, get view() { return play?.view; }, get meta() { return meta; }, gaps, saveNow, importWorld, openWorld, createWorld, archiveSheet, worldsSheet, settingsSheet } });
main().catch((e) => { console.error(e); window.dispatchEvent(new ErrorEvent('error', { message: String(e) })); });
