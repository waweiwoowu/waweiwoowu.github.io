// The one command that proves the site: node check.mjs
//
// It opens the pages in the Chrome or Edge of this PC and uses them as people do, with a mouse, a finger and a keyboard.
// It plays whole rounds of Avalon, draws every station, changes every secret on the page of Boardless and takes every walk on
// that of Adventopia. It also tries every link, and looks for names that must not be in this repo. With --pictures it also
// takes pictures of the pages, into screenshots/.
import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {promisify} from 'node:util';
import {startBrowser} from './scripts/browser.mjs';
import {dealing, play} from './scripts/play.mjs';
import {serve} from './scripts/serve.mjs';
import {LINES, pages} from './site/station.js';
import {newTable, screen} from './site/table.js';

process.chdir(import.meta.dirname);

/** The repos of the owner that may be named here. Any other one stays out, and docs/brief.md says so. */
const NAMED = ['waweiwoowu.github.io', 'boardless-bot', 'adventopia', 'kpop-galaxy', 'youtube-media-downloader', 'media-fetcher', 'hanabi-iamjeff'];
/** The pages: the one with the cards, and those of single projects. */
const PAGES = ['', 'boardless/', 'adventopia/'];
const PC = {width: 1280, height: 900};
const PHONE = {width: 360, height: 740, touch: true};
/** Each visitor has the font of their own system. This is about as wide as they get. */
const WIDE = 'Verdana, "DejaVu Sans"';

const ask = async (program, ...words) => (await promisify(execFile)(program, words, {encoding: 'utf8', maxBuffer: 1 << 26})).stdout;
if (!existsSync('site/activity.json')) await import('./scripts/activity.mjs');
if (!existsSync('site/stations.json')) await import('./scripts/adventopia.mjs');
const [browser, server, listed] = await Promise.all([startBrowser(), serve(), ask('git', 'ls-files', '-co', '--exclude-standard')]);
const files = listed.split('\n').filter((file) => file && existsSync(file)).map((file) => [file, readFileSync(file, 'utf8')]);

