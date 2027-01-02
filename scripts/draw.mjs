// Draws the five pictures in front of the cards, and the one that LINE and others show above a link to the page, into
// site/pictures. After a change here: node scripts/draw.mjs
//
// The card covers the lowest third with its title, puts a number and a label in the upper corners, and cuts a little off
// the sides when it is narrow. So what matters stands in the middle, between y = 90 and y = 690.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {startBrowser} from './browser.mjs';

const W = 600;
const H = 960;

/** The same picture every time: a small random generator with a seed (mulberry32). */
const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const n = (x) => +x.toFixed(1);
const range = (count, make) => Array.from({length: count}, (_, i) => make(i)).join('');
const turn = (angle, r, cx = 0, cy = 0) => [n(cx + r * Math.cos(angle)), n(cy + r * Math.sin(angle))];

const stops = (list) => list.map(([at, color, opacity]) => `<stop offset="${at}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`).join('');
const down = (id, ...list) => `<linearGradient id="${id}" x2="0" y2="1">${stops(list)}</linearGradient>`;
const round = (id, ...list) => `<radialGradient id="${id}">${stops(list)}</radialGradient>`;
const circle = (x, y, r, fill, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${more}/>`;
const all = (fill) => `<path fill="${fill}" d="M0 0H${W}V${H}H0z"/>`;
const sparkle = (x, y, r, fill) => `<path fill="${fill}" d="M${n(x)} ${n(y - r)}q0 ${n(r)} ${n(r)} ${n(r)}q${n(-r)} 0 ${n(-r)} ${n(r)}q0 ${n(-r)} ${n(-r)} ${n(-r)}q${n(r)} 0 ${n(r)} ${n(-r)}z"/>`;

function stars(seed, count, bottom, fill = '#fff') {
  const next = random(seed);
  return `<g fill="${fill}">${range(count, () => {
    const [x, y, r, o] = [next() * W, next() * bottom, 0.7 + next() ** 3 * 2, 0.25 + next() * 0.6];
    // None beside the number of the card, where it would look like a full stop.
    return x < 130 && y < 110 ? '' : `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" opacity="${n(o)}"/>`;
  })}</g>`;
}

/** Phones held like a hand of cards, one for each game, before a full moon. */
function boardless() {
  const phone = (angle, accent, sign) => `<g transform="rotate(${angle} 300 1060)">
<rect x="206" y="316" width="188" height="384" rx="34" fill="#070c2b" stroke="#a9bbff" stroke-width="3"/>
<rect x="218" y="328" width="164" height="360" rx="24" fill="url(#screen)"/>
<g transform="translate(300 446)">${sign}</g>
<g fill="#dfe6ff"><rect x="246" y="540" width="108" height="10" rx="5" opacity=".55"/><rect x="246" y="562" width="70" height="10" rx="5" opacity=".3"/></g>
<rect x="238" y="600" width="58" height="30" rx="15" fill="${accent}"/><rect x="304" y="600" width="58" height="30" rx="15" fill="#dfe6ff" opacity=".22"/></g>`;
  const crown = '<path fill="#ffd166" stroke="#ffd166" stroke-width="8" stroke-linejoin="round" d="M-44 26-52-26-24-4 0-40 24-4 52-26 44 26z"/><path fill="#ffd166" d="M-48 38h96v10h-96z"/>';
  const wolf = '<path fill="#eef2ff" d="M0 56-24 30-50 14-44-50-16-22h32l28-28 6 64-26 16z"/><path fill="#1b2a78" d="M-30 0l22 11-18 5zM30 0 8 11l18 5zM-9 34H9L0 44z"/>';
  const spy = [[-36, -30], [0, -30], [36, -30], [-36, 6], [0, 6], [36, 6]].map(([x, y], i) => circle(x, y + 12, 14, i === 4 ? '#ff7a59' : '#8fa6ff')).join('');
  return {
    defs: down('sky', [0, '#060a26'], [0.42, '#182b8f'], [0.7, '#4468ea'], [1, '#0a1140']) + down('screen', [0, '#2a3ea8'], [1, '#101a5c'])
      + down('moon', [0, '#fffbe8'], [1, '#c3d0ff']) + round('halo', [0, '#b9c8ff', 0.75], [0.55, '#7f9bff', 0.28], [1, '#7f9bff', 0]),
    body: all('url(#sky)') + stars(7, 70, 560) + circle(300, 300, 300, 'url(#halo)') + circle(300, 270, 178, 'url(#moon)')
      + `<g fill="#8ea2e8" opacity=".28">${circle(230, 190, 26, '#8ea2e8')}${circle(372, 168, 16, '#8ea2e8')}${circle(390, 246, 30, '#8ea2e8')}${circle(206, 268, 13, '#8ea2e8')}</g>`
      + phone(-15, '#ffd166', crown) + phone(15, '#ff7a59', spy) + phone(0, '#7ee2a8', wolf),
  };
}

/** A trail that starts at a metro station and ends at a flag on the summit. */
function adventopia() {
  const ridge = (seed, base, height, fill) => {
    const next = random(seed);
    const [a, b, c] = [next() * 6, next() * 6, next() * 6];
    const y = (x) => base - height * (0.5 * Math.sin(x / 88 + a) + 0.3 * Math.sin(x / 47 + b) + 0.2 * Math.sin(x / 23 + c));
    return `<path fill="${fill}" d="M0 ${n(y(0))}${range(40, (i) => `L${(i + 1) * 15} ${n(y((i + 1) * 15))}`)}V${H}H0z"/>`;
  };
  // The mountain, and its contour lines: rings around it, of which we see the front half.
  const outline = 'M-60 620C60 560 130 330 210 262 236 236 262 226 292 250 352 300 380 372 440 410 520 462 580 520 680 620z';
  const contours = range(10, (i) => { const y = 250 + i * 34; const bend = 10 + i * 7; return `M-60 ${y - 14}C60 ${y + bend} 180 ${y + bend * 1.5} 272 ${y + bend * 0.9}S470 ${y + bend * 1.3} 680 ${y - 22}`; });
  return {
    defs: down('sky', [0, '#0c4a52'], [0.22, '#2b9382'], [0.46, '#a8dc9a'], [0.6, '#f3f6bd']) + down('hill', [0, '#3f9d72'], [0.5, '#1f6e55'], [1, '#0f4a3e'])
      + round('halo', [0, '#fff7cf', 0.9], [0.4, '#fff3b0', 0.4], [1, '#fff3b0', 0]) + `<clipPath id="mountain"><path d="${outline}"/></clipPath>`,
    body: all('url(#sky)') + circle(430, 190, 190, 'url(#halo)') + circle(430, 190, 62, '#fffbe2')
      + `<g fill="#fff" opacity=".55"><rect x="36" y="150" width="150" height="26" rx="13"/><rect x="86" y="128" width="84" height="40" rx="20"/><rect x="420" y="330" width="170" height="22" rx="11"/><rect x="470" y="312" width="80" height="34" rx="17"/></g>`
      + ridge(3, 470, 62, '#79c196') + `<path fill="url(#hill)" d="${outline}"/><path fill="none" stroke="#dff7d3" stroke-width="2.5" opacity=".36" clip-path="url(#mountain)" d="${contours}"/>`
      + ridge(11, 596, 34, '#175c4a') + ridge(24, 690, 30, '#0d4438')
      + '<path fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" d="M-20 640H620"/><path fill="none" stroke="#2f7de1" stroke-width="14" d="M-20 640H620"/>'
      + '<path fill="none" stroke="#ff4f3f" stroke-width="10" stroke-linecap="round" stroke-dasharray=".1 20" d="M170 640C190 560 330 590 372 540 410 490 250 490 222 440 196 392 330 400 322 350 316 312 266 320 262 250"/>'
      + [170, 352, 534].map((x, i) => circle(x, 640, i ? 15 : 24, '#fff', ` stroke="${i ? '#14506b' : '#ff4f3f'}" stroke-width="${i ? 6 : 9}"`)).join('')
      + '<path stroke="#7a1f16" stroke-width="6" stroke-linecap="round" d="M262 244V166"/><path fill="#ff4f3f" d="M264 164l62 22-62 24z"/>',
  };
}

/** A spiral of stars, with a note among its constellations and a keyboard for a horizon. */
function kpopGalaxy() {
  const next = random(42);
  const bell = () => next() + next() + next() - 1.5;
  const color = (t) => (t < 0.18 ? '#fff3d6' : t < 0.42 ? '#ffb3d9' : t < 0.68 ? '#ff7cc0' : t < 0.86 ? '#c58bff' : '#8fa0ff');
  const arms = [0, 1].map((arm) => range(330, (i) => {
    const t = (i / 330) ** 0.85;
    const [x, y] = turn(arm * Math.PI + t * 7.4, 20 + 262 * t, bell() * (8 + 34 * t), bell() * (8 + 34 * t));
    return `<circle cx="${x}" cy="${y}" r="${n(0.9 + next() ** 4 * 4.4)}" fill="${color(t)}" opacity="${n(0.55 + next() * 0.45)}"/>`;
  })).join('');
  // Six bright stars on two orbits, as a group has its members.
  const members = range(6, (i) => { const [x, y] = turn(0.5 + i * 1.047, i % 2 ? 176 : 250); return sparkle(x, y * 0.56, i % 2 ? 20 : 27, '#fff'); });
  const note = [[98, 206], [118, 114], [194, 94], [174, 184]];
  const keys = `<g transform="translate(0 562)">${range(10, (i) => `<rect x="${i * 62 - 8}" width="58" height="130" rx="8" fill="url(#key)"/>`)}${[0, 1, 3, 4, 5, 7, 8].map((i) => `<rect x="${i * 62 + 34}" width="36" height="80" rx="6" fill="#1a0726"/>`).join('')}</g>`;
  return {
    defs: down('sky', [0, '#0c0420'], [0.35, '#3a0d4f'], [0.66, '#a82a78'], [1, '#14051f']) + down('key', [0, '#ffe3f2'], [1, '#c06aa0'])
      + round('core', [0, '#fff', 1], [0.16, '#ffeccb', 0.95], [0.45, '#ff8fcb', 0.45], [1, '#ff5fb0', 0]),
    body: all('url(#sky)') + stars(5, 110, 640)
      + `<g transform="translate(300 322) rotate(-22) scale(1 .56)">${circle(0, 0, 250, 'url(#core)')}<g fill="none" stroke="#ffd1ea" stroke-width="2" opacity=".35"><circle r="176"/><circle r="250"/></g>${arms}</g>`
      + `<g transform="translate(300 322) rotate(-22)">${members}</g>`
      + `<path fill="none" stroke="#ffe3f2" stroke-width="3" opacity=".8" d="M${note.map((p) => p.join(' ')).join('L')}"/>${note.map(([x, y], i) => circle(x, y, i % 3 ? 7 : 13, '#fff')).join('')}`
      + keys,
  };
}

/** An equalizer in the shape of an arrow, which falls from a play button into a tray. */
function downloaders() {
  const next = random(16);
  const bars = range(13, (i) => {
    const off = Math.abs(i - 6);
    const top = (off < 3 ? 350 : 462) + next() * (off < 3 ? 40 : 14);
    return `M${300 + (i - 6) * 31} ${n(top)}V${648 - off * 27}`;
  });
  return {
    defs: down('sky', [0, '#2a1003'], [0.3, '#8f4206'], [0.6, '#f0940f'], [1, '#2a1003']) + `<linearGradient id="bar" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="340" y2="650">${stops([[0, '#fff6dc'], [1, '#ffd15c']])}</linearGradient>`
      + round('halo', [0, '#ffe9b0', 0.8], [0.5, '#ffc14a', 0.3], [1, '#ffc14a', 0]),
    body: all('url(#sky)') + stars(21, 46, 420, '#ffe2a8') + circle(300, 214, 250, 'url(#halo)') + circle(300, 208, 96, '#fff8e6') + '<path fill="#b8500a" stroke="#b8500a" stroke-width="14" stroke-linejoin="round" d="M276 166v84l70-42z"/>'
      + `<path fill="none" stroke="url(#bar)" stroke-width="17" stroke-linecap="round" d="${bars}"/>`
      + '<path fill="none" stroke="#fff2cf" stroke-width="17" stroke-linecap="round" stroke-linejoin="round" d="M84 596v66q0 30 30 30h372q30 0 30-30v-66"/>'
      // What falls into it: a film, a song and a photo.
      + '<g fill="none" stroke="#fff2cf" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".92"><g transform="rotate(-10 112 372)"><rect x="68" y="338" width="88" height="68" rx="10"/><path d="M86 338v68M138 338v68M68 372h18M138 372h18"/></g><g transform="rotate(9 488 372)"><rect x="442" y="336" width="92" height="72" rx="10"/><path d="M446 394l26-28 20 20 12-12 26 24"/><circle cx="510" cy="356" r="6"/></g></g>',
  };
}

/** Fireworks in the five colors of the game: one ring for the 1, five for the 5. */
function hanabi() {
  const burst = (x, y, r, rings, color) => circle(x, y, r * 1.5, `url(#${color.slice(1)})`) + `<g stroke="${color}" stroke-linecap="round">${range(rings, (k) => {
    const at = (r * (k + 1)) / rings;
    const count = 9 + 5 * k;
    const length = Math.min(at * 0.55, 15 + r * 0.06);
    return `<path stroke-width="${n(3.2 + r / 80)}" d="${range(count, (i) => { const a = ((i + (k % 2) / 2) / count) * 2 * Math.PI - Math.PI / 2; return `M${turn(a, at - length, x, y).join(' ')}L${turn(a, at, x, y).join(' ')}`; })}"/>`;
  })}</g>` + circle(x, y, 4 + r / 30, '#fff');
  const show = [[106, 168, 58, 1, '#ff5d5d'], [496, 204, 82, 2, '#ffd34d'], [112, 486, 92, 3, '#4fe08a'], [486, 500, 104, 4, '#5aa8ff'], [300, 312, 168, 5, '#f6f3ff']];
  const next = random(9);
  const water = range(64, () => { const [x, , , , color] = show[Math.floor(next() * 5)]; const y = 700 + next() ** 1.4 * 200; const w = 14 + next() * 46; return `<rect x="${n(x + (next() - 0.5) * 190 - w / 2)}" y="${n(y)}" width="${n(w)}" height="4" rx="2" fill="${color}" opacity="${n(0.55 - (y - 700) / 480)}"/>`; });
  return {
    defs: down('sky', [0, '#04050f'], [0.5, '#15183a'], [0.72, '#3a3d72'], [0.725, '#10122c'], [1, '#05060f']) + show.map(([, , , , c]) => round(c.slice(1), [0, c, 0.42], [1, c, 0])).join(''),
    body: all('url(#sky)') + stars(31, 60, 620)
      + `<g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".22">${show.map(([x, y, r]) => `<path d="M${n(x + (300 - x) * 0.25)} 690Q${n(x + (300 - x) * 0.04)} ${n((690 + y) / 2)} ${x} ${n(y + r * 0.2)}"/>`).join('')}</g>`
      + show.map((b) => burst(...b)).join('') + water,
  };
}

/**
 * The picture above a link to the page: the cards held like a hand, and the button to play. Some apps cut a square out of
 * the middle, and a chat shows it about 300 px wide. So the name and the button stand in the middle, and they are big.
 * `cards` are the pictures on the cards, as addresses.
 */
function shared(cards) {
  const name = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8').match(/<svg class="name"[^]*?<\/svg>/)[0];
  const hand = [['downloaders', -2], ['hanabi', 2], ['adventopia', -1], ['kpop-galaxy', 1], ['boardless', 0]];
  return `<!doctype html><meta charset="utf-8"><style>
