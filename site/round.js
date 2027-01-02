// Puts the round of Avalon on the page, in the window #round: the message, its buttons, and the computer players' moves.
// app.js fetches this only when somebody wants to play.
import {MOMENT, newTable, pause, screen} from './table.js';

const round = document.getElementById('round');
const [chat, how, message, asks, text, foot, options] = ['.chat', '.how', '.message', '.asks', '.text', '.foot', '.options'].map((part) => round.querySelector(part));
const make = (tag, className, ...content) => { const element = Object.assign(document.createElement(tag), {className}); element.append(...content); return element; };
/** A number stays on one line with what it counts or whose it is, such as "3 Ray" and "第 1 輪". */
const bound = (line) => line.replace(/(\d) (?=\S)| (?=\d)/g, '$1\u00a0');

let table;
let now; // what is open: the page, whether the role is, and the visitor's last move if the rules refused it
let drawn = {}; // what is there already: the page, its buttons, and which button is where
let since = {}; // when each button got its place, or was pressed
let timer;

/** Deals a new round. */
export function start() {
  table = newTable();
  now = {page: 'role'};
  goOn();
}

/**
 * Goes on with the round when the window opens again. Everything counts as new then: no line lights up, even in another
 * language, and the second half of a double click on "Play" presses nothing here.
 */
export function open() {
  drawn = {};
  if (table) goOn();
}

/** Draws the round as it is, and lets the computer players go on. They move only while the visitor can see it. */
function goOn() {
  clearTimeout(timer);
  draw();
  const seat = table.waitsFor();
  if (now.page !== 'game' || !seat) return;
  timer = setTimeout(() => {
    if (!round.open) return;
    table.playFor(seat);
    goOn();
  }, pause(table.view()));
}

function press({action, go}) {
  now.refused = action && table.play(action);
  if (go === 'again') return start();
  if (go === 'peek') now.peeking = !now.peeking;
  else if (go) now.page = go;
  goOn();
}

function draw() {
  const {title, blocks = [], last = [], rows} = screen(table, now, document.documentElement.lang === 'en' ? 'en' : 'zh');
  how.hidden = now.page !== 'rules';
  message.hidden = !how.hidden;
  if (title && bound(title) !== asks.textContent) {
    asks.textContent = bound(title);
    chat.scrollTop = 0;
  }

  // A line that wasn't there a moment ago lights up, so that one sees what a move has changed.
  const old = drawn.page === now.page && new Set([...text.querySelectorAll('span')].map((line) => line.textContent));
  const inLines = (block) => block.map((line) => make('span', old && !old.has(line) ? 'new' : '', line));
  blocks.map((block) => block.map(bound)).forEach((block, i) => {
    const there = text.children[i];
    if (!there) text.append(make('p', '', ...inLines(block)));
    else if (there.textContent !== block.join('')) there.replaceWith(make('p', '', ...inLines(block)));
  });
  while (text.children.length > blocks.length) text.lastChild.remove();
  foot.replaceChildren(...last.map((line) => make('span', '', bound(line))));

  // A computer player may move between the two halves of a press. So buttons that don't change stay the same ones.
  const [buttons, places] = [JSON.stringify(rows), JSON.stringify(rows.map((row) => row.map(({key}) => key)))];
  const before = drawn;
  drawn = {page: now.page, buttons, places};
  if (buttons === before.buttons) return;
  if (places !== before.places) since = {};
  const focused = options.contains(document.activeElement) && document.activeElement;
  options.replaceChildren(...rows.map((row) => make('div', '', ...row.map((one) => {
    const button = Object.assign(make('button', one.style ?? '', one.label), {type: 'button'});
    button.dataset.key = one.key;
    since[one.key] ??= performance.now();
    button.addEventListener('click', (event) => {
      // When the finger was there, and not when a busy phone gets to it.
      const time = event.timeStamp;
      if (time - since[one.key] < MOMENT) return;
      since[one.key] = time;
      press(one);
    });
    return button;
  }))));
  // Whoever plays with the keyboard stays on the button, or goes to the new question if it is gone.
  if (focused) (options.querySelector(`[data-key="${focused.dataset.key}"]`) ?? (title ? asks : options.querySelector('button'))).focus();
}