// What the checks do inside the page.
const drawn = () => new Promise((resolve, reject) => {
  const until = Date.now() + 5000;
  const look = () => {
    const last = document.querySelector('#numbers, #seats, #walks');
    if (!last.hidden) resolve();
    else if (Date.now() > until) reject(new Error(`#${last.id} was not there after 5 seconds`));
    else setTimeout(look, 30);
  };
  look();
});
const still = async () => {
  // A new style, such as that of pointing at a card, starts its animation with the next frame and not before.
  await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
  await Promise.all(document.getAnimations().map((one) => one.finished.catch(() => {})));
};
const turnAll = () => document.querySelectorAll('.turn').forEach((button) => button.click());
/** The text in an element that stands out least from what is behind it. */
const faintest = (inside) => {
  const parts = (color) => color.match(/[\d.]+/g).map(Number);
  const light = (color) => { const [r, g, b] = parts(color).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  let lowest = {ratio: 99};
  const walk = document.createTreeWalker(document.querySelector(inside), NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const one = walk.currentNode.parentElement;
    // On a picture there is no one color to compare with. Those texts are white on a dark veil, and a name on a map has a
    // light or a dark edge around it.
    if (!walk.currentNode.data.trim() || !one.checkVisibility() || one.closest('.front, .top, .head, .unseen, .ground')) continue;
    let under = one;
    while (under && (parts(getComputedStyle(under).backgroundColor)[3] ?? 1) === 0) under = under.parentElement;
    const [a, b] = [light(getComputedStyle(one).color), light(getComputedStyle(under ?? document.body).backgroundColor)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < lowest.ratio) lowest = {ratio, text: walk.currentNode.data.trim()};
  }
  return lowest;
};

/** Opens the page. Whatever goes wrong in it, or any question to another server, is a problem of the check. */
async function visit(problem, size, address = '') {
  const page = await browser.newPage(size);
  page.leave = () => {
    page.problems.forEach((text) => problem(`in the browser: ${text}`));
    page.asked.filter((url) => !url.startsWith(server.url) && !url.startsWith('data:')).forEach((url) => problem(`the page asked another server: ${url}`));
  };
  await page.open(server.url + address);
  if (size.scripts !== false) await page.run(drawn).catch((error) => { page.leave(); throw error; });
  return page;
}

const checks = {
  async 'every text in both languages'(problem) {
    const counts = await Promise.all(PAGES.map(async (address) => {
      const page = await visit(problem, PC, address);
      const {pairs, wrong} = await page.run(() => {
        const wrong = [];
        const han = /\p{Script=Han}/u;
        const text = (element) => element.textContent.trim();
        // Only what stands in index.html: the script writes the dates of the year, both at once.
        const written = (element) => !element.closest('.weeks, table');
        const zh = [...document.querySelectorAll('.zh')].filter(written);
        const en = [...document.querySelectorAll('.en')].filter(written);
        for (const one of zh) {
          if (!one.nextElementSibling?.classList.contains('en')) wrong.push(`no English after "${text(one)}"`);
          if (!one.lang && !han.test(text(one))) wrong.push(`no Chinese in "${text(one)}"`);
        }
        for (const one of en) {
          if (!one.previousElementSibling?.classList.contains('zh')) wrong.push(`no Chinese before "${text(one)}"`);
          if (!text(one)) wrong.push(`an empty English text after "${text(one.previousElementSibling)}"`);
          if (!one.lang && han.test(text(one))) wrong.push(`Chinese in the English "${text(one)}"`);
        }
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const [words, around] = [walk.currentNode.data.trim(), walk.currentNode.parentElement];
          if (!around.closest('.zh, .en, script') && (han.test(words) || /[a-z]{2,}\s+[a-z]{2,}\s+[a-z]{2,}/i.test(words))) wrong.push(`only one language: "${words}"`);
        }
        return {pairs: zh.length, wrong};
      });
      wrong.forEach((text) => problem(`/${address}: ${text}`));
      page.leave();
      return pairs;
    }));
    return `${counts.join(', ')} texts`;
  },

  async 'links'(problem) {
    const found = new Map();
    for (const [file, text] of files) if (/\.(html|md)$/.test(file)) for (const [url] of text.matchAll(/https?:\/\/[^\s"'<>)\]`]+/g)) found.set(url.replace(/[.,]$/, ''), file);
    // This repo and its site are there as soon as anybody can read this. Before that, they aren't.
    const urls = [...found.keys()].filter((url) => !/^https:\/\/(waweiwoowu\.github\.io|github\.com\/waweiwoowu\/waweiwoowu\.github\.io)|^http:\/\/(127|localhost)/.test(url));
    // OpenStreetMap turns away a program that doesn't say what it is. 429 can also be a site that is asked too much at the
    // moment, often by others on GitHub's machines. That's no dead link.
    const headers = {'User-Agent': 'link-check/1.0'};
    const busy = [];
    await Promise.all(urls.map(async (url) => {
      let answer;
      for (let i = 0; i < 3 && !answer?.ok && answer?.status !== 429; i++) answer = await fetch(url, {headers, signal: AbortSignal.timeout(12_000)}).catch((error) => ({status: error.cause?.code ?? error.name}));
      if (answer.status === 429) busy.push(new URL(url).host);
      else if (!answer.ok) problem(`${found.get(url)}: ${url} answers ${answer.status}`);
    }));
    const within = await Promise.all(PAGES.map(async (address) => {
      const page = await visit(problem, PC, address);
      const {count, wrong} = await page.run(async () => {
        const links = [...document.querySelectorAll('a[href]')].filter((link) => link.origin === location.origin);
        const wrong = [];
        for (const {href, hash} of links) {
          const answer = await fetch(href);
          if (!answer.ok || (hash && !new DOMParser().parseFromString(await answer.text(), 'text/html').querySelector(hash))) wrong.push(href);
        }
        return {count: links.length, wrong};
      });
      wrong.forEach((href) => problem(`/${address} links to ${href}, which isn't there`));
      if (!count) problem(`/${address} has no link to another page here`);
      page.leave();
      return count;
    }));
    return `${urls.length} addresses, and ${within.reduce((sum, count) => sum + count, 0)} links from page to page${busy.length ? `, but ${busy.join(' and ')} had no time to answer` : ''}`;
  },

  async 'the picture above a shared link'(problem) {
    const pictures = await Promise.all(PAGES.map(async (address) => {
      const page = await visit(problem, PC, address);
      const {wrong, width, height, size} = await page.run(async () => {
        const says = (name) => document.querySelector(`meta[property="og:${name}"]`)?.content ?? '';
        const wrong = ['title', 'description', 'image'].filter((name) => !says(name)).map((name) => `the page has no og:${name}`);
        // Apps want the whole address. Here the picture comes from the server of this check.
        const own = new URL(document.querySelector('link[rel="canonical"]').href);
        if (own.pathname !== location.pathname || says('url') !== own.href) wrong.push(`it says that its address is ${own} and ${says('url')}`);
        if (!says('image').startsWith(`${own.origin}/`)) return {wrong: [...wrong, `og:image is "${says('image')}", and not an address on ${own.origin}`]};
        const answer = await fetch(says('image').slice(own.origin.length));
        if (!answer.ok) return {wrong: [...wrong, `${says('image')} answers ${answer.status}`]};
        const file = await answer.blob();
        const {width, height} = await createImageBitmap(file);
        if (!/^image\/(jpeg|png)$/.test(file.type)) wrong.push(`it is ${file.type}, which not every app shows`);
        if (`${width}` !== says('image:width') || `${height}` !== says('image:height')) wrong.push(`it is ${width} x ${height}, and the page says ${says('image:width')} x ${says('image:height')}`);
        return {wrong, width, height, size: file.size};
      });
      wrong.forEach((text) => problem(`/${address}: ${text}`));
      // WhatsApp's own docs say 600 kB. People who tried it say 300.
      if (size > 300_000) problem(`/${address}: it has ${size} bytes, and WhatsApp leaves out big ones`);
      page.leave();
      return `${width} x ${height}, ${Math.round(size / 1000)} kB`;
    }));
    return [...new Set(pictures)].join(' and ');
  },

  async 'no other repo, and no e-mail address'(problem) {
    const [repos, messages, branches, people] = await Promise.all([ask('gh', 'repo', 'list', 'waweiwoowu', '--limit', '500', '--json', 'name,visibility'), ask('git', 'log', '--all', '--format=%B'), ask('git', 'for-each-ref', '--format=%(refname)'), ask('git', 'log', '--all', '--format=%ae%n%ce')]);
    const others = JSON.parse(repos).filter(({name}) => !NAMED.includes(name));
    const plain = (text) => text.toLowerCase().replace(/[-_\s]+/g, '');
    for (const [place, text] of [...files.map(([file, text]) => [file, `${file}\n${text}`]), ['a commit message', messages], ['a branch', branches]]) {
      for (const {name} of others) if (plain(text).includes(plain(name))) problem(`${place} names ${name}`);
      for (const [address] of text.matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/gi)) if (!/noreply/.test(address)) problem(`${place} has an e-mail address`);
    }
    if (people.split('\n').some((address) => address && !/noreply/.test(address))) problem('a commit has an e-mail address that is not GitHub\'s no-reply one');
    // No numbers here: this line goes into public logs.
    return others.some(({visibility}) => visibility === 'PRIVATE') ? 'none' : 'none of the public ones. Only the owner\'s own gh knows the private ones';
  },

  'the cards turn by click': (problem) => turnByHand(problem, PC),
  'the cards turn by tap, 360 px wide': (problem) => turnByHand(problem, PHONE),

  async 'the cards turn by keyboard'(problem) {
    const page = await visit(problem, {...PC, calm: true});
    const at = () => page.run(() => {
      const one = document.activeElement;
      const card = one.closest('.card');
      return {card: card?.id, play: one.matches('.play'), button: one.matches('.turn'), back: Boolean(one.closest('.back')), turned: Boolean(card?.matches('.turned')), link: Boolean(card?.querySelector('.back a'))};
    });
    const cards = await page.run(() => [...document.querySelectorAll('.card')].map((card) => card.id));
    await page.press('Tab');
    await page.press('Tab');
    for (const card of cards) {
      await page.press('Tab');
      let here = await at();
      if (here.play) {
        await page.press('Tab');
        here = await at();
      }
      if (here.card !== card || !here.button) { problem(`Tab went to ${JSON.stringify(here)} instead of the button of ${card}`); break; }
      await page.press('Enter');
      here = await at();
      if (!here.turned) problem(`${card}: Enter didn't turn it`);
      if (here.link) {
        await page.press('Tab');
        if (!(await at()).back) problem(`${card}: Tab didn't reach the link on its back`);
        await page.press('Tab', true);
      }
      await page.press('Space');
      if ((await at()).turned) problem(`${card}: Space didn't turn it back`);
    }
    page.leave();
    return `${cards.length} cards, with Tab, Enter and Space`;
  },

  async 'nothing is cut off or covered'(problem) {
    const looks = [320, 360, 768, 1280].flatMap((width) => ['zh', 'en'].flatMap((language) => ['', WIDE].map((font) => ({width, language, font}))));
    await Promise.all(looks.map(async ({width, language, font}) => {
      const page = await visit(problem, {width, height: 800, calm: true}, `?lang=${language}`);
      await page.run((font) => { document.body.style.fontFamily = font; }, font);
      const look = (side) => page.run((side) => {
        const wrong = [];
        const box = (element) => element.getBoundingClientRect();
        const meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        if (document.documentElement.scrollWidth > innerWidth) wrong.push(`the page is ${document.documentElement.scrollWidth} px wide`);
        for (const card of document.querySelectorAll('.card')) {
          const face = card.querySelector(`.${side}`);
          if (face.scrollHeight > face.clientHeight + 1 || face.scrollWidth > face.clientWidth + 1) wrong.push(`${card.id}: its ${side} is cut off`);
          const texts = side === 'front' ? [...card.querySelectorAll('.title > *, .state, .rank')] : [...card.querySelectorAll('.back .links > *')];
          const buttons = [...card.querySelectorAll('.turn, .play')];
          for (const text of texts) if (buttons.some((button) => meet(box(text), box(button)))) wrong.push(`${card.id}: a button covers "${text.textContent.trim()}"`);
          if (buttons.length > 1 && meet(...buttons.map(box))) wrong.push(`${card.id}: its buttons cover each other`);
          if (side === 'front' && meet(box(card.querySelector('.title')), box(card.querySelector('.state')))) wrong.push(`${card.id}: the title runs into the label`);
        }
        return wrong;
      }, side);
      const wrong = await look('front');
      await page.run(turnAll);
      for (const text of [...wrong, ...await look('back')]) problem(`${width} px, ${language}${font && ', wide font'}: ${text}`);
      page.leave();
    }));
    await Promise.all(PAGES.slice(1).flatMap((address) => looks.map(async ({width, language, font}) => {
      const page = await visit(problem, {width, height: 800, calm: true}, `${address}?lang=${language}`);
      await page.run((font) => { document.body.style.fontFamily = font; }, font);
      const wrong = await page.run(() => {
        const wrong = [];
        const look = (when) => {
          if (document.documentElement.scrollWidth > innerWidth) wrong.push(`the page is ${document.documentElement.scrollWidth} px wide${when}`);
          for (const one of document.querySelectorAll('nav, .top, .top *, section :not(.ground, .ground *)')) if (one.clientWidth && one.scrollWidth > one.clientWidth + 1) wrong.push(`"${one.textContent.trim().slice(0, 30)}" is cut off${when}`);
          // A phone shows only the middle of a map. Each name has to be in there, and none on another.
          const box = (one) => one.getBoundingClientRect();
          const names = [...document.querySelectorAll('.ground text')].filter((one) => one.checkVisibility());
          const edge = names.length && box(names[0].closest('.ground'));
          names.forEach((one, i) => {
            const [a, text] = [box(one), one.textContent];
            if (a.left < edge.left || a.right > edge.right || a.top < edge.top || a.bottom > edge.bottom) wrong.push(`"${text}" is cut off on the map${when}`);
            // The boxes are higher than the letters.
            for (const other of names.slice(i + 1)) { const b = box(other); if (a.left < b.right && b.left < a.right && a.top + 4 < b.bottom && b.top + 4 < a.bottom) wrong.push(`"${text}" and "${other.textContent}" are on each other${when}`); }
          });
        };
        look('');
        for (const button of document.querySelectorAll('[data-secret], [data-walk]')) { button.click(); document.getElementById('go')?.click(); look(` after "${button.textContent}"`); }
        return wrong;
      });
      for (const text of wrong) problem(`${address} ${width} px, ${language}${font && ', wide font'}: ${text}`);
      page.leave();
    })));
    return `${looks.length * PAGES.length} looks, from 320 to 1280 px`;
  },

  async 'the texts stand out, day and night'(problem) {
    const ratios = await Promise.all(PAGES.flatMap((address) => [false, true].map(async (dark) => {
      const page = await visit(problem, {...PC, calm: true, dark}, address);
      await page.run(turnAll);
      const theme = await page.run(() => {
        for (const more of document.querySelectorAll('details')) more.open = true;
        document.querySelector('[data-secret], #go')?.click();
        return document.documentElement.dataset.theme;
      });
      const lowest = await page.run(faintest, 'body');
      if (theme !== (dark ? 'night' : 'day')) problem(`a ${dark ? 'dark' : 'light'} system gets /${address} by ${theme}`);
      if (lowest.ratio < 4.5) problem(`/${address} by ${theme}: "${lowest.text}" has a contrast of only ${lowest.ratio.toFixed(2)}`);
      page.leave();
      return [theme, lowest.ratio];
    })));
    return ['day', 'night'].map((theme) => `${theme} at least ${Math.min(...ratios.filter(([at]) => at === theme).map(([, ratio]) => ratio)).toFixed(1)}`).join(', ');
  },

  async 'the GitHub year'(problem) {
    const year = JSON.parse(readFileSync('site/activity.json', 'utf8'));
    await Promise.all([PC, PHONE].map(async (size) => {
      const page = await visit(problem, {...size, calm: true}, '?lang=en');
      const seen = await page.run(() => {
        document.querySelector('.weeks').scrollIntoView({block: 'center'});
        const cells = [...document.querySelectorAll('.week i')];
        const box = cells.at(-1).getBoundingClientRect();
        const sum = [...document.querySelectorAll('td')].reduce((sum, cell) => sum + +cell.textContent, 0);
        return {total: document.querySelector('.total').innerText, until: document.querySelector('.until').innerText, days: cells.length, sum, x: box.left + box.width / 2, y: box.top + box.height / 2};
      });
      const total = year.total.toLocaleString('en');
      const date = new Intl.DateTimeFormat('en', {dateStyle: 'long', timeZone: 'Asia/Taipei'}).format(new Date(year.updated));
      if (!seen.total.startsWith(`${total} `)) problem(`the page says "${seen.total}" instead of ${total}`);
      if (!seen.until.includes(date)) problem(`the page doesn't say ${date}`);
      if (seen.days !== year.days.length || seen.sum !== year.total) problem(`the page has ${seen.days} days with ${seen.sum}, instead of ${year.days.length} with ${year.total}`);
      // The last day, at the edge of the map, where its number could run out of the screen.
      await (size.touch ? page.hit(seen.x, seen.y) : page.hover(seen.x, seen.y));
      const tip = await page.run(() => {
        const tip = document.querySelector('.tip');
        const box = tip.getBoundingClientRect();
        return {text: tip.innerText, inside: box.width > 0 && box.left >= 0 && box.right <= innerWidth};
      });
      if (!tip.text.startsWith(`${year.days.at(-1)} on `) || !tip.inside) problem(`${size.width} px: pointing at the last day shows ${JSON.stringify(tip)}, not its ${year.days.at(-1)}`);
      page.leave();
    }));
    return `${year.total.toLocaleString('en')} on ${year.days.length} days, updated ${year.updated.slice(0, 10)}`;
  },

  async 'the switches, and that they are remembered'(problem) {
    const page = await visit(problem, {...PC, calm: true});
    const state = () => page.run(() => ({language: document.documentElement.lang, theme: document.documentElement.dataset.theme, chinese: [...document.querySelectorAll('.zh')].filter((one) => one.checkVisibility()).length, english: [...document.querySelectorAll('.en')].filter((one) => one.checkVisibility()).length}));
    const expect = async (when, language, theme) => {
      const is = await state();
      if (is.language !== language || is.theme !== theme || (language === 'en' ? is.chinese : is.english)) problem(`${when}: ${JSON.stringify(is)}`);
    };
    await expect('at first', 'zh-Hant-TW', 'day');
    for (const id of ['language', 'night']) await page.run((id) => document.getElementById(id).click(), id);
    await expect('after both switches', 'en', 'night');
    await page.open(server.url);
    await page.run(drawn);
    await expect('after loading again', 'en', 'night');
    for (const address of PAGES.slice(1)) {
      await page.open(server.url + address);
      await page.run(drawn);
      await expect(`on /${address}`, 'en', 'night');
    }
    page.leave();
    // Who came by a link to the English page gets English on the next one too, but a choice of their own counts for more.
    const guest = await visit(problem, {...PC, calm: true}, 'boardless/?lang=en');
    const language = async (address) => { await guest.open(server.url + address); await guest.run(drawn); return guest.run(() => document.documentElement.lang); };
    if (await language('') !== 'en') problem('a link to the English page is forgotten on the next one');
    await guest.run(() => document.getElementById('language').click());
    if (await language('?lang=en') !== 'en') problem('a link to the English page shows Chinese');
    if (await language('boardless/') === 'en') problem('a link to the English page counts more than the choice before');
    guest.leave();
    return 'Chinese and day at first, English and night after, on every page';
  },

  async 'without scripts'(problem) {
    const page = await visit(problem, {...PHONE, scripts: false});
    const wrong = await page.run(() => {
      const wrong = [];
      for (const card of document.querySelectorAll('.card')) {
        const [front, back] = ['.front', '.back'].map((side) => card.querySelector(side).getBoundingClientRect());
        if (!back.height || back.top < front.bottom) wrong.push(`${card.id}: its back can't be read`);
      }
      if (document.documentElement.scrollWidth > innerWidth) wrong.push('the page is too wide');
      for (const one of document.querySelectorAll('.play, dialog')) if (one.checkVisibility()) wrong.push(`what needs scripts is there: ${one.id}`);
      return wrong;
    });
    wrong.forEach(problem);
    page.leave();
    for (const address of PAGES.slice(1)) {
      const project = await visit(problem, {...PHONE, scripts: false}, address);
      const there = await project.run(() => [...document.querySelectorAll('h2, #no-seats, #no-walks')].every((one) => one.checkVisibility()) && ![...document.querySelectorAll('#seats, #walks, .switches')].some((one) => one.checkVisibility()));
      if (!there) problem(`/${address} doesn't say what is missing without scripts, or something else is`);
      project.leave();
    }
    return 'both sides can be read, and the pages of the projects';
  },

  async 'rounds of Avalon, played to the end'(problem) {
    const rounds = [
      {role: 'merlin', good: true, by: 'double clicks', size: PC, language: 'zh', other: 'en'},
      {role: 'percival', good: true, by: 'double taps', size: {...PHONE, dark: true}, language: 'en', busy: true},
      {role: 'servant', good: true, by: 'taps', size: {...PHONE, width: 320, height: 568}, language: 'zh', font: WIDE},
      {role: 'servant', good: true, by: 'taps', size: {...PHONE, width: 740, height: 360}, language: 'en'},
      {role: 'morgana', by: 'taps', size: {...PHONE, width: 320, height: 568}, language: 'en', font: WIDE},
      {role: 'assassin', by: 'keys', size: {...PC, dark: true}, language: 'en'},
    ];
    const played = await Promise.all(rounds.map(async ({size, font, busy, ...round}) => {
      const report = (text) => problem(`as ${round.role}, by ${round.by}: ${text}`);
      const page = await visit(report, {...size, calm: true, before: dealing(round.role, busy)}, `?lang=${round.language}`);
      if (font) await page.run((font) => { document.body.style.fontFamily = font; }, font);
      const end = await play(page, {...round, report, faintest}).catch((error) => { report(error.message); });
      page.leave();
      return end;
    }));
    if (!played.some((end) => end?.paused)) problem('no round shows that the computer players go on when the window opens again');
    return `${rounds.length} rounds, ${played.reduce((sum, end) => sum + (end?.presses ?? 0), 0)} presses, by mouse, finger and keyboard`;
  },

  async 'every station, drawn by chance'(problem) {
    const {stations, places} = JSON.parse(readFileSync('site/stations.json', 'utf8'));
    for (const {name, walks} of stations) {
      const all = walks.map(([place, minutes]) => ({...places[place], minutes}));
      for (let i = 0; i < 20; i++) {
        const shown = pages(all);
        if (shown.flat().length !== all.length || new Set(shown.flat()).size !== all.length) problem(`${name}: its pages don't have each place once`);
        if (shown.some((page) => page.length > 3 || page.some((one, k) => k && one.minutes < page[k - 1].minutes))) problem(`${name}: a page has more than three places, or not the nearest first`);
        if (new Set(shown[0].map(({kind}) => kind)).size < Math.min(3, new Set(all.map(({kind}) => kind)).size)) problem(`${name}: its first places are of one kind, though there are others`);
      }
    }

    const look = () => {
      const window = document.getElementById('station');
      const [chat, sign, near, options] = ['.chat', '.sign', '.places', '.options'].map((part) => window.querySelector(part));
      const box = (one) => one.getBoundingClientRect();
      const seen = (one) => one.checkVisibility();
      const wrong = [];
      for (const one of window.querySelectorAll('.head, .chat, .sign, .sign *, .bubble, .bubble a, .options *')) if (one.scrollWidth > one.clientWidth + 1 && one.clientWidth) wrong.push(`"${one.textContent.trim().slice(0, 30)}" is cut off`);
      if (box(sign).height < 80 || box(sign).top < box(chat).top || box(sign).bottom > box(near).top) wrong.push('the sign is not all there');
      const buttons = [...options.querySelectorAll('button, a')].filter(seen);
      for (const one of buttons) if (box(one).height < 44 || box(one).top < box(chat).top || box(one).bottom > innerHeight) wrong.push(`the button "${one.textContent.trim()}" is not all on the screen, or too small`);
      // Whoever scrolls down can read all of it.
      chat.scrollTop = chat.scrollHeight;
      if (box(near).bottom > (box(options).left > box(near).left ? innerHeight : box(options).top) + 1) wrong.push('the buttons cover the last line');
      chat.scrollTop = 0;
      const text = (one) => [...one.childNodes].filter((part) => part.nodeType === 3 || seen(part)).map((part) => part.textContent).join('');
      return {
        wrong,
        name: text(sign.querySelector('h3')),
        lines: [...sign.querySelectorAll('.line')].map(text),
        places: [...near.querySelectorAll('li a')].map((link) => ({name: text(link.querySelector('b')), walk: text(link.querySelector('small')), link: link.href})),
        food: options.querySelector('a:not([hidden])').href,
        others: seen(window.querySelector('#others')),
        focus: document.activeElement.id || document.activeElement.className,
      };
    };
    const byChance = '(() => { let last = 7; Math.random = () => (last = (last * 48271) % 2147483647) / 2147483647; })()';
    const visits = [
      {name: 'by mouse', size: PC, language: 'zh'},
      {name: 'by finger', size: {...PHONE, dark: true}, language: 'en'},
      {name: '320 px, wide font', size: {...PHONE, width: 320, height: 568}, language: 'zh', font: WIDE},
      {name: '320 px in English, wide font', size: {...PHONE, width: 320, height: 568}, language: 'en', font: WIDE},
      {name: 'a phone on its side', size: {...PHONE, width: 740, height: 360}, language: 'en'},
      {name: 'by keyboard', size: {...PC, dark: true}, language: 'zh', keys: true},
    ];
    await Promise.all(visits.map(async ({name, size, language, font, keys}) => {
      const report = (text) => problem(`${name}: ${text}`);
      const page = await visit(report, {...size, calm: true, before: byChance}, `?lang=${language}`);
      if (font) await page.run((font) => { document.body.style.fontFamily = font; }, font);
      const press = async (where) => {
        if (keys) {
          for (let i = 0; !await page.run((where) => document.activeElement === document.querySelector(where), where); i++) {
            if (i > 20) throw new Error(`Tab doesn't reach ${where}`);
            await page.press('Tab');
          }
          return page.press('Enter');
        }
        const at = await page.run((where) => {
          const one = document.querySelector(where);
          if (where === '#draw') one.scrollIntoView({block: 'center'});
          const {left, top, width, height} = one.getBoundingClientRect();
          return {x: left + width / 2, y: top + height / 2};
        }, where);
        return page.hit(at.x, at.y);
      };
      const see = async () => {
        const seen = await page.run(look);
        const station = stations.find((one) => seen.name === (language === 'zh' ? one.name : one.english));
        if (!station) throw new Error(`there is no station "${seen.name}"`);
        seen.wrong.forEach((text) => report(`${text}, at ${station.name}`));
        const lines = station.codes.map((code) => code + LINES[code.replace(/\d.*/, '')][language === 'zh' ? 0 : 1]);
        if (seen.lines.join() !== lines.join()) report(`${station.name} is on ${seen.lines}, and not on ${lines}`);
        for (const one of seen.places) {
          const found = station.walks.find(([place, minutes]) => {
            const {name, english, town} = places[place];
            return one.name.replace('🌙 ', '') === (language === 'zh' || name === english ? name : `${english} ${name}`) && one.walk === (language === 'zh' ? `走路約 ${minutes} 分鐘` : `${minutes} min walk`)
              && new URL(one.link).searchParams.get('query') === `${name} ${town}`;
          });
          if (!found || !one.link.startsWith('https://www.google.com/maps/search/?api=1&')) report(`${station.name} shows ${JSON.stringify(one)}`);
          one.place = found?.[0];
        }
        if (!new URL(seen.food).searchParams.get('query').includes(station.name)) report(`the food isn't near ${station.name}: ${seen.food}`);
        const {ratio, text} = await page.run(faintest, '#station');
        if (ratio < 4.5) report(`"${text}" has a contrast of only ${ratio.toFixed(2)}, at ${station.name}`);
        return {...seen, station};
      };
      await press('#draw');
      await page.run(() => new Promise((resolve) => { const look = () => (document.querySelector('#station .sign').hidden ? setTimeout(look, 20) : resolve()); look(); }));
      const drawn = [];
      // By keyboard only a few: there, a press takes a walk with Tab.
      for (let i = 0; i < (keys ? 6 : stations.length); i++) {
        if (i) await press('#again');
        if (i && keys && await page.run(() => document.activeElement.id) !== 'again') report('the keyboard lost its place');
        const first = await see();
        drawn.push(first.station);
        if (first.others !== first.station.walks.length > 3) report(`${first.station.name}: the button for other places is ${first.others ? '' : 'not '}there`);
        if (!first.others || (i % 8 && size !== PC)) continue;
        const met = first.places.map(({place}) => place);
        while (met.length < first.station.walks.length) {
          await press('#others');
          const more = await see();
          if (more.station !== first.station || !more.places.length || more.places.some(({place}) => met.includes(place))) { report(`${first.station.name}: other places are not others`); break; }
          met.push(...more.places.map(({place}) => place));
        }
        await press('#others');
        if ((await see()).places.map(({place}) => place).join() !== first.places.map(({place}) => place).join()) report(`${first.station.name}: after the last places, the first ones don't come back`);
      }
      if (new Set(drawn).size !== drawn.length) report('a station came again before all were there');
      if (keys) return page.leave();
      await press('#station .close');
      if (await page.run(() => document.getElementById('station').open)) report('the window doesn\'t close');
      await press('#draw');
      if ((await see()).station === drawn.at(-1)) report('the same station comes twice in a row');
      page.leave();
    }));
    return `${stations.length} of them with ${places.length} places, by mouse, finger and keyboard`;
  },

  async 'who notices a changed secret'(problem) {
    // By the rules of Avalon, and not by what the page finds out: seat 2 is Percival, 1 and 5 are evil, and 3 is Merlin.
    const secrets = {vote: [2], merlin: [2, 3, 4], evil: [1, 2, 5]};
    const visits = [{by: 'mouse', size: PC, language: 'zh'}, {by: 'finger', size: {...PHONE, dark: true}, language: 'en'}, {by: 'keyboard', size: PC, language: 'en', keys: true}];
    await Promise.all(visits.map(async ({by, size, language, keys}) => {
      const report = (text) => problem(`by ${by}: ${text}`);
      // An older phone has no Array.prototype.with.
      const page = await visit(report, {...size, calm: true, before: 'delete Array.prototype.with'}, `boardless/?lang=${language}`);
      const press = async (secret) => {
        const at = await page.run((secret, keys) => {
          const button = document.querySelector(`[data-secret="${secret}"]`);
          button.scrollIntoView({block: 'center'});
          if (keys) button.focus();
          const {left, top, width, height} = button.getBoundingClientRect();
          return {x: left + width / 2, y: top + height / 2, height};
        }, secret, Boolean(keys));
        if (at.height < 44) report(`the button for ${secret} is only ${at.height} px high`);
        return keys ? page.press('Enter') : page.hit(at.x, at.y);
      };
      const see = () => page.run(() => ({
        pressed: [...document.querySelectorAll('[data-secret][aria-pressed="true"]')].map((button) => button.dataset.secret).join(),
        answer: [...document.querySelectorAll('[data-answer]')].filter((one) => one.checkVisibility()).map((one) => one.dataset.answer).join(),
        phones: [...document.querySelectorAll('.phones li')].map((phone) => ({text: phone.innerText, notices: phone.matches('.notices'), marked: [...phone.querySelectorAll('.changed')].some((one) => one.checkVisibility())})),
      }));
      const first = await see();
      if (first.phones.length !== 5 || first.phones.some(({notices, marked}) => notices || marked)) report(`at first: ${JSON.stringify(first)}`);
      for (const [secret, who] of Object.entries(secrets)) {
        await press(secret);
        const seen = await see();
        if (seen.pressed !== secret || seen.answer !== secret) report(`after ${secret}, "${seen.pressed}" is pressed, and the answer is for "${seen.answer}"`);
        seen.phones.forEach(({text, notices, marked}, i) => {
          // The first line is the seat with its verdict. The others are what the seat sees.
          const lines = (text) => text.split('\n').slice(-3).join('\n');
          const differs = lines(text) !== lines(first.phones[i].text);
          if ([notices, marked, differs].some((is) => is !== who.includes(i + 1))) report(`after ${secret}, seat ${i + 1}: ${JSON.stringify({text, notices, marked, differs})}`);
        });
      }
      await press('evil');
      const last = await see();
      if (JSON.stringify(last) !== JSON.stringify(first)) report('a second press doesn\'t change the secret back');
      // From here to a round of Avalon, which opens at once, but not again when the page is loaded anew.
      if (!keys) {
        await page.run(() => document.querySelector('.ways .go').click());
        for (let i = 0; i < 50 && !await page.run(() => Boolean(document.querySelector('#round[open] #start')?.checkVisibility())).catch(() => false); i++) await new Promise((resolve) => { setTimeout(resolve, 100); });
        const round = await page.run(() => ({open: document.getElementById('round')?.open, hash: location.hash}));
        if (!round.open || round.hash) report(`"Play" leads to ${JSON.stringify(round)}`);
      }
      page.leave();
    }));
    return `${Object.keys(secrets).length} secrets, by mouse, finger and keyboard, and on to a round of Avalon`;
  },

  async 'the walks, in a straight line and on foot'(problem) {
    const {walks} = JSON.parse(readFileSync('site/adventopia/walks.json', 'utf8'));
    // What the page says about the bot has to be so: by its newest data, 寶藏巖 is as far as on the map here, and the gondola
    // is near 動物園 but not near 木柵.
    const {stations, places} = JSON.parse(readFileSync('site/stations.json', 'utf8'));
    const far = (station, place) => stations.find(({name}) => name === station)?.walks.find(([id]) => places[id].name.startsWith(place))?.[1];
    if (far('公館', '寶藏巖') !== walks.find(({id}) => id === 'gongguan').minutes) problem(`Adventopia has 寶藏巖 ${far('公館', '寶藏巖')} minutes from 公館`);
    if (far('木柵', '貓空纜車') || !far('動物園', '貓空纜車')) problem(`Adventopia has the gondola ${far('木柵', '貓空纜車')} minutes from 木柵, and ${far('動物園', '貓空纜車')} from 動物園`);

    // The line is as the crow flies, and both go at 5 km/h, as Adventopia's do.
    const looks = (metres) => Math.round(metres / 5000 * 60);
    const numbers = {zh: ['零', '一', '兩', '三', '四', '五', '六'], en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six']};
    const visits = [{by: 'mouse', size: PC, language: 'zh'}, {by: 'finger', size: {...PHONE, dark: true}, language: 'en'}, {by: 'keyboard', size: {...PC, calm: true}, language: 'en', keys: true}];
    await Promise.all(visits.map(async ({by, size, language, keys}) => {
      const report = (text) => problem(`by ${by}: ${text}`);
      const page = await visit(report, size, `adventopia/?lang=${language}`);
      const press = async (what) => {
        const at = await page.run((what, keys) => {
          const button = document.querySelector(what);
          button.scrollIntoView({block: 'center'});
          if (keys) button.focus();
          const {left, top, width, height} = button.getBoundingClientRect();
          return {x: left + width / 2, y: top + height / 2, height};
        }, what, Boolean(keys));
        if (at.height < 44) report(`${what} is only ${at.height} px high`);
        await (keys ? page.press('Enter') : page.hit(at.x, at.y));
        await page.run(still);
      };
      const see = () => page.run(() => {
        const part = (name) => document.querySelector(`.ground ${name}`);
        const length = (one) => { const copy = one.cloneNode(); copy.removeAttribute('pathLength'); return copy.getTotalLength(); };
        const ends = (one) => [0, 1].map((share) => one.getPointAtLength(one.getTotalLength() * share)).map(({x, y}) => [x, y]);
        const way = part('.route:not(.edge)');
        const style = getComputedStyle(way);
        return {
          pressed: [...document.querySelectorAll('[data-walk][aria-pressed="true"]')].map((button) => button.dataset.walk).join(),
          text: document.querySelector('.told [role="status"]').innerText.replace(/\s+/g, ' ').trim(),
          button: document.getElementById('go').innerText,
          way: style.visibility === 'visible' && parseFloat(style.strokeDashoffset) === 0,
          straight: length(part('.straight')), onFoot: length(way), from: ends(way), to: ends(part('.straight')),
        };
      });
      const words = (walk, walked) => {
        const km = (walk.metres / 1000).toFixed(1);
        const first = language === 'zh' ? [`直線 ${walk.straight} 公尺`, `${numbers.zh[looks(walk.straight)]}分鐘就到`] : [`${walk.straight} m in a straight line`, `like ${numbers.en[looks(walk.straight)]} minute`];
        return walked ? [...first, ...(language === 'zh' ? [`${walk.minutes} 分鐘`, `${km} 公里`] : [`${walk.minutes} minutes`, `${km} km`])] : first;
      };
      const expect = async (when, walk, walked) => {
        const seen = await see();
        if (seen.pressed !== walk.id) report(`${when}, "${seen.pressed}" is pressed`);
        if (seen.way !== walked) report(`${when}, the way is ${seen.way ? '' : 'not '}there`);
        for (const one of words(walk, walked)) if (!seen.text.includes(one)) report(`${when}, the page doesn't say "${one}", but "${seen.text}"`);
        if (!walked && seen.text.includes(`${walk.minutes} `)) report(`${when}, the page already says how long it takes`);
        // The drawing is as long as the walk, and goes from the one place to the other. Maps have their own small errors.
        if (Math.abs(seen.straight * walk.unit / walk.straight - 1) > 0.03 || Math.abs(seen.onFoot * walk.unit / walk.metres - 1) > 0.03) report(`${when}, the lines are ${Math.round(seen.straight * walk.unit)} and ${Math.round(seen.onFoot * walk.unit)} m long`);
        seen.from.forEach(([x, y], i) => { const off = Math.hypot(x - seen.to[i][0], y - seen.to[i][1]) * walk.unit; if (off > 30) report(`${when}, the way ends ${Math.round(off)} m from the place`); });
        return seen.button;
      };
      // The licence of the map asks for this, where people see it.
      if (!await page.run(() => [...document.querySelectorAll('.walk figcaption a')].some((link) => link.checkVisibility() && link.href === 'https://www.openstreetmap.org/copyright'))) report('the map doesn\'t say that it comes from OpenStreetMap');
      const button = await expect('at first', walks[0], false);
      for (const walk of [...walks.slice(1), walks[0]]) {
        await press(`[data-walk="${walk.id}"]`);
        await expect(`after ${walk.id}`, walk, false);
        await press('#go');
        if (await expect(`on foot, ${walk.id}`, walk, true) === button) report('the button doesn\'t say that it goes back');
      }
      await press('#go');
      if (await expect('after going back', walks[0], false) !== button) report('the button doesn\'t offer the walk again');
      // From here to a station, which is drawn at once, but not again when the page is loaded anew.
      if (!keys) {
        await page.run(() => document.querySelector('.ways .go').click());
        for (let i = 0; i < 50 && !await page.run(() => Boolean(document.querySelector('#station[open] .sign')?.checkVisibility())).catch(() => false); i++) await new Promise((resolve) => { setTimeout(resolve, 100); });
        const station = await page.run(() => ({open: document.getElementById('station')?.open, name: document.querySelector('#station .sign h3')?.innerText, hash: location.hash}));
        if (!station.open || !station.name || station.hash) report(`"Draw a metro station" leads to ${JSON.stringify(station)}`);
      }
      page.leave();
    }));
    return `${walks.length} walks, by mouse, finger and keyboard, and on to a station`;
  },

  async 'what doesn\'t load says so'(problem) {
    const own = await serve();
    const page = await browser.newPage({...PC, calm: true});
    await page.open(own.url);
    own.close();
    const seen = await page.run(async () => {
      document.getElementById('play').click();
      for (let i = 0; i < 50 && document.getElementById('no-round').hidden; i++) await new Promise((resolve) => { setTimeout(resolve, 100); });
      const {top, bottom} = document.getElementById('no-round').getBoundingClientRect();
      const window = document.getElementById('round').getBoundingClientRect();
      return {text: document.querySelector('#round .chat').innerText.trim(), inside: top >= window.top && bottom <= window.bottom};
    });
    if (!seen.text.startsWith('遊戲沒載入成功') || !seen.inside) problem(`without the game, the window says "${seen.text}"`);
    const station = await page.run(async () => {
      document.getElementById('round').close();
      document.getElementById('draw').click();
      for (let i = 0; i < 50 && document.getElementById('no-station').hidden; i++) await new Promise((resolve) => { setTimeout(resolve, 100); });
      return document.querySelector('#station .chat').innerText.trim();
    });
    if (!station.startsWith('車站沒載入成功') || station.includes('\n')) problem(`without the stations, the window says "${station}"`);
    const walks = await browser.newPage({...PHONE, before: 'window.fetch = () => Promise.reject(new Error("no connection"))'});
    await walks.open(`${server.url}adventopia/`);
    await walks.run(() => new Promise((resolve) => { setTimeout(resolve, 300); }));
    if (!await walks.run(() => document.getElementById('no-walks').checkVisibility() && !document.getElementById('walks').checkVisibility())) problem('without the maps, the page of Adventopia doesn\'t say so');
    return 'the game, the stations and the maps, and nothing else is there then';
  },

  async 'what Avalon says, and who wins'(problem) {
    const rounds = 400;
    const won = {good: 0, evil: 0};
    const read = (table, page, language, peeking = false) => {
      const {title = '', blocks = [], last = [], rows} = screen(table, {page, peeking}, language);
      const text = [title, ...blocks.flat(), ...last, ...rows.flat().map(({label}) => label)].join('\n');
      if (/undefined|null|NaN|\[object/.test(text)) problem(`a text with a hole: ${text}`);
      if (/\p{Script=Han}/u.test(text) === (language === 'en')) problem(`not in ${language}: ${text}`);
      // Who is who stays behind the button for it, until the Assassin looks for Merlin.
      if (page !== 'role' && !peeking && !/^(assassin|over)$/.test(table.view().stage) && /梅林|派西維爾|忠臣|刺客|莫甘娜|Merlin|Percival|Servant|Assassin|Morgana/.test(text)) problem(`a role is there for all to see: ${text}`);
    };
    for (let i = 0; i < rounds; i++) {
      // The other checks run at the same time, and get their turn between two rounds.
      await new Promise(setImmediate);
      const table = newTable(String(i));
      for (const language of ['zh', 'en']) read(table, 'role', language);
      for (let moves = 0; table.view().stage !== 'over'; moves++) {
        for (const language of ['zh', 'en']) { read(table, 'game', language, moves % 2 === 1); read(table, 'record', language); }
        // The visitor's seat plays by the same rules as the others here.
        table.playFor(table.waitsFor() ?? 1);
        if (moves > 300) return problem(`round ${i} never ends`);
      }
      for (const language of ['zh', 'en']) { read(table, 'game', language); read(table, 'review', language); }
      won[table.view().winner]++;
    }
    if (Math.min(won.good, won.evil) < rounds * 0.35) problem(`of ${rounds} rounds, good won ${won.good} and evil ${won.evil}: the computer players don't play well`);
    return `of ${rounds} rounds, good won ${won.good} and evil ${won.evil}`;
  },
};

/** Turns each card and turns it back, all at once, each in a page of its own. Pictures show which side is really in sight. */
async function turnByHand(problem, size) {
  const list = await visit(problem, size);
  const cards = await list.run(() => [...document.querySelectorAll('.card')].map((card) => card.id));
  await Promise.all(cards.map(async (card) => {
    const page = await visit(problem, size);
    const box = await page.run((card) => {
      document.getElementById(card).scrollIntoView({block: 'center'});
      const {left, top, width, height} = document.getElementById(card).getBoundingClientRect();
      return {left, top, width, height, down: scrollY};
    }, card);
    const [x, y] = [box.left + box.width / 2, box.top + box.height * 0.4];
    const look = async () => {
      await page.run(still);
      const turned = await page.run(() => [...document.querySelectorAll('.turn[aria-expanded="true"]')].map((button) => button.parentElement.id).join());
      return {turned, picture: await page.picture(undefined, {x: box.left + 20, y: box.top + box.down + 90, width: box.width - 40, height: 200})};
    };
    if (!size.touch) await page.hover(x, y);
    const before = await look();
    await page.hit(x, y);
    const after = await look();
    await page.hit(x, y);
    const again = await look();
    const [there, back] = [await browser.differ(before.picture, after.picture), await browser.differ(before.picture, again.picture)];
    if (after.turned !== card || there < 0.5) problem(`${card} didn't turn: turned is "${after.turned}", and ${Math.round(there * 100)} % of it looks different`);
    if (again.turned || back > 0.01) problem(`${card} didn't turn back: turned is "${again.turned}", and ${Math.round(back * 100)} % of it looks different`);
    page.leave();
  }));
  list.leave();
  return `${cards.length} cards, there and back`;
}

/** Of both sides of the page, of a round of Avalon at its first question, of a drawn station, and of the pages of the projects. */
async function takePictures(problem) {
  mkdirSync('screenshots', {recursive: true});
  await Promise.all([['pc', PC], ['phone', PHONE]].flatMap(([name, size]) => [['zh', false, false], ['en', true, true]].map(async ([language, dark, turned]) => {
    const page = await visit(problem, {...size, calm: true, dark}, `?lang=${language}`);
    if (turned) await page.run(turnAll);
    await page.picture(`screenshots/${name}-${language}-${dark ? 'night' : 'day'}${turned ? '-turned' : ''}.png`);
    const round = await visit(problem, {...size, calm: true, dark, before: dealing('percival')}, `?lang=${language}`);
    await play(round, {by: size.touch ? 'taps' : 'clicks', good: true, language, report: problem, faintest, first: async () => {
      await round.picture(`screenshots/${name}-${language}-${dark ? 'night' : 'day'}-avalon.png`, {x: 0, y: await round.run(() => scrollY), width: size.width, height: size.height});
    }});
    const trip = await visit(problem, {...size, calm: true, dark}, `?lang=${language}`);
    await trip.run(() => new Promise((resolve) => {
      document.getElementById('draw').click();
      const look = () => (document.querySelector('#station .sign').hidden ? setTimeout(look, 20) : resolve());
      look();
    }));
    await trip.picture(`screenshots/${name}-${language}-${dark ? 'night' : 'day'}-station.png`, {x: 0, y: await trip.run(() => scrollY), width: size.width, height: size.height});
    for (const address of PAGES.slice(1)) {
      const project = await visit(problem, {...size, calm: true, dark}, `${address}?lang=${language}`);
      if (turned) await project.run(() => document.querySelector('[data-secret="merlin"], #go').click());
      await project.picture(`screenshots/${name}-${language}-${dark ? 'night' : 'day'}-${address.slice(0, -1)}.png`);
    }
  })));
  return 'in screenshots/';
}

let failures = 0;
const run = async ([name, work]) => {
  const problems = [];
  const note = await work((text) => problems.push(text)).catch((error) => { problems.push(error.message); });
  failures += problems.length;
  console.log(problems.length ? `FAIL  ${name}\n${problems.map((text) => `        ${text}`).join('\n')}` : `ok    ${name}: ${note}`);
};
await Promise.all(Object.entries(checks).map(run));
if (process.argv.includes('--pictures')) await run(['the pictures', takePictures]);
await browser.close();
server.close();
console.log(failures ? `FAIL: ${failures} problem${failures > 1 ? 's' : ''}` : `PASS: ${Object.keys(checks).length} checks`);
process.exitCode = failures ? 1 : 0;
