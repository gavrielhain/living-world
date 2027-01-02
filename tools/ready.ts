// Makes the world that is ready to be met: node X.mjs <file.world> <index of people | list> <out.world> [years]
import { readFileSync, writeFileSync } from 'node:fs';
import { newView, packWorld, unpackWorld, upgradeSave, type SaveData } from '../src/app/save';
import { Reporter } from '../src/sim/report';
import { World } from '../src/sim/world';
import { newSaga } from '../src/text/saga/teller';
const [file, which, out, years = '3'] = process.argv.slice(2);
const q = await unpackWorld(new Blob([readFileSync(file!)])), save = upgradeSave(q.save) as SaveData, w = new World(save.world, q.terrain), rep = new Reporter(w), live = w.state.folk.list.filter((p) => p.gone < 0);
if (which === 'list') live.forEach((p, i) => { const v = w.folk.main(p), k = rep.kin(p.species)!; console.log(i, p.name, k.many, k.plan, rep.spot(v.cell).env, v.size, v.cell, Object.keys(p.skills).length, rep.residents(v.cell).length); });
else {
  const p = live[Number(which)]!, v = w.folk.main(p), at = rep.spot(v.cell);
  w.age(80); w.state.folk.watch = v.cell;
  for (let d = 0; d < Number(years) * 365; d++) { w.advance(1440); w.folk.drain(); }
  // the village is opened in the morning
  const data: SaveData = { ...save, world: w.state, view: { ...newView(), z: 3, lat: at.lat, lon: at.lon, spot: v.cell }, paused: false, places: save.places, saga: newSaga(), chronicle: [], speed: 0, friends: [] };
  const meta = { ...q.meta, name: `הכפר ${v.name}`, created: 0, played: 0 };
  writeFileSync(out!, Buffer.from(await (await packWorld(meta, q.terrain, data)).arrayBuffer()));
  console.log(meta.name, at.env, p.persons.length, p.secrets.length, p.rumours?.length, readFileSync(out!).length);
}
