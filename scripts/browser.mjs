// Drives the Chrome or Edge of this PC through its debugging port, with nothing but Node.
import {spawn} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';

const PROGRAMS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const KEYS = {Tab: 9, Enter: 13, Space: 32};

/** Starts a browser without a window. Each page that it opens has a storage of its own. */
export async function startBrowser() {
  const program = PROGRAMS.find((path) => path && existsSync(path));
  if (!program) throw new Error('Found no Chrome and no Edge. Put the path of one in CHROME.');
  const profile = mkdtempSync(join(tmpdir(), 'site-check-'));
  const quiet = ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'];
  // GitHub's runners forbid the sandbox. There the browser only ever opens this site.
  const child = spawn(program, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, ...quiet, ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], {stdio: 'ignore'});
  const gone = new Promise((resolve) => child.once('exit', resolve));

  const note = join(profile, 'DevToolsActivePort');
  let address;
  for (let i = 0; !address; i++) {
    if (i > 200) { child.kill(); throw new Error(`${program} didn't start within 20 seconds`); }
    await wait(100);
    const [port, path] = existsSync(note) ? readFileSync(note, 'utf8').split('\n') : [];
    if (path) address = `ws://127.0.0.1:${port}${path}`;
  }

  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('no answer from the browser')); });
  const waiting = new Map();
  const listeners = new Map();
  let last = 0;
  socket.onmessage = ({data}) => {
    const {id, sessionId, method, params, result, error} = JSON.parse(data);
    if (!id) return listeners.get(sessionId)?.(method, params);
    const {resolve, reject} = waiting.get(id);
    waiting.delete(id);
    return error ? reject(new Error(error.message)) : resolve(result);
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    waiting.set(++last, {resolve, reject});
    socket.send(JSON.stringify({id: last, method, params, sessionId}));
  });

  /**
   * A page of this size. `problems` fills with what went wrong in it, and `asked` with every address that it asked for.
   * `before` is a script that runs in it before its own.
   */
  async function newPage({width, height, touch = false, scripts = true, calm = false, dark = false, before = undefined}) {
    const {browserContextId} = await send('Target.createBrowserContext');
    const {targetId} = await send('Target.createTarget', {url: 'about:blank', browserContextId, newWindow: true});
    const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
    const tell = (method, params) => send(method, params, sessionId);
    const problems = [];
    const asked = [];
    let loaded;
    listeners.set(sessionId, (method, params) => {
      if (method === 'Page.loadEventFired') loaded?.();
      if (method === 'Runtime.exceptionThrown') problems.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
      if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push(`${params.entry.text} ${params.entry.url ?? ''}`);
      if (method === 'Network.requestWillBeSent') asked.push(params.request.url);
    });
    await Promise.all(['Page', 'Runtime', 'Log', 'Network'].map((part) => tell(`${part}.enable`)));
    await tell('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch});
    await tell('Emulation.setTouchEmulationEnabled', {enabled: touch});
    await tell('Emulation.setFocusEmulationEnabled', {enabled: true});
    await tell('Emulation.setScriptExecutionDisabled', {value: !scripts});
    if (before) await tell('Page.addScriptToEvaluateOnNewDocument', {source: before});
    await tell('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: dark ? 'dark' : 'light'}, {name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference'}]});

    /** Runs a function in the page, and brings back what it returns. */
    const run = async (work, ...given) => {
      const {result, exceptionDetails} = await tell('Runtime.evaluate', {expression: `(${work})(...${JSON.stringify(given)})`, awaitPromise: true, returnByValue: true});
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };
    return {
      problems,
      asked,
      run,
      async open(url) {
        const done = new Promise((resolve) => { loaded = resolve; });
        await tell('Page.navigate', {url});
        await done;
      },
      async press(key, shift = false) {
        const text = {Enter: '\r', Space: ' '}[key];
        const event = {key: key === 'Space' ? ' ' : key, code: key, windowsVirtualKeyCode: KEYS[key], modifiers: shift ? 8 : 0};
        await tell('Input.dispatchKeyEvent', {type: text ? 'keyDown' : 'rawKeyDown', text, ...event});
        await tell('Input.dispatchKeyEvent', {type: 'keyUp', ...event});
      },
      /** A click with the mouse, or a tap with a finger on a page that has touch. Or several quick ones. */
      async hit(x, y, times = 1) {
        if (!touch) await tell('Input.dispatchMouseEvent', {type: 'mouseMoved', x, y});
        // All sent at once. Otherwise the second half of a double click would come late whenever this program is busy.
        await Promise.all(Array.from({length: times}, (_, i) => (touch
          ? ['touchStart', 'touchEnd'].map((type) => tell('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchStart' ? [{x, y}] : []}))
          : ['mousePressed', 'mouseReleased'].map((type) => tell('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: i + 1})))).flat());
      },
      hover: (x, y) => tell('Input.dispatchMouseEvent', {type: 'mouseMoved', x, y}),
      /** A picture of the whole page into a file (.png or .jpg), or of a part that is on the screen, to compare it. */
      async picture(path, part = undefined) {
        const clip = part ?? {x: 0, y: 0, width, height: await run(() => document.documentElement.scrollHeight)};
        const {data} = await tell('Page.captureScreenshot', {...(path?.endsWith('.jpg') ? {format: 'jpeg', quality: 90} : {format: 'png'}), captureBeyondViewport: !part, clip: {...clip, scale: 1}});
        if (path) writeFileSync(path, Buffer.from(data, 'base64'));
        return data;
      },
    };
  }

  let blank;
  /**
   * How much of two pictures is clearly different, from 0 to 1. To ask whether they are equal would be too strict: even
   * two pictures of the same thing differ in a few pixels, by one step of color.
   */
  async function differ(...pictures) {
    blank ??= newPage({width: 100, height: 100});
    return (await blank).run(async (...pictures) => {
      const [one, two] = await Promise.all(pictures.map(async (data) => {
        const image = Object.assign(new Image(), {src: `data:image/png;base64,${data}`});
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
        canvas.drawImage(image, 0, 0);
        return canvas.getImageData(0, 0, image.width, image.height).data;
      }));
      let different = 0;
      for (let i = 0; i < one.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(one[i + k] - two[i + k]) > 24)) different++;
      return different / (one.length / 4);
    }, ...pictures);
  }

  return {
    newPage,
    differ,
    async close() {
      send('Browser.close').catch(() => {});
      // Without a ref, so that this doesn't hold up whoever is done.
      await Promise.race([gone, wait(5000, undefined, {ref: false}).then(() => child.kill())]);
      try { rmSync(profile, {recursive: true, force: true, maxRetries: 10, retryDelay: 200}); } catch { /* Windows cleans its temp folder */ }
    },
  };
}
