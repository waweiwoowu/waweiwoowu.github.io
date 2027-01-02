// Makes site/adventopia/walks.json: three walks from a metro station, with the map around them, for Adventopia's page.
//
//   node scripts/walks.mjs http://127.0.0.1:5055
//
// The address is that of OSRM, the route planner, on the map that Adventopia itself measures with. Its places/build.py
// puts that in its .cache. So the minutes are the bot's own, and the two agree. With Docker, and the folder of adventopia
// in place of …:
//
//   docker run --rm -p 127.0.0.1:5055:5000 -v …/.cache:/data:ro ghcr.io/project-osrm/osrm-backend:v26.11.0-debian osrm-routed --algorithm mld /data/taiwan.osrm
import {writeFileSync} from 'node:fs';

const router = process.argv[2];
if (!router) throw new Error('Give the address of OSRM, as it says at the top of this file');

/** Where each walk begins and ends, as Adventopia has it, and the names on its map: what it is, where, how far from there
    the text stands and which end of it, and both languages. */
const WALKS = [
  {id: 'muzha', from: [24.9982458, 121.5731834], to: [24.9959573, 121.5762884], names: [
    ['end', 'from', -30, 4, 'end', '木柵站', 'Muzha'],
    ['end', 'to', 34, 30, 'start', '貓空纜車', 'Gondola'],
    ['water', [24.99475, 121.5733], 0, 0, 'start', '景美溪', 'Jingmei River'],
    ['way', [24.99165, 121.5722], 0, 62, 'middle', '萬壽橋', 'Wanshou Bridge'],
  ]},
  {id: 'gongguan', from: [25.0149166, 121.534264], to: [25.01073, 121.53225], names: [
    ['end', 'from', -30, 4, 'end', '公館站', 'Gongguan'],
    ['end', 'to', 0, 72, 'middle', '寶藏巖', 'Treasure Hill'],
    ['peak', [25.011, 121.53368], 0, 0, 'middle', '小觀音山', 'Guanyin Hill'],
  ]},
  {id: 'danjin', from: [25.1693035, 121.4608263], to: [25.16879, 121.46148], names: [
    ['end', 'from', 32, -14, 'start', '淡金鄧公站', 'Danjin Denggong'],
    ['end', 'to', 34, 30, 'start', '櫻花大道', 'Cherry trees'],
  ]},
];
/** The size of a map in its own units. A phone shows only the square in the middle, so the whole walk is in there. */
const [WIDE, HIGH] = [1600, 1000];
const DEGREE = 6_371_000 * Math.PI / 180;

const json = async (url, options) => {
  const answer = await fetch(url, {signal: AbortSignal.timeout(90_000), headers: {'User-Agent': 'walks-script/1.0'}, ...options});
  if (!answer.ok) throw new Error(`${url} answers ${answer.status}`);
  return answer.json();
};

/** Leaves out the points that are less than `far` away from the line without them. */
function simple(points, far = 1.2) {
  if (points.length < 3) return points;
  const [[ax, ay], [bx, by]] = [points[0], points.at(-1)];
  const long = Math.hypot(bx - ax, by - ay);
  const off = points.map(([x, y]) => (long ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long : Math.hypot(x - ax, y - ay)));
  const most = off.indexOf(Math.max(...off));
  return off[most] > far ? [...simple(points.slice(0, most + 1), far).slice(0, -1), ...simple(points.slice(most), far)] : [points[0], points.at(-1)];
}

/** What of an area is on the map, and a little beyond, so that its edge doesn't show. */
function cut(ring) {
  for (const [axis, edge, sign] of [[0, -20, 1], [0, WIDE + 20, -1], [1, -20, 1], [1, HIGH + 20, -1]]) {
    const within = (point) => (point[axis] - edge) * sign >= 0;
    ring = ring.flatMap((point, i) => {
      const last = ring.at(i - 1);
      const share = (edge - last[axis]) / (point[axis] - last[axis]);
      const meets = within(point) === within(last) ? [] : [[last[0] + share * (point[0] - last[0]), last[1] + share * (point[1] - last[1])]];
      return within(point) ? [...meets, point] : meets;
    });
  }
  return ring;
}

