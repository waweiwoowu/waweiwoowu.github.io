// Fetches what a visitor can draw into site/stations.json: Adventopia's stations that are worth a trip, with the places
// near them, as they are there right now. GitHub does this for each publishing, so a place that has closed goes here too.
import {writeFileSync} from 'node:fs';
import {LINES} from '../site/station.js';

const REPO = 'https://github.com/waweiwoowu/adventopia';
const answer = await fetch(`${REPO}/raw/main/src/adventopia/places.json`, {signal: AbortSignal.timeout(30_000)});
if (!answer.ok) throw new Error(`Adventopia's places answer ${answer.status}`);
const all = await answer.json();

// Adventopia's own rule, in its places.py: one place with 3 stars, or two with 2.
const stars = new Map(all.places.map((place) => [place.id, place.stars]));
const worth = all.stations.filter(({walks}) => walks.reduce((sum, [id]) => sum + stars.get(id) - 1, 0) >= 2);
const near = new Set(worth.flatMap(({walks}) => walks.map(([id]) => id)));
const places = all.places.filter(({id}) => near.has(id));
const number = new Map(places.map(({id}, i) => [id, i]));
const data = {
  made: all.made,
  licence: 'https://opendatacommons.org/licenses/odbl/1-0/',
  sources: `${REPO}/blob/main/docs/data.md#sources-and-licences`,
  stations: worth.map(({name, english, codes, walks}) => ({name, english, codes, walks: walks.map(([id, minutes]) => [number.get(id), minutes])})),
  places: places.map(({name, english, kind, stars, town}) => ({name, english, kind, stars, town})),
};

// Rather no new stations than wrong ones: the workflow then stops, and the page that is online stays.
const wrong = [];
if (data.stations.length < 50) wrong.push(`only ${data.stations.length} stations`);
if (!/^\d{4}-\d\d-\d\d$/.test(data.made)) wrong.push(`made on "${data.made}"`);
for (const {name, english, codes, walks} of data.stations) {
  if (!name || !english || !codes.length) wrong.push(`a station without a name or a code: ${name} ${english}`);
  for (const code of codes) if (!LINES[code.replace(/\d.*/, '')]) wrong.push(`${name} is on a line that site/station.js doesn't know: ${code}`);
  for (const [place, minutes] of walks) if (!data.places[place] || !(minutes > 0 && minutes <= 15)) wrong.push(`${name} has a walk of ${minutes} minutes to place ${place}`);
}
for (const {name, english, kind, stars, town} of data.places) if (![name, english, kind, stars, town].every(Boolean)) wrong.push(`something is missing at ${name || english}`);
if (wrong.length) throw new Error(`Adventopia's data isn't as expected:\n${wrong.join('\n')}`);

const text = `${JSON.stringify(data)}\n`;
writeFileSync(new URL('../site/stations.json', import.meta.url), text);
console.log(`${data.stations.length} stations with ${data.places.length} places, of ${data.made}, ${Math.round(text.length / 1000)} kB`);
