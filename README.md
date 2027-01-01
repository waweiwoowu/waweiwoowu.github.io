# waweiwoowu.github.io

The code of [my page](https://waweiwoowu.github.io/), for friends and other developers. Cards that turn over show what
I make, why, and what was hard about it. Below them is my year on GitHub, with new numbers every morning.

It speaks 繁體中文 and English, by day and by night. It's plain HTML, CSS and JavaScript, with no packages and no build
step. It sets no cookies and asks no other server for anything.

## See it on your PC

You need [Node.js](https://nodejs.org/) 24.

```
node scripts/serve.mjs
```

Then open http://127.0.0.1:4173/. Where the GitHub year belongs, it says that it can't read the numbers, until you fetch
them. That takes the [GitHub CLI](https://cli.github.com/), signed in:

```
node scripts/activity.mjs
```

## Check it

```
node check.mjs
```

This opens the page in Chrome or Edge and uses it as people do: with a mouse, a finger and a keyboard, on a wide screen
and a narrow phone, in both languages, by day and by night, and without scripts. It also tries every link, and needs the
GitHub CLI as well. After about 15 seconds the last line says `PASS`. With `--pictures`, it also puts pictures of the
page in `screenshots/`.

## What is where

| | |
|---|---|
| [`site/`](site) | All that is published. Every text is in [`index.html`](site/index.html), in both languages |
| [`scripts/draw.mjs`](scripts/draw.mjs) | Draws the pictures on the cards |
| [`scripts/activity.mjs`](scripts/activity.mjs) | Fetches the GitHub year: a number for each day, and nothing else |
| [`check.mjs`](check.mjs) | The check |
| [`.github/workflows/site.yml`](.github/workflows/site.yml) | Checks every pull request, and publishes `site/` after every merge and every morning |

What it can do now, and what may come next: [status](docs/status.md). Before you change something:
[the guide](AGENTS.md). How it began: [the brief](docs/brief.md).

## Thanks

The cards were inspired by [the site of a friend, Chou YangEn](https://chouyangen.github.io/). None of its code, texts or
pictures are in here. What is here is under the [MIT licence](LICENSE).