/** The parts of a line that are on the map. */
function parts(points) {
  const near = ([x, y]) => x > -40 && x < WIDE + 40 && y > -40 && y < HIGH + 40;
  const found = [[]];
  points.forEach((point, i) => {
    if (near(point) || (points[i - 1] && near(points[i - 1])) || (points[i + 1] && near(points[i + 1]))) found.at(-1).push(point);
    else if (found.at(-1).length) found.push([]);
  });
  return found.filter((part) => part.length > 1);
}

/** The ways around a big area come in pieces. This puts them together. */
function rings(pieces) {
  const found = [];
  const left = pieces.map((piece) => [...piece]);
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (left.length) {
    const ring = left.pop();
    for (let i; !same(ring[0], ring.at(-1)) && (i = left.findIndex((one) => same(one[0], ring.at(-1)) || same(one.at(-1), ring.at(-1)))) >= 0;) {
      const [next] = left.splice(i, 1);
      ring.push(...(same(next[0], ring.at(-1)) ? next : next.reverse()).slice(1));
    }
    if (ring.length > 3) found.push(ring);
  }
  return found;
}

const size = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => sum + ring.at(i - 1)[0] * y - x * ring.at(i - 1)[1], 0)) / 2;

/** As the path of an SVG, in whole units: each step from the last point, which is shorter. */
function path(points, close = false) {
  const [first, ...rest] = points.map((point) => point.map(Math.round));
  let at = first;
  const steps = [];
  for (const point of rest) {
    const [x, y] = [point[0] - at[0], point[1] - at[1]];
    if (x || y) steps.push(`${x}${y < 0 ? '' : ' '}${y}`);
    at = point;
  }
  return steps.length ? `M${first.join(' ')}l${steps.join(' ')}${close ? 'z' : ''}` : '';
}

/** On which layer something is drawn, by its tags on the map. */
function layer({highway, waterway, natural, leisure, landuse, building, railway, tunnel, area}, closed) {
  if (closed && (natural === 'water' || waterway === 'riverbank')) return 'water';
  if (closed && (/^(wood|scrub|grassland)$/.test(natural) || /^(park|garden|nature_reserve)$/.test(leisure) || /^(forest|grass|recreation_ground)$/.test(landuse))) return 'green';
  if (closed && building) return 'building';
  if (/^(rail|subway|light_rail)$/.test(railway) && tunnel !== 'yes') return 'rail';
  if (/^(river|stream|canal)$/.test(waterway) && tunnel !== 'yes') return 'stream';
  if (!highway || area === 'yes' || tunnel === 'yes' || /^(construction|proposed|corridor|platform)$/.test(highway)) return undefined;
  if (/^(motorway|trunk|primary|secondary)/.test(highway)) return 'main';
  return /^(footway|path|steps|track|cycleway|pedestrian|bridleway)$/.test(highway) ? 'foot' : 'road';
}

