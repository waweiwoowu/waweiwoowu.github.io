// Fetches the GitHub year into site/activity.json: how many contributions on each day, and nothing else about them.
//
// It asks through `gh`. In the workflow that is GitHub's own token, which sees what every stranger sees on the profile:
// private work only as a number, and only while "Private contributions" is on there. On the owner's PC it is the owner,
// who sees all of it: so the page looks there as it will once that switch is on.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';

const USER = 'waweiwoowu';
const query = `{user(login: "${USER}") {contributionsCollection {restrictedContributionsCount contributionCalendar {
  totalContributions weeks {contributionDays {date contributionCount}}}}}}`;

async function ask() {
  for (const seconds of [3, 10, 0]) {
    try {
      return JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`], {encoding: 'utf8'})).data.user.contributionsCollection;
    } catch (error) {
      if (!seconds) throw error;
      await wait(seconds * 1000);
    }
  }
}

const {restrictedContributionsCount, contributionCalendar: {totalContributions: total, weeks}} = await ask();
const days = weeks.flatMap((week) => week.contributionDays);
const year = {
  updated: new Date().toISOString(),
  private: restrictedContributionsCount > 0 || !process.env.CI,
  total,
  from: days[0].date,
  days: days.map((day) => day.contributionCount),
};

// Rather no new map than a wrong one: the workflow then stops, and the page that is online stays.
const sum = year.days.reduce((a, b) => a + b, 0);
const age = (Date.now() - Date.parse(days.at(-1).date)) / 86_400_000;
if (sum !== total) throw new Error(`The days add up to ${sum}, but GitHub says ${total}`);
if (days.length < 364 || days.length > 372 || age < -1 || age > 2) throw new Error(`Not a year up to today: ${days.length} days up to ${days.at(-1).date}`);

writeFileSync(new URL('../site/activity.json', import.meta.url), `${JSON.stringify(year)}\n`);
console.log(`${total.toLocaleString('en')} contributions on ${days.length} days, up to ${days.at(-1).date}`);

// What strangers see on the profile. In the workflow the two have to be the same, unless something came in between.
const profile = await fetch(`https://github.com/users/${USER}/contributions`).then((answer) => answer.text()).catch(() => '');
const shown = profile.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1] ?? 'an unknown number';
console.log(`The profile shows strangers ${shown}`);
if (process.env.CI && shown !== total.toLocaleString('en')) console.log(`::warning::The map has ${total.toLocaleString('en')} contributions, but the profile shows ${shown}`);
