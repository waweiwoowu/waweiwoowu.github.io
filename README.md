# waweiwoowu.github.io

The code of [my page](https://waweiwoowu.github.io/), for friends and other developers. Cards that turn over show what
I make, why, and what was hard about it. Below them is my year on GitHub, with new numbers once a day. Two cards work
right on the page:

- **Play a round of Avalon** against four computer players, with the rules and the screens of
  [Boardless](https://github.com/waweiwoowu/boardless-bot).
- **Draw a metro station** around Taipei, with what is near it, as [Adventopia](https://github.com/waweiwoowu/adventopia)
  does.

Two projects have a page of their own, about how they are made and tested:

- **[Boardless](https://waweiwoowu.github.io/boardless/):** five phones show the same moment of a game. Change a secret,
  and see who notices.
- **[Adventopia](https://waweiwoowu.github.io/adventopia/):** three places that look near a metro station on a map. Walk
  there, and see how far it is.

It speaks 繁體中文 and English, by day and by night. It's plain HTML, CSS and JavaScript, with no packages and no build
step. It sets no cookies and asks no other server for anything.

## See it on your PC

You need [Node.js](https://nodejs.org/) 24.

```
node scripts/serve.mjs
```

Then open http://127.0.0.1:4173/. The stations and the GitHub year aren't in git, and the page says so until you fetch
them. The second one takes the [GitHub CLI](https://cli.github.com/), signed in:

```
node scripts/adventopia.mjs
node scripts/activity.mjs
```

## Check it

```
node check.mjs
```

This opens the pages in Chrome or Edge and uses them as people do: with a mouse, a finger and a keyboard, on a wide
screen and a narrow phone, in both languages, by day and by night, and without scripts. It plays whole rounds of Avalon,
draws every station, changes every secret, takes every walk, and tries every link. It needs the GitHub CLI as well. In
less than a minute the last line says `PASS`. With `--pictures`, it also puts pictures of the pages in `screenshots/`.

## What is where

| | |
|---|---|
| [`site/`](site) | All that is published. Every text is in the [`index.html`](site/index.html) of its page, in both languages, except the game's and the stations' |
| [`site/boardless/`](site/boardless) | The page of Boardless. [`seats.js`](site/boardless/seats.js) has the five phones and the secrets, and [`project.css`](site/project.css) the looks for a page like this |
| [`site/adventopia/`](site/adventopia) | The page of Adventopia. [`walks.js`](site/adventopia/walks.js) draws the three walks |
| [`scripts/walks.mjs`](scripts/walks.mjs) | Makes `site/adventopia/walks.json`: the three maps, and how long the walks take |
| [`site/table.js`](site/table.js), [`site/round.js`](site/round.js) | The round of Avalon: what the visitor sees of it, and how that gets on the page |
| [`scripts/boardless.mjs`](scripts/boardless.mjs) | Makes `site/avalon.js` from a release of Boardless: the rules, the screens and the computer players |
| [`site/station.js`](site/station.js) | The draw: which station, which places first, and how they get on the page |
| [`scripts/adventopia.mjs`](scripts/adventopia.mjs) | Fetches the stations worth a trip and their places from Adventopia, as they are there now |
| [`scripts/draw.mjs`](scripts/draw.mjs) | Draws the pictures on the cards, and the one that LINE and others show above a link to the page |
| [`scripts/activity.mjs`](scripts/activity.mjs) | Fetches the GitHub year: a number for each day, and nothing else |
| [`check.mjs`](check.mjs) | The check. In [`scripts/play.mjs`](scripts/play.mjs) is its visitor who plays Avalon |
| [`.github/workflows/site.yml`](.github/workflows/site.yml) | Checks every pull request, and publishes `site/` after every merge and once a day |

What it can do now, and what may come next: [status](docs/status.md). Before you change something:
[the guide](AGENTS.md). How it began: [the brief](docs/brief.md).

## Thanks

The cards were inspired by [the site of a friend, Chou YangEn](https://chouyangen.github.io/). None of its code, texts or
pictures are in here. *The Resistance: Avalon* was designed by Don Eskridge and is published by Indie Boards & Cards, who
have no part in this. What is here is under the [MIT licence](LICENSE).

The stations and their places, in `site/stations.json`, are Adventopia's and under the
[Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). They are made from the map of the ©
[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and from open data of Taiwan's Tourism
Administration: [sources and licences](https://github.com/waweiwoowu/adventopia/blob/main/docs/data.md#sources-and-licences).

The three walks, in `site/adventopia/walks.json`, are made from the same map and under the same licence. The map of a hike,
`site/adventopia/hike.jpg`, is one of Adventopia's. It's made from OpenStreetMap too, and from the terrain model of Taiwan's
Ministry of the Interior.