const walks = [];
for (const {id, from, to, names} of WALKS) {
  const answer = await json(`${router}/route/v1/foot/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`);
  const [route] = answer.routes;
  const way = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
  const shrink = Math.cos(from[0] * Math.PI / 180);
  const metres = ([lat, lon]) => [lon * DEGREE * shrink, -lat * DEGREE];
  const all = [...way, from, to].map(metres);
  const [xs, ys] = [0, 1].map((axis) => all.map((point) => point[axis]));
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Some room around the walk, for the names.
  const unit = Math.max(right - left, bottom - top) * 1.3 / HIGH;
  const [x0, y0] = [(left + right) / 2 - unit * WIDE / 2, (top + bottom) / 2 - unit * HIGH / 2];
  const at = (place) => { const [x, y] = metres(place); return [(x - x0) / unit, (y - y0) / unit]; };
  const box = [-(y0 + unit * HIGH), x0 / shrink, -y0, (x0 + unit * WIDE) / shrink].map((one) => (one / DEGREE).toFixed(5)).join();

  const ask = `[out:json][timeout:60][bbox:${box}];(way[highway];way[waterway];way[natural];way[leisure];way[landuse];way[building];way[railway];relation[type=multipolygon][~"^(natural|leisure|landuse|waterway|building)$"~"."];node[natural=peak];);out geom;`;
  const around = await json('https://overpass-api.de/api/interpreter', {method: 'POST', body: new URLSearchParams({data: ask})});
  if (process.argv.includes('--names')) {
    const names = new Map(around.elements.filter(({tags}) => tags?.name && !tags.building).map(({tags, type, lat, lon, bounds}) => [tags.name, `${tags.natural ?? tags.waterway ?? tags.highway ?? tags.leisure ?? tags.railway ?? type} ${tags.bridge ? 'bridge ' : ''}${tags['name:en'] ?? ''} ${(lat ?? (bounds.minlat + bounds.maxlat) / 2).toFixed(5)}, ${(lon ?? (bounds.minlon + bounds.maxlon) / 2).toFixed(5)}`]));
    console.log(id, [...names].map(([name, more]) => `${name}: ${more}`).join('\n  '));
  }
  const layers = {green: '', water: '', stream: '', building: '', foot: '', road: '', main: '', rail: ''};
  for (const {type, tags = {}, geometry, members = []} of around.elements) {
    if (type === 'node') continue;
    const points = (list) => list.filter(Boolean).map(({lat, lon}) => [lat, lon]);
    const areas = type === 'relation' ? ['outer', 'inner'].flatMap((role) => rings(members.filter((one) => one.geometry && (one.role || 'outer') === role).map((one) => points(one.geometry)))) : [points(geometry)];
    const closed = type === 'relation' || (areas[0].length > 3 && areas[0][0].join() === areas[0].at(-1).join());
    const on = layer(tags, closed);
    if (!on) continue;
    if (/^(green|water|building)$/.test(on)) {
      // A hole in an area stands in the same path, and the styles fill by even and odd.
      layers[on] += areas.map((ring) => cut(ring.slice(0, -1).map(at))).filter((ring) => ring.length > 2 && size(ring) > 60).map((ring) => path(simple([...ring, ring[0]]).slice(0, -1), true)).join('');
    } else layers[on] += parts(areas[0].map(at)).map((part) => path(simple(part))).join('');
  }
  const straight = 2 * 6_371_000 * Math.asin(Math.hypot(Math.sin((to[0] - from[0]) * Math.PI / 360), shrink * Math.sin((to[1] - from[1]) * Math.PI / 360)));
  walks.push({
    id, straight: Math.round(straight), metres: Math.round(route.distance), minutes: Math.round(route.duration / 60), unit: +unit.toFixed(3),
    from: at(from).map(Math.round), to: at(to).map(Math.round), way: path(simple(way.map(at), 0.8)),
    names: names.map(([kind, where, right, down, side, zh, en]) => {
      const [x, y] = at({from, to}[where] ?? where);
      return {kind, x: Math.round(x + right), y: Math.round(y + down), side, zh, en};
    }),
    layers,
  });
  console.log(`${id}: ${walks.at(-1).straight} m in a straight line, ${walks.at(-1).metres} m and ${walks.at(-1).minutes} minutes on foot, ${Math.round(JSON.stringify(walks.at(-1)).length / 1000)} kB`);
}
writeFileSync(new URL('../site/adventopia/walks.json', import.meta.url), `${JSON.stringify({licence: 'https://opendatacommons.org/licenses/odbl/1-0/', walks})}\n`);
