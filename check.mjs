// The one command that proves the site: node check.mjs
//
// It opens the page in the Chrome or Edge of this PC and uses it as people do, with a mouse, a finger and a keyboard. It
// also tries every link, and looks for names that must not be in this repo. With --pictures it also takes pictures of the
// page, into screenshots/.
import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {promisify} from 'node:util';
import {startBrowser} from './scripts/browser.mjs';
import {serve} from './scripts/serve.mjs';

process.chdir(import.meta.dirname);

/** The repos of the owner that may be named here. Any other one stays out, and docs/brief.md says so. */
const NAMED = ['waweiwoowu.github.io', 'boardless-bot', 'adventopia', 'kpop-galaxy', 'youtube-media-downloader', 'media-fetcher', 'hanabi-iamjeff'];
const PC = {width: 1280, height: 900};
const PHONE = {width: 360, height: 740, touch: true};

const ask = async (program, ...words) => (await promisify(execFile)(program, words, {encoding: 'utf8', maxBuffer: 1 << 26})).stdout;
if (!existsSync('site/activity.json')) await import('./scripts/activity.mjs');
const [browser, server, listed] = await Promise.all([startBrowser(), serve(), ask('git', 'ls-files', '-co', '--exclude-standard')]);
const files = listed.split('\n').filter((file) => file && existsSync(file)).map((file) => [file, readFileSync(file, 'utf8')]);

