// A visitor who plays a round of Avalon on the page, for check.mjs: with a mouse, a finger or a keyboard, from the button
// on the card to the next deal, and with a close look at every screen.
import {setTimeout as wait} from 'node:timers/promises';
import {MOMENT, newTable} from '../site/table.js';

/**
 * Runs before the page's own scripts: the computer players take a 40th of their time, the visitor can read for some time
 * in no time at all, the deal is as told, and the browser is an older one. It also watches that no computer player's move
 * puts new buttons where the same ones already stand: a press that is under way would be lost. A `busy` phone stands still
 * for a moment just when it has drawn the first buttons of the round. `hold` keeps the computer players from moving, until it
 * lets them go.
 */
const before = (deal, busy) => {
  const [wait, clock] = [window.setTimeout, performance.now.bind(performance)];
  let ahead = 0;
  const buttons = () => [...document.querySelectorAll('#round [data-key]')];
  const [stop, stopped] = [window.clearTimeout, new Set()];
  let held = false;
  window.setTimeout = (work, ms, ...more) => {
    const go = () => {
      if (stopped.has(id)) return;
      if (held) { wait(go, 5); return; }
      const then = buttons();
      work(...more);
      const now = buttons();
      if (then.length && then[0] !== now[0] && then.map((one) => one.outerHTML).join() === now.map((one) => one.outerHTML).join()) throw new Error('a move of a computer player built the same buttons again');
    };
    const id = wait(go, ms / 40);
    return id;
  };
  window.clearTimeout = (id) => { stopped.add(id); stop(id); };
  window.hold = (on) => { held = on; };
  window.readFor = (ms) => { ahead += ms; };
  performance.now = () => clock() + ahead;
  const stamp = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp').get;
  Object.defineProperty(Event.prototype, 'timeStamp', {get() { return stamp.call(this) + ahead; }});
  if (busy) document.addEventListener('DOMContentLoaded', () => {
    const watch = new MutationObserver(() => {
      watch.disconnect();
      for (const until = clock() + 600; clock() < until;);
    });
    watch.observe(document.querySelector('#round .options'), {childList: true});
  });
  crypto.getRandomValues = (list) => list.fill(deal);
  delete Array.prototype.with;
};

/** The script for a page where the visitor gets this role, if need be on a phone that is busy at the wrong moment. */
export function dealing(role, busy = false) {
  let deal = 1;
  while (newTable(new Uint32Array(4).fill(deal).join()).view().myRole !== role) deal++;
  return `(${before})(${deal}, ${busy})`;
}

// What happens inside the page.
const untilAsked = () => new Promise((resolve, reject) => {
  const until = Date.now() + 5000;
  const look = () => {
    const buttons = [...document.querySelectorAll('#round [data-key]')];
    const voted = buttons.some(({dataset, textContent}) => dataset.key.startsWith('vote ') && textContent.startsWith('✓'));
    if (buttons.some(({dataset}) => dataset.key === 'again' || (dataset.key.includes(' ') && !voted))) resolve();
    else if (Date.now() > until) reject(new Error(`the round stands still at "${document.querySelector('#round .asks').textContent}"`));
    else setTimeout(look, 200);
  };
  look();
});
const look = () => {
  const round = document.getElementById('round');
  const [chat, asks] = ['.chat', '.asks'].map((part) => round.querySelector(part));
  const box = (one) => one.getBoundingClientRect();
  const wrong = [];
  for (const one of round.querySelectorAll('.head, .chat, .bubble, button')) if (one.scrollWidth > one.clientWidth + 1) wrong.push(`"${one.textContent.trim().slice(0, 30)}" is cut off`);
  const buttons = [...round.querySelectorAll('.options button')].map((button) => {
    const {left, right, top, bottom, width, height} = box(button);
    if (left < 0 || right > innerWidth || top < box(chat).top || bottom > innerHeight) wrong.push(`the button "${button.textContent}" is not on the screen`);
    if (height < 44) wrong.push(`the button "${button.textContent}" is only ${height} px high`);
    return {key: button.dataset.key ?? `#${button.id}`, style: button.className, x: left + width / 2, y: top + height / 2};
  });
  if (asks.checkVisibility() && box(asks).top < box(chat).top) wrong.push('the question is not on the screen');
  return {title: asks.checkVisibility() ? asks.textContent : '', text: round.innerText, buttons, wrong, focus: round.contains(document.activeElement)};
};

/**
 * Plays on a page that was opened with {@link dealing}. `by` is `clicks`, `taps` or `keys`, or `double clicks` and
 * `double taps`, as some people press everything. `report` hears of everything that is wrong, and `faintest` measures how well the texts stand out. With
 * `first`, the visit ends at the first question, with a call of it.
 */
