// Loaded in the head, before anything is drawn: so the page never flashes in the wrong language or the wrong light.
const root = document.documentElement;
root.classList.add('js');

// A browser may forbid its storage. A choice then lasts until the page is closed.
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key, value) => { try { localStorage.setItem(key, value); } catch { /* see above */ } };

const speak = (language) => { root.lang = language === 'en' ? 'en' : 'zh-Hant-TW'; };
const light = (theme) => { root.dataset.theme = theme; document.getElementById('night')?.setAttribute('aria-pressed', theme === 'night'); };

// ?lang=en is for a link to the English page. Without it, Chinese comes first. Who came by such a link and hasn't chosen
// yet gets the same language on the next page too.
const linked = new URLSearchParams(location.search).get('lang');
speak(linked ?? read('language'));
if (linked && !read('language')) keep('language', root.lang === 'en' ? 'en' : 'zh');
const dark = matchMedia('(prefers-color-scheme: dark)');
const system = () => (dark.matches ? 'night' : 'day');
light(read('theme') ?? system());
dark.addEventListener('change', () => { if (!read('theme')) light(system()); });

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('language').addEventListener('click', () => {
    const language = root.lang === 'en' ? 'zh' : 'en';
    speak(language);
    keep('language', language);
  });
  document.getElementById('night').addEventListener('click', () => {
    const theme = root.dataset.theme === 'night' ? 'day' : 'night';
    light(theme);
    keep('theme', theme);
  });
  light(root.dataset.theme);

  // The rest is for the page with the cards. The page of a single project has none of it.
  if (!document.querySelector('.cards')) return;

  for (const card of document.querySelectorAll('.card')) {
    const [button, front, back] = ['.turn', '.front', '.back'].map((part) => card.querySelector(part));
    // The side that looks away can't be clicked, reached with Tab or read aloud.
    const show = (turned) => {
      card.classList.toggle('turned', turned);
      button.setAttribute('aria-expanded', turned);
      front.inert = turned;
      back.inert = !turned;
    };
    show(false);
    card.addEventListener('click', (event) => {
      // Following a link, selecting a text or wanting to play isn't turning.
      if (event.target.closest('a, .play') || (!event.target.closest('button') && String(getSelection()))) return;
      show(!card.classList.contains('turned'));
    });
  }

  // The game is fetched only for whoever wants to play. Closing its window stops it until the window is open again.
  const round = document.getElementById('round');
  let game;
  const play = (work) => game.then(work, () => { document.getElementById('no-round').hidden = false; });
  const openRound = () => {
    round.showModal();
    game ??= import('./round.js');
    play(({open}) => open());
  };
  document.getElementById('play').addEventListener('click', openRound);
  document.getElementById('start').addEventListener('click', () => play(({start}) => start()));
  document.getElementById('close').addEventListener('click', () => round.close());

  // The same goes for the stations. Each press on the card draws another one. Once the script is here, nothing waits any
  // more: the new station is there before the window is, and nobody sees the last one again for a moment.
  const station = document.getElementById('station');
  let script;
  const openStation = async () => {
    station.showModal();
    try {
      script ??= await import('./station.js');
      await script.draw();
    } catch { document.getElementById('no-station').hidden = false; }
  };
  document.getElementById('draw').addEventListener('click', openStation);
  station.querySelector('.close').addEventListener('click', () => station.close());

  // A link to #round or #station, as on the projects' own pages, opens it at once. Loading the page again then doesn't.
  const open = {'#round': openRound, '#station': openStation}[location.hash];
  if (open) {
    history.replaceState(null, '', location.pathname + location.search);
    open();
  }

  fetch('activity.json').then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(answer.status)))).then(drawYear).catch(() => { /* The page says that there are no numbers. */ });
});

/** The heat map, its tooltip and its table, from {updated, private, total, from, days: [how many on each day]}. */
function drawYear({updated, private: withPrivate, total, from, days}) {
  const section = document.querySelector('.year');
  const fill = (name, text) => { section.querySelector(`[data-fill="${name}"]`).textContent = text; };
  const make = (tag, text, more) => Object.assign(document.createElement(tag), {textContent: text ?? '', ...more});
  // GitHub's days are dates without a clock, so they are written as they are, wherever the visitor is.
  const day = (i) => new Date(Date.parse(from) + i * 86_400_000);
  const written = (language, date, options) => new Intl.DateTimeFormat(language, {timeZone: 'UTC', ...options}).format(date);
  const inBoth = (tag, date, options) => {
    const element = make(tag);
    element.append(make('span', written('zh-TW', date, options), {className: 'zh'}), make('span', written('en', date, options), {className: 'en'}));
    return element;
  };
  const step = (count) => [1, 10, 30, 100].filter((least) => count >= least).length;

  const whole = {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Taipei'};
  fill('total', total.toLocaleString('en'));
  fill('until-zh', written('zh-TW', new Date(updated), whole));
  fill('until-en', written('en', new Date(updated), whole));
  document.getElementById('private').hidden = !withPrivate;

  const weeks = section.querySelector('.weeks');
  const table = section.querySelector('table');
  const head = make('tr');
  head.append(make('th'), ...Array.from({length: 7}, (_, i) => inBoth('th', day(i), {weekday: 'short'})));
  table.append(head);
  for (let start = 0; start < days.length; start += 7) {
    const week = make('div', '', {className: 'week'});
    const row = make('tr');
    const counts = days.slice(start, start + 7);
    const first = counts.findIndex((_, i) => day(start + i).getUTCDate() === 1);
    week.append(first < 0 ? make('b') : inBoth('b', day(start + first), {month: 'short'}));
    row.append(inBoth('th', day(start), {year: 'numeric', month: 'short', day: 'numeric'}));
    counts.forEach((count, i) => {
      const cell = make('i');
      cell.dataset.step = step(count);
      cell.dataset.day = start + i;
      week.append(cell);
      row.append(make('td', count));
    });
    weeks.append(week);
    table.append(row);
  }
  weeks.style.setProperty('--weeks', weeks.childElementCount);

  const tip = section.querySelector('.tip');
  let on;
  const point = (cell) => {
    if (cell === on) return;
    on?.classList.remove('on');
    on = cell;
    tip.hidden = !cell;
    if (!cell) return;
    cell.classList.add('on');
    const long = {weekday: 'short', month: 'long', day: 'numeric'};
    fill('day-count', days[cell.dataset.day].toLocaleString('en'));
    fill('day-zh', written('zh-TW', day(+cell.dataset.day), long));
    fill('day-en', written('en', day(+cell.dataset.day), long));
    const [map, box] = [weeks.getBoundingClientRect(), cell.getBoundingClientRect()];
    const left = box.left - map.left + box.width / 2 - tip.offsetWidth / 2;
    tip.style.left = `${Math.max(0, Math.min(left, map.width - tip.offsetWidth))}px`;
    tip.style.top = `${box.top - map.top - tip.offsetHeight - 6}px`;
  };
  for (const kind of ['pointerover', 'pointerdown']) document.addEventListener(kind, (event) => point(event.target.closest?.('.week i') ?? undefined));

  document.getElementById('numbers').hidden = false;
  document.getElementById('no-numbers').hidden = true;
}
