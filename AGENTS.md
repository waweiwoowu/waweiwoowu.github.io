# waweiwoowu.github.io: what you must know before you change it

One static page about what its owner makes, for friends and other developers. The repo is public, and with it every
branch, commit message and pull request. What is where: [`README.md`](README.md#what-is-where). What is next:
[`docs/status.md`](docs/status.md).

## Commands

```
node scripts/serve.mjs       # the page, on http://127.0.0.1:4173/
node check.mjs --pictures    # every check, and pictures of the page in screenshots/
node scripts/draw.mjs        # draws the pictures on the cards again
node scripts/activity.mjs    # fetches the GitHub year again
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

- Every text in `index.html` stands there twice, `.zh` and right after it `.en`. The script only sets the language of the
  page, and the styles show one of the two.
- What a card claims comes from that project's own docs or from a test. Look there before you change it.

**Cards**

- The button comes first in the HTML, so that Tab reaches it before the link on the back. The side that looks away is
  `inert`.
- Each visitor has another font, and some are much wider than the one here. The check tries a wide one too.
- Without scripts, both sides stand one below the other. Styles that need the script start with `.js`.
- The pictures come from `draw.mjs`. Change them there and not in the `.svg` files.

**The GitHub year**

- `site/activity.json` isn't in git. On the owner's PC it counts all the work. On GitHub it counts what strangers see on
  the profile: private work only while "Private contributions" is on there.
- GitHub's days are dates without a clock. Don't turn them into the visitor's time zone.
- The steps of the colors are fixed, at 1, 10, 30 and 100 a day. GitHub's own four levels would paint nearly every day
  alike.
- In a public repo, GitHub stops the daily run after 60 days without activity. The page then keeps an old date, and
  `gh workflow enable site.yml` starts it again.