export async function play(page, {by, good, language, other, report, faintest, first}) {
  const see = async () => {
    const seen = await page.run(look);
    seen.wrong.forEach((text) => report(`${text}, at "${seen.title}"`));
    if (/\p{Script=Han}/u.test(seen.text) === (language === 'en')) report(`not all in the page's language: "${seen.text.replace(/\s+/g, ' ')}"`);
    const {ratio, text} = await page.run(faintest, '#round');
    if (ratio < 4.5) report(`"${text}" has a contrast of only ${ratio.toFixed(2)}`);
    if (by === 'keys' && !seen.focus) report(`the keyboard lost its place at "${seen.title}"`);
    return seen;
  };
  let presses = 0;
  const press = async (key) => {
    const where = key.startsWith('#') ? key : `#round [data-key="${key}"]`;
    const at = await page.run((where, moment) => {
      window.readFor(moment);
      const one = document.querySelector(where);
      if (!one?.checkVisibility()) return undefined;
      if (where === '#play') one.scrollIntoView({block: 'center'});
      const {left, top, width, height} = one.getBoundingClientRect();
      return {x: left + width / 2, y: top + height / 2};
    }, where, MOMENT);
    if (!at) throw new Error(`there is no button ${key}`);
    presses++;
    if (by !== 'keys') return page.hit(at.x, at.y, by.startsWith('double') ? 2 : 1);
    const there = () => page.run((where) => document.activeElement === document.querySelector(where), where);
    for (let i = 0; !await there(); i++) {
      if (i > 20) throw new Error(`Tab doesn't reach the button ${key}`);
      await page.press('Tab');
    }
    await page.press(presses % 2 ? 'Enter' : 'Space');
  };
  const expect = (seen, what, sign) => { if (!seen.text.includes(sign)) report(`${what} doesn't show ${sign}: "${seen.text.replace(/\s+/g, ' ')}"`); };
  const open = () => page.run(() => document.getElementById('round').open);

  await press('#play');
  expect(await see(), 'the window', language === 'en' ? 'How it works' : '怎麼玩');
  await press('#start');
  await page.run(() => new Promise((resolve) => { const look = () => (document.querySelector('#round [data-key]') ? resolve() : setTimeout(look, 200)); look(); }));
  expect(await see(), 'the start', '🎭');
  await press('game');

  let paused = false;
  let [refused, closed] = [!good, false];
  // Not by chance, so that a round that went wrong goes wrong again.
  let last = presses;
  const any = (list) => { last = (last * 48271 + 11) % 2147483647; return list[last % list.length]; };
  for (let moves = 1; ; moves++) {
    await page.run(untilAsked);
    const {title, buttons} = await see();
    if (first) return first();
    if (buttons.some(({key}) => key === 'again')) break;
    if (moves > 150) throw new Error('the round never ends');
    const own = buttons.filter(({key}) => key.includes(' '));
    const sure = own.find(({key}) => key.endsWith(' ok'));
    if (moves === 2) {
      // Everything there is beside the question. After that, the question is still the same.
      await press('peek');
      expect(await see(), 'the role', '🎭');
      await press('peek');
      await press('record');
      expect(await see(), 'the record', '📜');
      await press('record');
      await press('rules');
      await see();
      await press('game');
      await press('#close');
      if (await open()) report('the window doesn\'t close');
      if (other) {
        // The language changes while the window is closed. The round goes on in the new one.
        await page.run(() => document.getElementById('language').click());
        language = other;
      }
      await press('#play');
      const again = await see();
      if (!other && again.title !== title) report(`"${title}" became "${again.title}" while the window was closed`);
    }
    if (sure) await press(sure.style ? sure.key : any(own.filter(({key, style}) => key !== sure.key && !style)).key);
    else if (own[0].key === 'quest s') {
      if (!refused) {
        refused = true;
        await press('quest f');
        expect(await see(), 'a Fail from a good player', '⚠️');
      }
      await press(good ? 'quest s' : 'quest f');
    } else {
      // The first time, the window closes before the computer players have moved, however slow this PC is.
      if (!closed) await page.run(() => window.hold(true));
      await press(any(own).key);
      if (closed) continue;
      // With the window closed, nobody moves. When it opens, they go on.
      closed = true;
      await press('#close');
      await page.run(() => window.hold(false));
      const text = () => page.run(() => document.getElementById('round').textContent);
      const then = await text();
      await wait(250);
      if (await text() !== then) report('the computer players moved while the window was closed');
      await press('#play');
      await page.run(untilAsked);
      paused = await text() !== then;
    }
  }
  const {title} = await see();
  await press('review');
  expect(await see(), 'the review', '😈');
  await press('game');
  await press('again');
  expect(await see(), 'the next round', '🎭');
  await press('#close');
  return {title, presses, paused};
}
