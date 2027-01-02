// The table of a round of Avalon, and what it shows the visitor: seat 1, against four computer players. The rules, the
// screens and how the computer players decide come from Boardless (avalon.js). round.js puts it all on the page.
import {cardFor, DEFAULT_SETTINGS, deriveRng, isRejection, merlinGuess, rules, teamFor, ui, voteFor} from './avalon.js';

// Boardless is written for a server. Of what it uses there, this is all that an older phone doesn't have.
Array.prototype.with ??= function (i, value) { return Object.assign([...this], {[i]: value}); };

const ME = 1;
export const NAMES = {zh: ['你', '小鈴', '阿雷', '小葵', '小荷'], en: ['You', 'Bell', 'Ray', 'Sunny', 'Lily']};
const PLAYERS = NAMES.zh.length;
/** As Boardless plays it, without its one house rule: that a leader may take a team back. */
export const SETTINGS = {...DEFAULT_SETTINGS, withdraw: false};

/** What to do with a role, for whoever plays for the first time. What the role knows, Boardless says. */
const HINTS = {
  merlin: ['帶大家避開他們，但別太明顯：三個任務成功後，刺客會猜誰是梅林。', 'Steer the others away from them, but not too openly: after three successes, the Assassin guesses who Merlin is.'],
  percival: ['另一位是莫甘娜。看這兩位怎麼投票，找出真的梅林。', 'The other one is Morgana. Watch how the two vote, and find the real Merlin.'],
  servant: ['看誰贊成、誰反對、哪一隊失敗，找出邪惡方。', 'Find the evil ones: watch who votes for which team, and which teams fail.'],
  evil: ['三個任務失敗，你們就贏。要出失敗，隊伍裡得有你或夥伴。', 'Three failed quests, and the two of you win. It takes one of you on the team to play a Fail.'],
};

/**
 * A table with a fresh deal. It tells what one seat may see and nothing more: the visitor's to the page, and to each
 * computer player its own.
 */
export function newTable(seed = crypto.getRandomValues(new Uint32Array(4)).join()) {
  const [deal, ...draws] = Array.from({length: PLAYERS + 1}, (_, seat) => deriveRng(seed, String(seat)));
  let state = rules.initial();
  const happen = (events) => { for (const event of events) state = rules.evolve(state, event); };
  const act = (seat, action) => {
    const answer = rules.decide(state, {actor: {seat}, now: 0, action}, deal);
    if (isRejection(answer)) return answer;
    happen(answer);
  };
  happen(rules.setup({players: PLAYERS, settings: SETTINGS, mode: 'in_person', rng: deal, now: 0}));
  return {
    view: () => rules.view(state, {seat: ME}),
    prompts: () => rules.prompts(state, ME),
    /** The visitor's move. What comes back is why not, if the rules forbid it. */
    play: (action) => act(ME, action),
    /** A computer player whose move it is. */
    waitsFor: () => rules.awaited(state).find((seat) => seat !== ME),
    /** Its move, from its own view alone. */
    playFor(seat) {
      const view = rules.view(state, {seat});
      const mind = {view, me: seat, read: {}, rng: draws[seat - 1]};
      const moves = {
        team: () => [{type: 'draft', team: teamFor(mind)}, {type: 'propose'}],
        vote: () => [{type: 'vote', approve: voteFor(mind)}],
        quest: () => [{type: 'card', card: cardFor(mind)}],
        assassin: () => [{type: 'target', seat: merlinGuess(view, view.evilTeam, mind.rng)}, {type: 'assassinate'}],
      };
      for (const move of moves[view.stage]()) act(seat, move);
    },
  };
}

/**
 * For so many ms, a button that is new in its place takes no press, and neither does one that was just pressed. Nobody
 * answers that fast: it's the second half of a double click, or a finger that was on its way when a computer player moved.
 * And a vote or a card can't be taken back.
 */
export const MOMENT = 400;

/** How many ms the next computer player takes: the first one after a result longer, so that the visitor can read it. */
export const pause = ({stage, played}) => ({team: 2600, vote: 500, quest: played.length ? 800 : 2400, assassin: 3200})[stage];

/**
 * What the visitor sees: a title, blocks of lines with the last ones on whom the table waits for, and rows of buttons. A
 * button has an action of the game, or the page that it goes to. The pages are `role` (at the start), `game`, `record`,
 * `rules` and, in the end, `review`.
 */
