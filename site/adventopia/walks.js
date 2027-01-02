// Three walks from a metro station: first the straight line, and then the way that people can really go. The maps are
// drawings of scripts/walks.mjs, and what they mean stands in the page.
let walks;

const section = document.getElementById('walks');
const map = section.querySelector('.ground');
const go = document.getElementById('go');

const make = (tag, attributes = {}, ...inside) => {
  const one = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) one.setAttribute(name, value);
  one.append(...inside);
  return one;
};

function draw({from, to, way, unit, names, layers}) {
  const line = `M${from.join(' ')}L${to.join(' ')}`;
  // 200 metres, as long as they are on this map.
  const scale = Math.round(200 / unit);
  return make('svg', {viewBox: '0 0 1600 1000', preserveAspectRatio: 'xMidYMid slice'},
    ...Object.entries(layers).flatMap(([name, d]) => (/^(road|main)$/.test(name) ? [make('path', {class: `${name} edge`, d}), make('path', {class: name, d})] : [make('path', {class: name, d})])),
    make('path', {class: 'straight', d: line}),
    make('path', {class: 'route edge', d: way, pathLength: 1}),
    make('path', {class: 'route', d: way, pathLength: 1}),
    make('circle', {class: 'from', cx: from[0], cy: from[1], r: 17}),
    make('circle', {class: 'to', cx: to[0], cy: to[1], r: 17}),
    ...names.flatMap(({kind, x, y, side, zh, en}) => [
      ...(kind === 'peak' ? [make('path', {class: 'summit', d: `M${x - 18} ${y - 44}h36l-18 -30z`})] : []),
      ...[['zh', zh], ['en', en]].map(([language, text]) => make('text', {class: `${language} ${kind}`, x, y, 'text-anchor': side}, text)),
    ]),
    make('path', {class: 'scale', d: `M1270 950v14h${-scale}v-14`}),
    make('text', {class: 'metres', x: 1270 - scale - 16, y: 966, 'text-anchor': 'end'}, '200 m'));
}

/** Shows a walk: only its straight line, or the real way too. */
function show(id, walked) {
  for (const button of section.querySelectorAll('[data-walk]')) button.setAttribute('aria-pressed', button.dataset.walk === id);
  if (map.dataset.shows !== id) map.replaceChildren(draw(walks.find((walk) => walk.id === id)));
  map.dataset.shows = id;
  // The line starts to grow from nothing, so the browser has to know the nothing first.
  map.getBoundingClientRect();
  map.classList.toggle('walked', walked);
  for (const text of section.querySelectorAll('[data-told]')) text.hidden = text.dataset.told !== id;
  for (const text of section.querySelectorAll('.really')) text.hidden = !walked;
  for (const text of go.children) text.hidden = (text.dataset.go === 'again') !== walked;
}

section.addEventListener('click', (event) => {
  const chosen = event.target.closest('[data-walk]');
  if (chosen) show(chosen.dataset.walk, false);
  if (event.target.closest('#go')) show(map.dataset.shows, !map.classList.contains('walked'));
});

fetch('walks.json').then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(answer.status)))).then((data) => {
  walks = data.walks;
  show(walks[0].id, false);
  section.hidden = false;
  document.getElementById('no-walks').hidden = true;
}).catch(() => { /* The page says that the maps are missing. */ });