// What the checks do inside the page.
const drawn = () => new Promise((resolve, reject) => {
  const until = Date.now() + 5000;
  const look = () => {
    if (!document.getElementById('numbers').hidden) resolve();
    else if (Date.now() > until) reject(new Error('the heat map was not there after 5 seconds'));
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

/** Opens the page. Whatever goes wrong in it, or any question to another server, is a problem of the check. */
async function visit(problem, size, address = '') {
  const page = await browser.newPage(size);
  await page.open(server.url + address);
  if (size.scripts !== false) await page.run(drawn);
  page.leave = () => {
    page.problems.forEach((text) => problem(`in the browser: ${text}`));
    page.asked.filter((url) => !url.startsWith(server.url) && !url.startsWith('data:')).forEach((url) => problem(`the page asked another server: ${url}`));
  };
  return page;
}

const checks = {
  async 'every text in both languages'(problem) {
    const page = await visit(problem, PC);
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
    wrong.forEach(problem);
    page.leave();
    return `${pairs} texts`;
  },

  async 'links'(problem) {
    const found = new Map();
    for (const [file, text] of files) if (/\.(html|md)$/.test(file)) for (const [url] of text.matchAll(/https?:\/\/[^\s"'<>)\]`]+/g)) found.set(url.replace(/[.,]$/, ''), file);
    // This repo and its site are there as soon as anybody can read this. Before that, they aren't.
    const urls = [...found.keys()].filter((url) => !/^https:\/\/(waweiwoowu\.github\.io|github\.com\/waweiwoowu\/waweiwoowu\.github\.io)|^http:\/\/(127|localhost)/.test(url));
    await Promise.all(urls.map(async (url) => {
      let answer;
      for (let i = 0; i < 3 && !answer?.ok; i++) answer = await fetch(url, {signal: AbortSignal.timeout(12_000)}).catch((error) => ({status: error.cause?.code ?? error.name}));
      if (!answer.ok) problem(`${found.get(url)}: ${url} answers ${answer.status}`);
    }));
    return `${urls.length} addresses`;
  },

  async 'no other repo, and no e-mail address'(problem) {
    const [repos, messages, branches, people] = await Promise.all([ask('gh', 'repo', 'list', 'waweiwoowu', '--limit', '500', '--json', 'name,visibility'), ask('git', 'log', '--all', '--format=%B'), ask('git', 'for-each-ref', '--format=%(refname)'), ask('git', 'log', '--all', '--format=%ae%n%ce')]);
    const others = JSON.parse(repos).filter(({name}) => !NAMED.includes(name));
    const plain = (text) => text.toLowerCase().replace(/[-_\s]+/g, '');
    for (const [place, text] of [...files.map(([file, text]) => [file, `${file}\n${text}`]), ['a commit message', messages], ['a branch', branches]]) {
      for (const {name} of others) if (plain(text).includes(plain(name))) problem(`${place} names ${name}`);
      for (const [address] of text.matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)) if (!/noreply/.test(address)) problem(`${place} has an e-mail address`);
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
      return {card: card?.id, button: one.matches('.turn'), back: Boolean(one.closest('.back')), turned: Boolean(card?.matches('.turned')), link: Boolean(card?.querySelector('.back a'))};
    });
    const cards = await page.run(() => [...document.querySelectorAll('.card')].map((card) => card.id));
    await page.press('Tab');
    await page.press('Tab');
    for (const card of cards) {
      await page.press('Tab');
      let here = await at();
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
    // Each visitor has the font of their own system. The second one here is about as wide as they get.
    const looks = [320, 360, 768, 1280].flatMap((width) => ['zh', 'en'].flatMap((language) => ['', 'Verdana, "DejaVu Sans"'].map((font) => ({width, language, font}))));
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
          for (const text of texts) if (meet(box(text), box(card.querySelector('.turn')))) wrong.push(`${card.id}: the button covers "${text.textContent.trim()}"`);
          if (side === 'front' && meet(box(card.querySelector('.title')), box(card.querySelector('.state')))) wrong.push(`${card.id}: the title runs into the label`);
        }
        return wrong;
      }, side);
      const wrong = await look('front');
      await page.run(turnAll);
      for (const text of [...wrong, ...await look('back')]) problem(`${width} px, ${language}${font && ', wide font'}: ${text}`);
      page.leave();
    }));
    return `${looks.length} looks, from 320 to 1280 px`;
  },

  async 'the texts stand out, day and night'(problem) {
    const ratios = await Promise.all([false, true].map(async (dark) => {
      const page = await visit(problem, {...PC, calm: true, dark});
      const [theme, lowest] = await page.run(() => {
        document.querySelectorAll('.turn').forEach((button) => button.click());
        document.querySelector('details').open = true;
        const parts = (color) => color.match(/[\d.]+/g).map(Number);
        const light = (color) => { const [r, g, b] = parts(color).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        let lowest = {ratio: 99};
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const one = walk.currentNode.parentElement;
          // On a picture there is no one color to compare with. Those texts are white on a dark veil.
          if (!walk.currentNode.data.trim() || !one.checkVisibility() || one.closest('.front, .top, .unseen')) continue;
          let under = one;
          while (under && (parts(getComputedStyle(under).backgroundColor)[3] ?? 1) === 0) under = under.parentElement;
          const [a, b] = [light(getComputedStyle(one).color), light(getComputedStyle(under ?? document.body).backgroundColor)].sort((x, y) => y - x);
          const ratio = (a + 0.05) / (b + 0.05);
          if (ratio < lowest.ratio) lowest = {ratio, text: walk.currentNode.data.trim()};
        }
        return [document.documentElement.dataset.theme, lowest];
      });
      if (theme !== (dark ? 'night' : 'day')) problem(`a ${dark ? 'dark' : 'light'} system gets the page by ${theme}`);
      if (lowest.ratio < 4.5) problem(`by ${theme}, "${lowest.text}" has a contrast of only ${lowest.ratio.toFixed(2)}`);
      page.leave();
      return `${theme} at least ${lowest.ratio.toFixed(1)}`;
    }));
    return ratios.join(', ');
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
    page.leave();
    return 'Chinese and day at first, English and night after';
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
      return wrong;
    });
    wrong.forEach(problem);
    page.leave();
    return 'both sides can be read';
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

async function takePictures() {
  mkdirSync('screenshots', {recursive: true});
  await Promise.all([['pc', PC], ['phone', PHONE]].flatMap(([name, size]) => [['zh', false, false], ['en', true, true]].map(async ([language, dark, turned]) => {
    const page = await visit(() => {}, {...size, calm: true, dark}, `?lang=${language}`);
    if (turned) await page.run(turnAll);
    await page.picture(`screenshots/${name}-${language}-${dark ? 'night' : 'day'}${turned ? '-turned' : ''}.png`);
  })));
  console.log('Pictures: screenshots/');
}

let failures = 0;
await Promise.all(Object.entries(checks).map(async ([name, work]) => {
  const problems = [];
  const note = await work((text) => problems.push(text)).catch((error) => { problems.push(error.message); });
  failures += problems.length;
  console.log(problems.length ? `FAIL  ${name}\n${problems.map((text) => `        ${text}`).join('\n')}` : `ok    ${name}: ${note}`);
}));
if (process.argv.includes('--pictures')) await takePictures();
await browser.close();
server.close();
console.log(failures ? `FAIL: ${failures} problem${failures > 1 ? 's' : ''}` : `PASS: ${Object.keys(checks).length} checks`);
process.exitCode = failures ? 1 : 0;
