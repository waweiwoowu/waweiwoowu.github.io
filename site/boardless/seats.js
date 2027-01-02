// Five phones at the same moment of a game of Avalon, and who notices when a secret changes. What each seat may know, and
// how its screen says it, comes from Boardless (avalon.js). Boardless's own tests ask the same question in the same way.
import {deriveRng, rules, ui} from '../avalon.js';
import {NAMES as AT_THE_TABLE, SETTINGS} from '../table.js'; // which also gives an older phone what Boardless needs

const NAMES = {zh: ['小明', ...AT_THE_TABLE.zh.slice(1)], en: ['Ken', ...AT_THE_TABLE.en.slice(1)]};
const SEATS = NAMES.zh.map((_, i) => i + 1);

/** The moment: seat 1 has named a team with seat 3, and all but these two have voted on it. It's the same for everybody. */
const moment = (() => {
  const rng = deriveRng('a', 'five phones');
  let state = rules.initial();
  const happen = (events) => { for (const event of events) state = rules.evolve(state, event); };
  const act = (seat, action) => happen(rules.decide(state, {actor: {seat}, now: 0, action}, rng));
  happen(rules.setup({players: SEATS.length, settings: {...SETTINGS, firstLeader: 'seat1'}, mode: 'in_person', rng, now: 0}));
  state = {...state, roles: ['morgana', 'percival', 'merlin', 'servant', 'assassin']};
  act(1, {type: 'draft', team: [1, 3]});
  act(1, {type: 'propose'});
  for (const [seat, approve] of [[2, true], [4, false], [5, true]]) act(seat, {type: 'vote', approve});
  return state;
})();

const swapped = (one, two) => {
  const [a, b] = [moment.roles.indexOf(one), moment.roles.indexOf(two)];
  return {...moment, roles: moment.roles.with(a, two).with(b, one)};
};
/** The same moment with one secret changed, by the name that its button has. */
const SECRETS = {
  vote: {...moment, votes: moment.votes.with(1, !moment.votes[1])},
  merlin: swapped('merlin', 'servant'),
  evil: swapped('morgana', 'assassin'),
};

/** All that a seat gets of the game. Two moments in which this is the same are the same to that seat. */
const known = (state, seat) => JSON.stringify([rules.view(state, {seat}), rules.prompts(state, seat)]);

/** What each seat sees after this change, or without one, and whether it can tell that something has changed. */
export function phones(secret) {
  const state = SECRETS[secret] ?? moment;
  return SEATS.map((seat) => {
    const view = rules.view(state, {seat});
    const lines = (language) => {
      const ctx = {lang: language, code: '', mode: 'in_person', me: seat, seats: NAMES[language].map((name, i) => ({seat: i + 1, name, host: i === 0, fake: false, status: 'active'}))};
      const card = ui.card(view, rules.prompts(state, seat), ctx);
      const [role, ...knows] = ui.peek(view, ctx).split(/｜| \| /);
      return [`👁 ${role}`, ...knows.map((line) => line[0].toUpperCase() + line.slice(1)), card.mine ?? card.title.split(/｜| \| /)[0]];
    };
    return {seat, name: {zh: NAMES.zh[seat - 1], en: NAMES.en[seat - 1]}, lines: {zh: lines('zh'), en: lines('en')}, notices: known(state, seat) !== known(moment, seat)};
  });
}

if (globalThis.document) {
  const seats = document.getElementById('seats');
  const make = (tag, className, ...content) => { const element = Object.assign(document.createElement(tag), {className}); element.append(...content); return element; };
  const both = (zh, en) => [make('span', 'zh', zh), make('span', 'en', en)];

  const show = (secret = '') => {
    for (const button of seats.querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.secret === secret);
    for (const answer of seats.querySelectorAll('[data-answer]')) answer.hidden = answer.dataset.answer !== secret;
    const before = phones();
    seats.querySelector('.phones').replaceChildren(...phones(secret).map(({seat, name, lines, notices}, i) => {
      const inLanguage = (language) => lines[language].map((line) => make('span', before[i].lines[language].includes(line) ? '' : 'changed', line));
      const phone = make('li', notices ? 'notices' : '',
        make('b', 'seat', `${seat} `, ...both(name.zh, name.en)),
        ...(secret ? [make('span', 'verdict', ...(notices ? both('看得出來', 'Notices') : both('一模一樣', 'Sees the same')))] : []),
        make('div', 'zh', ...inLanguage('zh')), make('div', 'en', ...inLanguage('en')));
      return phone;
    }));
  };
  for (const button of seats.querySelectorAll('button')) button.addEventListener('click', () => show(button.getAttribute('aria-pressed') === 'true' ? '' : button.dataset.secret));
  show();
  seats.hidden = false;
  document.getElementById('no-seats').hidden = true;
}