export function screen(table, {page, peeking, refused}, language) {
  const t = (zh, en) => (language === 'en' ? en : zh);
  const view = table.view();
  const ctx = {lang: language, code: '', mode: 'in_person', me: ME, seats: NAMES[language].map((name, i) => ({seat: i + 1, name, host: i + 1 === ME, fake: false, status: 'active'}))};
  const go = (page, zh, en, style) => ({key: page, label: t(zh, en), go: page, style});
  const seat = t(`🪑 你是 ${ME} 號`, `🪑 You are #${ME}`);
  const role = () => {
    const [name, ...knows] = ui.peek(view, ctx).split(/｜| \| /);
    return [`🎭 ${name}`, ...knows.map((line) => line[0].toUpperCase() + line.slice(1)), t(...(HINTS[view.myRole] ?? HINTS.evil))];
  };

  if (page === 'rules') return {rows: [[go('game', '⬅️ 回到這一局', '⬅️ Back to the round')]]};
  if (page === 'role') {
    const others = NAMES[language].flatMap((name, i) => (i + 1 === ME ? [] : [`${i + 1} ${name}`])).join(t('、', ', '));
    return {
      title: t('🎲 開始了！這是你的身分', '🎲 Here we go! This is your role'),
      blocks: [[seat], role(), [t('這局有：', 'In this game: ') + ui.lobby(SETTINGS, PLAYERS, language)[0], `🤖 ${others}`]],
      rows: [[go('game', '▶️ 準備好了', '▶️ Ready', 'go')]],
    };
  }
  if (page === 'review') {
    const [title, ...lines] = [...ui.summary(view, ctx), {text: ''}, ...ui.history(view, ctx)].flatMap(({text}) => text.split('\n'));
    return {title, blocks: inBlocks(lines), rows: [[go('game', '⬅️ 返回', '⬅️ Back')]]};
  }
  if (view.stage === 'over') {
    const result = ui.result(view, ctx);
    const [title, ...quests] = result.title.split(/｜| \| /);
    const mine = ui.roleName(view.myRole, language);
    return {
      title,
      blocks: [[view.winner === view.myTeam ? t(`你是${mine}，你贏了！`, `Your role: ${mine}. You won!`) : t(`你是${mine}，你輸了。`, `Your role: ${mine}. You lost.`)], [...quests, ...result.table]],
      rows: [[go('again', '▶️ 再來一局', '▶️ Play again', 'go')], [go('review', '📜 復盤', '📜 Review'), go('rules', '📖 規則', '📖 Rules')]],
    };
  }

  const prompts = table.prompts();
  const card = ui.card(view, prompts, ctx);
  const option = ({label, style, prompt, option: arg}) => ({key: `${prompt} ${arg}`, label, style: style ?? (label.startsWith('✓') ? 'picked' : undefined), action: prompts.find(({key}) => key === prompt).options.find((one) => one.arg === arg).action});
  const pairs = (card.choices ?? []).flatMap((_, i, all) => (i % 2 ? [] : [all.slice(i, i + 2)]));
  const waits = card.waits?.length ? t(`等 ${card.waits.join('、')} 號`, `waiting for ${card.waits.map((seat) => `#${seat}`).join(', ')}`) : undefined;
  const lines = inBlocks(card.table ?? []);
  // While the Assassin chooses, the last lines tell people at a table to talk it over. Nobody here can.
  if (view.stage === 'assassin') lines.pop();
  return {
    title: card.title,
    blocks: [
      [seat, ...(peeking ? role() : [])],
      ...(page === 'record' ? inBlocks(ui.history(view, ctx)[0].text.split('\n')) : lines),
      ...(refused ? [[`⚠️ ${ui.rejection(refused, language)}`]] : []),
    ],
    last: [card.advice, [card.mine, waits].filter(Boolean).join('　')].filter(Boolean),
    rows: [
      ...[...pairs, ...(card.rows ?? [])].map((row) => row.map(option)),
      [{key: 'peek', label: t('👁 身分', '👁 Role') + (peeking ? ' ✓' : ''), go: 'peek'}, page === 'record' ? {...go('game', '📜 紀錄 ✓', '📜 Record ✓'), key: 'record'} : go('record', '📜 紀錄', '📜 Record'), go('rules', '📖 規則', '📖 Rules')],
    ],
  };
}

/** Lines as blocks: an empty one parts them. */
function inBlocks(lines) {
  const blocks = [[]];
  for (const line of lines) if (line) blocks.at(-1).push(line); else blocks.push([]);
  return blocks.filter((block) => block.length);
}
