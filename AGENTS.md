# waweiwoowu.github.io: what you must know before you change it

A static site about what its owner makes, for friends and other developers: a page with cards, and one each for
Boardless and Adventopia. The repo is public, and with it every branch, commit message and pull request. What is where:
[`README.md`](README.md#what-is-where). What is next: [`docs/status.md`](docs/status.md).

## Commands

```
node scripts/serve.mjs       # the page, on http://127.0.0.1:4173/
node check.mjs --pictures    # every check, and pictures of the page in screenshots/
node scripts/draw.mjs        # draws the pictures again: on the cards, and above a shared link
node scripts/activity.mjs    # fetches the GitHub year again
node scripts/adventopia.mjs  # fetches the stations again, as they are on Adventopia's main branch
node scripts/boardless.mjs   # makes site/avalon.js again, from the release of Boardless that it names
node scripts/walks.mjs …     # makes the three maps on Adventopia's page again: the script says what it needs
```

Run the check on the owner's PC before you push. GitHub runs it too, but can't see the private repos there, so it can't
notice their names. After a change that people see, look at the pictures yourself.

## Never

- Name a project of the owner that isn't in `NAMED` in `check.mjs`: not on the page, in a file, a branch, a commit
  message or a pull request. Don't write down which ones to leave out either: that list would name them. Only the owner
  gives a project a card.
- The owner's real name, photo or e-mail address.
- Private code, or data of real people: players, chats, file lists.
- Code, texts or pictures from the site that inspired this one. The line that thanks its owner stays.
- Role pictures without the artist's OK, photos of idols, covers, lyrics.
- Anything from another server, such as a font, a script or a counter. The page's Content-Security-Policy forbids it.

## Traps

**Texts**

- Every text in an `index.html` stands there twice, `.zh` and right after it `.en`. The script only sets the language of the
  page, and the styles show one of the two. The game's own texts are pairs in `table.js`, and the rest comes from Boardless.
  The names of stations and places come from Adventopia.
- What a card or a page claims comes from that project's own docs or from a test. Look there before you change it. A number
  that stands out needs a second source, even if a script measured it: "87 m away, and a 33-minute walk" was a gap in the
  map.

**Cards**

- The button comes first in the HTML, so that Tab reaches it before the link on the back. The side that looks away is
  `inert`.
- Each visitor has another font, and some are much wider than the one here. The check tries a wide one too.
- The check sees only Chrome or Edge, and many visitors have an iPhone. Safari breaks Chinese lines elsewhere, for one. A
  change of the styles needs a look there too.
- Without scripts, both sides stand one below the other. Styles that need the script start with `.js`.
- The pictures come from `draw.mjs`. Change them there and not in the files.

**The picture above a shared link**

- Apps keep it under its address. A new picture needs a new file name, or people go on seeing the old one.
- Telegram shows all of it, and LINE cuts a little off the sides. Others may cut out a square, so what matters stands in
  the middle one, and can be read at 300 px.
- It takes the fonts of the PC that draws it. Commit it only when the drawing has changed.

**The round of Avalon**

- `site/avalon.js` is made by a script. What is wrong in it is wrong in Boardless, so it gets put right there.
- A computer player decides from what its own seat may see. Never give it the whole table, and never show the visitor more
  than their seat's view.
- A vote or a card can't be taken back. So a button takes no press in its first moment (`MOMENT`): that was half of a double
  click, or meant for the button before. What counts is when the finger was there (`event.timeStamp`), because a busy phone
  hears of it later. And a button that doesn't change must stay the same element, or a press gets lost when a computer
  player moves in the middle of it.
- The window's `close` event can come after it is open again. Ask `round.open` instead.
- Older iPhones can't even read a script with a lookbehind in a pattern, such as `(?<=`, and the game wouldn't load.

**The page of a project**

- It shares `style.css` and `app.js` with the page of cards. A new page goes in `PAGES` in `check.mjs`, or most checks
  don't look at it.
- The five phones show what Boardless says, and mark whoever gets something else than before. The answers under the buttons
  are written by hand, and `check.mjs` knows from the rules who may notice. After a new release of Boardless, all three
  must still agree. If they don't, look first whether Boardless gives a secret away.
- A link to `/#round` opens the round of Avalon, and one to `/#station` draws a station.
- The three walks on Adventopia's page are measured as the bot measures, on its own map. The texts beside them are written
  by hand, and `check.mjs` compares them with `walks.json` and with the bot's newest data. If the two disagree, make the
  maps again and then look at the texts.
- A phone shows only the square in the middle of such a map, so the whole walk and every name must be in there.
- "© OpenStreetMap contributors" stays under the maps. The licence asks for it.

**The drawn station**

- `site/stations.json` isn't in git. GitHub fetches it for each publishing, so a place that closes in Adventopia goes here
  too. What is wrong in it gets put right there.
- If Adventopia changes the form of its data, or opens a line that `station.js` doesn't know, `adventopia.mjs` stops. Then
  nothing gets published, also no new numbers, until it's put right here.
- Nobody checked the opening hours, and the window says so. It also names whose data it is, as the licence asks.
- Only stations. A hike needs the weather and the daylight of the moment, and the page can't ask for them.

**The GitHub year**

- `site/activity.json` isn't in git. On the owner's PC it counts all the work. On GitHub it counts what strangers see on
  the profile: private work only while "Private contributions" is on there.
- GitHub's days are dates without a clock. Don't turn them into the visitor's time zone.
- The steps of the colors are fixed, at 1, 10, 30 and 100 a day. GitHub's own four levels would paint nearly every day
  alike.
- GitHub starts the daily run when it has room. That can be hours after its time, and it may leave one out. The date on
  the page tells how old the numbers are, and every merge brings new ones too.
- In a public repo, GitHub stops the daily run after 60 days without activity. The page then keeps an old date, and
  `gh workflow enable site.yml` starts it again.
