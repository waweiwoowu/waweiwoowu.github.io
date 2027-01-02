// Draws a metro station around Taipei by chance, with what is near it, as Adventopia's /draw does in Telegram. It stands
// in the window #station, and app.js fetches this only when somebody draws.

/** A line's letters in its stations' codes, and its name. Its color is in style.css. */
export const LINES = {
  BR: ['文湖線', 'Wenhu Line'],
  R: ['淡水信義線', 'Tamsui-Xinyi Line'],
  G: ['松山新店線', 'Songshan-Xindian Line'],
  O: ['中和新蘆線', 'Zhonghe-Xinlu Line'],
  BL: ['板南線', 'Bannan Line'],
  Y: ['環狀線', 'Circular Line'],
  A: ['機場捷運', 'Airport MRT'],
  LB: ['三鶯線', 'Sanying Line'],
  V: ['淡海輕軌', 'Danhai Light Rail'],
  K: ['安坑輕軌', 'Ankeng Light Rail'],
};
const lineOf = (code) => code.replace(/\d.*/, '');

/**
 * All the places near a station, three at a time and the nearest first. The better and nearer ones are mostly among the
 * first three, which are of different kinds where they can be. `walks` are the places, each with its minutes on foot.
 */
export function pages(walks) {
  const appeal = new Map(walks.map((walk) => [walk, walk.stars - walk.minutes / 15 + Math.random()]));
  const left = [...walks].sort((a, b) => appeal.get(b) - appeal.get(a));
  const pages = [];
  while (left.length) {
    const shown = [];
    while (left.length && shown.length < 3) {
      const pick = left.find(({kind}) => !shown.some((one) => one.kind === kind)) ?? left[0];
      left.splice(left.indexOf(pick), 1);
      shown.push(pick);
    }
    pages.push(shown.sort((a, b) => a.minutes - b.minutes));
  }
  return pages;
}

// Google's links for everybody: developers.google.com/maps/documentation/urls
const search = (words) => `https://www.google.com/maps/search/?${new URLSearchParams({api: 1, query: words})}`;
const food = ({name, codes}, words) => {
  const metro = codes.map(lineOf).some((line) => !['A', 'V', 'K'].includes(line));
  return search(`${words} ${metro ? '捷運' : LINES[lineOf(codes[0])][0]}${name.replace(/站$/, '')}站`);
};

const make = (tag, more, ...content) => { const element = Object.assign(document.createElement(tag), more); element.append(...content); return element; };
/** Both languages, of which the styles show one. So whoever changes the language sees the same station in the other. */
const both = (zh, en) => [make('span', {className: 'zh'}, zh), make('span', {className: 'en'}, en)];
const part = (name) => document.querySelector(`#station ${name}`);

let data;
let left = []; // the stations that are still to come, in the order of chance: none comes again before all were there
let station;
let near; // the pages of its places, and which of them is open
let open;

/** Draws a station. */
export async function draw() {
  data ??= await fetch('stations.json').then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(answer.status))));
  if (!left.length) {
    left = data.stations.filter((one) => one !== station);
    for (let i = left.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [left[i], left[j]] = [left[j], left[i]];
    }
  }
  station = left.pop();
  near = pages(station.walks.map(([place, minutes]) => ({...data.places[place], minutes})));
  open = 0;

  const {name, english, codes} = station;
  part('.sign').replaceChildren(
    make('h3', {}, ...both(name, english)),
    make('p', {}, ...both(english, name)),
    ...codes.map((code) => {
      const line = make('div', {className: 'line'}, make('b', {}, code), ...both(...LINES[lineOf(code)]));
      line.dataset.line = lineOf(code);
      return line;
    }),
  );
  part('#others').hidden = near.length < 2;
  part('.food').replaceChildren(...[['zh', '附近吃什麼', '美食'], ['en', 'Food nearby', 'restaurants']].map(([className, text, words]) => make('a', {className, href: food(station, words), target: '_blank', rel: 'noopener'}, `🍜 ${text}`)));
  for (const one of document.querySelectorAll('#station .made')) one.textContent = data.made;
  showPlaces();
  for (const one of ['.sign', '.places', '.options']) part(one).hidden = false;
  part('#no-station').hidden = true;
  part('.chat').scrollTop = 0;
  // The button to draw again keeps the focus. Otherwise it's for the station, which a screen reader then reads.
  if (document.activeElement !== part('#again')) part('.sign').focus();
}

function showPlaces() {
  part('.places ul').replaceChildren(...near[open].map(({name, english, kind, town, minutes}) => {
    const moon = kind === 'night market' ? '🌙 ' : '';
    return make('li', {}, make('a', {href: search(`${name} ${town}`), target: '_blank', rel: 'noopener'},
      // In English with the Chinese name after it, which is what the signs there say.
      make('b', {}, ...both(moon + name, moon + (name === english ? name : `${english} ${name}`))),
      make('small', {}, ...both(`走路約 ${minutes} 分鐘`, `${minutes} min walk`))));
  }));
}

// The two buttons that are only in this window. The check and the script that fetches the stations have no window.
if (globalThis.document) {
  part('#again').addEventListener('click', draw);
  part('#others').addEventListener('click', () => {
    open = (open + 1) % near.length;
    showPlaces();
  });
}
