# Brief: waweiwoowu.github.io

## Problem

You build a lot, but most of it is in private repos: strangers see 964 of your 9,106 GitHub contributions this past
year. You want one place that shows friends and other developers your work, with the card look of a friend's site.

## First piece

One page with your name, one line about you, and:

- **Five cards that turn over:** Boardless, Adventopia, kpop-galaxy, the two downloaders (YouTube Media Downloader and
  media-fetcher), and the Hanabi guides. In front a picture; on the back what it is, why you made it, what was hard, and
  a link if it's public.
- **Your GitHub year** as a heat map, refreshed daily. Private work counts, but is never named.

Chinese first, English with a switch. Day and night.

## Done when

- The cards turn by click, tap and keyboard, on a PC and on a 360 px wide phone.
- The heat map shows its date, and its total equals your GitHub profile's at that moment.
- `node check.mjs` passes, and fails when a text lacks a language, a link is dead, or another repo of yours is named.
- You have read every text in both languages.

## Not now

- A round of Boardless to play on the page: the likely second piece. Its code is public now.
- More projects, project pages, articles, search, themes, your own domain.

## Never

- Any project not named here, on the site or in this repo.
- Your real name, photo or email address.
- Private code, or data of real people: players, chats, file lists.
- Your friend's code, texts or pictures. A line at the bottom thanks them, with a link.
- Role pictures without the artist's OK, idols' photos, covers, lyrics.
- Going public without you: you see it on your PC first, and you merge.

## Unknown

None left. Tested on 2027-01-01: all three of Boardless's games run in a browser, without the bot. 260 whole games ended
as they should, and the code is 190 kB zipped.

## Decided for you

- Plain HTML, CSS and JS, no packages, no build step. media-fetcher's React is too much for five cards.
- All texts in one file, in both languages.
- New pictures, drawn as SVG.
- Free address on GitHub Pages. That needs a public repo, so anyone can read this page too.
- One GitHub workflow publishes only the `site/` folder, after each merge and daily, free in a public repo.