body { position: relative; width: 1200px; height: 630px; margin: 0; overflow: hidden; background: radial-gradient(circle at 50% 70%, #33458f, #171c40 52%, #0b0d1a); color: #fff; }
.name { position: absolute; left: 335px; top: 46px; width: 530px; fill: none; stroke: currentColor; stroke-width: 13; stroke-linecap: round; stroke-linejoin: round; }
.name .moon { display: none; }
.name .sun { fill: #ffb61f; }
.name .dot { fill: currentColor; stroke: none; }
img { position: absolute; left: 430px; top: 158px; width: 340px; border-radius: 24px; box-shadow: 0 10px 40px #03040ccc; transform-origin: 50% 1200px; }
p { position: absolute; left: 50%; bottom: 34px; display: flex; align-items: center; gap: 20px; margin: 0; padding: 0 44px 0 34px; border-radius: 60px; transform: translateX(-50%); background: #ffb61f; box-shadow: 0 8px 30px #03040ccc; color: #12152b; font: 700 54px/104px system-ui, "Segoe UI", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif; white-space: nowrap; }
p svg { width: 54px; fill: currentColor; }
</style><body>${name}${hand.map(([card, place]) => `<img src="${cards[card]}" style="transform: rotate(${place * 10.5}deg)">`).join('')}
<p><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>玩一局 Play</p>`;
}

const folder = new URL('../site/pictures/', import.meta.url);
const cards = {};
mkdirSync(folder, {recursive: true});
for (const [name, {defs, body}] of Object.entries({boardless: boardless(), adventopia: adventopia(), 'kpop-galaxy': kpopGalaxy(), downloaders: downloaders(), hanabi: hanabi()})) {
  const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>${body}</svg>\n`;
  writeFileSync(new URL(`${name}.svg`, folder), text);
  cards[name] = `data:image/svg+xml;base64,${Buffer.from(text).toString('base64')}`;
  console.log(`${name}.svg  ${(text.length / 1024).toFixed(0)} kB`);
}

// No app shows an SVG above a link, so a browser makes a photo of this one.
const browser = await startBrowser();
const page = await browser.newPage({width: 1200, height: 630});
await page.open(`data:text/html;base64,${Buffer.from(shared(cards)).toString('base64')}`);
const photo = await page.picture(fileURLToPath(new URL('shared.jpg', folder)), {x: 0, y: 0, width: 1200, height: 630});
await browser.close();
console.log(`shared.jpg  ${(photo.length * 0.75 / 1024).toFixed(0)} kB`);
