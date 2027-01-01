// Avalon from Boardless v0.3.3: https://github.com/waweiwoowu/boardless-bot
// MIT License, Copyright (c) 2026 waweiwoowu. Made by scripts/boardless.mjs: don't change it here.

// packages/engine/src/contract.ts
function reject(reason, params, secret) {
  return { rejected: reason, ...params ? { params } : {}, ...secret ? { secret } : {} };
}
function isRejection(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) && typeof value.rejected === "string";
}

// packages/engine/src/dev.ts
function pinRoles(roles, pins = []) {
  const out = [...roles];
  const fixed = /* @__PURE__ */ new Set();
  for (const { seat, role } of pins) {
    const i = seat - 1;
    if (!Number.isInteger(seat) || i < 0 || i >= out.length || fixed.has(i)) continue;
    if (out[i] !== role) {
      const j = out.findIndex((r, k) => r === role && !fixed.has(k));
      if (j < 0) continue;
      [out[i], out[j]] = [out[j], out[i]];
    }
    fixed.add(i);
  }
  return out;
}

// packages/engine/src/phone.ts
var isWide = (cp) => cp >= 4352 && cp <= 4447 || cp >= 11904 && cp <= 42191 || cp >= 44032 && cp <= 55203 || cp >= 63744 && cp <= 64255 || cp >= 65072 && cp <= 65135 || cp >= 65280 && cp <= 65376 || cp >= 127744 && cp <= 129791 || cp >= 9728 && cp <= 10175;
var isJoiner = (cp) => cp === 65039 || cp === 8205;
function textWidth(text) {
  let width = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (!isJoiner(cp)) width += isWide(cp) ? 1 : ch === " " ? 0.3 : 0.55;
  }
  return width;
}
function clipText(text, width) {
  if (textWidth(text) <= width) return text;
  let out = "";
  for (const ch of text) {
    if (textWidth(out + ch) > width - 1) break;
    out += ch;
  }
  return `${out.trimEnd()}…`;
}

// packages/engine/src/rng.ts
var TWO_32 = 4294967296;
function cyrb128(text) {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ h1 >>> 18, 597399067);
  h2 = Math.imul(h4 ^ h2 >>> 22, 2869860233);
  h3 = Math.imul(h1 ^ h3 >>> 17, 951274213);
  h4 = Math.imul(h2 ^ h4 >>> 19, 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}
var rotl = (x, k) => x << k | x >>> 32 - k;
var Xoshiro128 = class {
  s0;
  s1;
  s2;
  s3;
  constructor(seed) {
    [this.s0, this.s1, this.s2, this.s3] = cyrb128(seed);
    if ((this.s0 | this.s1 | this.s2 | this.s3) === 0) this.s0 = 1;
  }
  uint32() {
    const result2 = Math.imul(rotl(Math.imul(this.s1, 5), 7), 9) >>> 0;
    const t = this.s1 << 9;
    this.s2 ^= this.s0;
    this.s3 ^= this.s1;
    this.s1 ^= this.s2;
    this.s0 ^= this.s3;
    this.s2 ^= t;
    this.s3 = rotl(this.s3, 11);
    return result2;
  }
  int(n) {
    if (!Number.isInteger(n) || n <= 0 || n > TWO_32) {
      throw new RangeError(`Rng.int: expected a whole number from 1 to 2^32, got ${n}`);
    }
    const limit2 = TWO_32 - TWO_32 % n;
    for (; ; ) {
      const x = this.uint32();
      if (x < limit2) return x % n;
    }
  }
  bool() {
    return (this.uint32() & 1) === 1;
  }
  pick(items) {
    if (items.length === 0) throw new RangeError("Rng.pick: the list is empty");
    return items[this.int(items.length)];
  }
  shuffle(items) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
};
function deriveRng(seed, label) {
  return new Xoshiro128(`${seed}/${label}`);
}

// packages/engine/src/seats.ts
var SEPARATORS = /[\s,，、;；/]+/g;
function parseSeatList(text, players) {
  const normalized = text.normalize("NFKC").replace(SEPARATORS, " ").trim();
  if (!/^\d+(?: \d+)*$/.test(normalized)) return void 0;
  let tokens = normalized.split(" ");
  const [only] = tokens;
  if (tokens.length === 1 && only !== void 0 && only.length > 1 && players <= 9) {
    tokens = [...only];
  }
  const seen = /* @__PURE__ */ new Set();
  const seats = [];
  for (const token of tokens) {
    const seat = Number(token);
    if (!Number.isSafeInteger(seat) || seat < 1 || seat > players) {
      return { ok: false, error: "range", seat };
    }
    if (seen.has(seat)) return { ok: false, error: "duplicate", seat };
    seen.add(seat);
    seats.push(seat);
  }
  return { ok: true, seats };
}

// packages/engine/src/ui.ts
var TextBuilder = class {
  text = "";
  spoilers = [];
  add(text) {
    this.text += text;
    return this;
  }
  /** A line of text followed by a newline (just the newline without an argument). */
  line(text = "") {
    this.text += `${text}
`;
    return this;
  }
  spoiler(text) {
    if (text.length > 0) this.spoilers.push({ offset: this.text.length, length: text.length });
    this.text += text;
    return this;
  }
  build(extra = {}) {
    const text = this.text.replace(/\n+$/, "");
    const spoilers = this.spoilers.filter((s) => s.offset < text.length).map((s) => ({ offset: s.offset, length: Math.min(s.length, text.length - s.offset) }));
    return { text, ...spoilers.length ? { spoilers } : {}, ...extra };
  }
};
var pick = (lang) => (zh, en) => lang === "en" ? en : zh;
function seatLabel(seat, ctx) {
  const name = ctx.seats.find((s) => s.seat === seat)?.name;
  const number = ctx.lang === "en" ? `#${seat}` : `${seat} 號`;
  return name ? `${number} ${name}` : number;
}
var bareName = (name) => name.replace(/^(?:🤖|🎲) /u, "");
var CARD_NAME = 8;
function cardSeat(seat, ctx) {
  if (seat === ctx.me) return `${seat} ${ctx.lang === "en" ? "you" : "你"}`;
  const name = ctx.seats.find((s) => s.seat === seat)?.name;
  return name ? `${seat} ${clipText(bareName(name), CARD_NAME)}` : String(seat);
}
function buttonSeat(seat, ctx) {
  if (seat === ctx.me) return cardSeat(seat, ctx);
  const name = ctx.seats.find((s) => s.seat === seat)?.name;
  return name ? `${seat} ${bareName(name)}` : String(seat);
}
function seatStatusMark(info) {
  if (!info) return "";
  if (info.status === "left") return " 🚪";
  if (info.status === "unreachable") return " 📵";
  return "";
}

// packages/game-avalon/src/roles.ts
var ROLES = [
  "merlin",
  "percival",
  "servant",
  "assassin",
  "morgana",
  "mordred",
  "oberon",
  "minion"
];
var TEAM_OF = {
  merlin: "good",
  percival: "good",
  servant: "good",
  assassin: "evil",
  morgana: "evil",
  mordred: "evil",
  oberon: "evil",
  minion: "evil"
};
var isEvil = (role) => TEAM_OF[role] === "evil";
var MIN_PLAYERS = 5;
var MAX_PLAYERS = 10;
var supported = (players) => Number.isInteger(players) && players >= MIN_PLAYERS && players <= MAX_PLAYERS;
var EVIL = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 };
var SIZES = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5]
};
function evilCount(players) {
  return EVIL[players] ?? 0;
}
function goodCount(players) {
  return supported(players) ? players - evilCount(players) : 0;
}
function teamSizes(players) {
  return SIZES[players] ?? [];
}
function teamSize(players, round) {
  return teamSizes(players)[round - 1] ?? 0;
}
function twoFailQuest(players) {
  return players >= 7 ? 4 : null;
}
function failsNeeded(players, round) {
  return twoFailQuest(players) === round ? 2 : 1;
}
function nextLeader(leader, players) {
  return leader % players + 1;
}
function knowledgeOf(roles, seat) {
  const role = roles[seat - 1];
  const seatsWhere = (test) => roles.flatMap((r, i) => i + 1 !== seat && test(r) ? [i + 1] : []);
  switch (role) {
    case "merlin":
      return { evil: seatsWhere((r) => isEvil(r) && r !== "mordred"), merlinCandidates: null };
    case "percival":
      return { evil: null, merlinCandidates: seatsWhere((r) => r === "merlin" || r === "morgana") };
    case "assassin":
    case "morgana":
    case "mordred":
    case "minion":
      return { evil: seatsWhere((r) => isEvil(r) && r !== "oberon"), merlinCandidates: null };
    default:
      return { evil: null, merlinCandidates: null };
  }
}
function evilSeats(roles) {
  return roles.flatMap((r, i) => isEvil(r) ? [i + 1] : []);
}

// zod.js
var nothing = new Proxy(() => {
}, { get: () => nothing, apply: () => nothing });

// packages/game-avalon/src/settings.ts
var DEFAULT_SETTINGS = {
  roles: "preset",
  merlin: true,
  percival: true,
  morgana: true,
  mordred: false,
  oberon: false,
  knowledge: "bot",
  fifthRejection: "evil_wins",
  firstLeader: "random",
  voteChanges: "until_last",
  lady: false,
  timers: false,
  // Q14: propose 120 s, vote 90 s, quest 60 s; the Lady 90 s and the assassination 180 s (05 §4).
  teamSeconds: 120,
  voteSeconds: 90,
  questSeconds: 60,
  ladySeconds: 90,
  assassinSeconds: 180,
  withdraw: true
};
var seconds = (fallback) => nothing.union([nothing.literal(0), nothing.number().int().min(10).max(3600)]).catch(fallback);
var settingsSchema = nothing.object({
  roles: nothing.enum(["preset", "basic", "custom"]).catch(DEFAULT_SETTINGS.roles),
  merlin: nothing.boolean().catch(DEFAULT_SETTINGS.merlin),
  percival: nothing.boolean().catch(DEFAULT_SETTINGS.percival),
  morgana: nothing.boolean().catch(DEFAULT_SETTINGS.morgana),
  mordred: nothing.boolean().catch(DEFAULT_SETTINGS.mordred),
  oberon: nothing.boolean().catch(DEFAULT_SETTINGS.oberon),
  knowledge: nothing.enum(["bot", "script"]).catch(DEFAULT_SETTINGS.knowledge),
  fifthRejection: nothing.enum(["evil_wins", "auto_approve"]).catch(DEFAULT_SETTINGS.fifthRejection),
  firstLeader: nothing.enum(["random", "seat1"]).catch(DEFAULT_SETTINGS.firstLeader),
  voteChanges: nothing.enum(["until_last", "locked"]).catch(DEFAULT_SETTINGS.voteChanges),
  lady: nothing.boolean().catch(DEFAULT_SETTINGS.lady),
  timers: nothing.boolean().catch(DEFAULT_SETTINGS.timers),
  teamSeconds: seconds(DEFAULT_SETTINGS.teamSeconds),
  voteSeconds: seconds(DEFAULT_SETTINGS.voteSeconds),
  questSeconds: seconds(DEFAULT_SETTINGS.questSeconds),
  ladySeconds: seconds(DEFAULT_SETTINGS.ladySeconds),
  assassinSeconds: seconds(DEFAULT_SETTINGS.assassinSeconds),
  withdraw: nothing.boolean().catch(DEFAULT_SETTINGS.withdraw)
});
var PRESETS = {
  5: ["merlin", "percival", "servant", "assassin", "morgana"],
  6: ["merlin", "percival", "servant", "servant", "assassin", "morgana"],
  7: ["merlin", "percival", "servant", "servant", "assassin", "morgana", "oberon"],
  8: ["merlin", "percival", "servant", "servant", "servant", "assassin", "morgana", "minion"],
  9: [
    "merlin",
    "percival",
    "servant",
    "servant",
    "servant",
    "servant",
    "assassin",
    "morgana",
    "mordred"
  ],
  10: [
    "merlin",
    "percival",
    "servant",
    "servant",
    "servant",
    "servant",
    "assassin",
    "morgana",
    "mordred",
    "oberon"
  ]
};
function specials(s) {
  if (s.roles === "basic") return { good: ["merlin"], evil: ["assassin"] };
  const good = [];
  const evil = [];
  if (s.merlin) {
    good.push("merlin");
    evil.push("assassin");
  }
  if (s.percival) good.push("percival");
  if (s.morgana) evil.push("morgana");
  if (s.mordred) evil.push("mordred");
  if (s.oberon) evil.push("oberon");
  return { good, evil };
}
function composition(settings, players) {
  if (!supported(players)) return null;
  if (settings.roles === "preset") return [...PRESETS[players]];
  const { good, evil } = specials(settings);
  const goods = goodCount(players);
  const evils = evilCount(players);
  if (good.length > goods || evil.length > evils) return null;
  return [
    ...good,
    ...Array(goods - good.length).fill("servant"),
    ...evil,
    ...Array(evils - evil.length).fill("minion")
  ];
}
function validate(settings, players, mode) {
  const issues = [];
  if (settings.knowledge === "script" && mode === "online") issues.push({ code: "script_in_person" });
  if (settings.roles !== "custom") return issues;
  if (settings.percival && !settings.merlin) issues.push({ code: "percival_needs_merlin" });
  if (supported(players)) {
    const { good, evil } = specials(settings);
    if (evil.length > evilCount(players)) {
      issues.push({
        code: "too_many_evil",
        params: { players, evil: evilCount(players), specials: evil.length }
      });
    }
    if (good.length > goodCount(players)) {
      issues.push({
        code: "too_many_good",
        params: { players, good: goodCount(players), specials: good.length }
      });
    }
  }
  return issues;
}
var custom = (s) => s.roles === "custom";
var timed = (s) => s.timers;
var fields = [
  { key: "roles", values: ["preset", "basic", "custom"], group: "roleset", lead: true, setup: true },
  { key: "merlin", values: [true, false], shown: custom, group: "roleset", setup: true },
  { key: "percival", values: [true, false], shown: custom, group: "roleset", setup: true },
  { key: "morgana", values: [true, false], shown: custom, group: "roleset", setup: true },
  { key: "mordred", values: [true, false], shown: custom, group: "roleset", setup: true },
  { key: "oberon", values: [true, false], shown: custom, group: "roleset", setup: true },
  { key: "knowledge", values: ["bot", "script"], group: "houserules" },
  { key: "fifthRejection", values: ["evil_wins", "auto_approve"], group: "houserules" },
  { key: "firstLeader", values: ["random", "seat1"] },
  { key: "voteChanges", values: ["until_last", "locked"] },
  { key: "lady", values: [false, true] },
  { key: "timers", values: [false, true], group: "timerset", lead: true },
  // Each stage's deadline, shown while the timers are on.
  // Steppers since the two-account live check (Q29): ➖ / ➕, and 0 = 不限時 for that stage alone. Every earlier
  // value is still in its list, so a stored one keeps its place.
  {
    key: "teamSeconds",
    values: [0, 30, 45, 60, 90, 120, 180, 240, 300, 600],
    shown: timed,
    group: "timerset",
    stepper: true
  },
  {
    key: "voteSeconds",
    values: [0, 15, 30, 45, 60, 90, 120, 180],
    shown: timed,
    group: "timerset",
    stepper: true
  },
  {
    key: "questSeconds",
    values: [0, 15, 30, 45, 60, 90, 120],
    shown: timed,
    group: "timerset",
    stepper: true
  },
  // Shown whenever the timers are: with the Lady off the row was missing where a host looks for it (the live check).
  {
    key: "ladySeconds",
    values: [0, 30, 45, 60, 90, 120, 180, 300],
    shown: timed,
    group: "timerset",
    stepper: true
  },
  {
    key: "assassinSeconds",
    values: [0, 60, 120, 180, 300, 600, 900],
    shown: timed,
    group: "timerset",
    stepper: true
  },
  { key: "withdraw", values: [true, false], group: "houserules" }
];
var avalonSettings = {
  schema: settingsSchema,
  // Online the stages have deadlines (04 §6); in person the host's 🔔 and ⏭️ do the job. The bot tells each role
  // what it knows either way (online it is the only way).
  defaults: (_players, mode) => ({
    ...DEFAULT_SETTINGS,
    timers: mode === "online"
  }),
  validate,
  fields,
  menu: ["roleset", "lady", "voteChanges", "timerset", "firstLeader", "houserules"]
};

// packages/game-avalon/src/view.ts
function view(state, viewer) {
  const over = state.stage === "over";
  if (viewer === "omniscient" && !over) {
    throw new Error("the omniscient view exists only once the game is over (S2)");
  }
  const me = typeof viewer === "object" && isSeat(state, viewer.seat) ? viewer.seat : null;
  const myRole = me === null ? null : state.roles[me - 1] ?? null;
  const myTeam = myRole === null ? null : TEAM_OF[myRole];
  const knows = me === null ? null : knowledgeOf(state.roles, me);
  return {
    players: state.players,
    stage: state.stage,
    round: state.round,
    attempt: state.attempt,
    leader: state.leader,
    sizes: [...teamSizes(state.players)],
    twoFails: state.players > 0 ? twoFailQuest(state.players) : null,
    inPlay: [...state.roles].sort((a, b) => ROLES.indexOf(a) - ROLES.indexOf(b)),
    knowledge: state.settings.knowledge,
    fifthRejection: state.settings.fifthRejection,
    voteChanges: state.settings.voteChanges,
    team: teamOf(state),
    voted: state.stage === "vote" ? seatsOf(state.players).filter((s) => state.votes[s - 1] !== null) : [],
    played: state.stage === "quest" ? state.played : [],
    proposals: state.proposals,
    quests: state.quests,
    assassination: state.assassination,
    winner: state.winner,
    reason: state.reason,
    roles: over ? state.roles : null,
    me,
    myRole,
    myTeam,
    seenEvil: knows?.evil ?? null,
    merlinCandidates: knows?.merlinCandidates ?? null,
    evilTeam: myTeam === "evil" && (state.stage === "assassin" || over) ? evilSeats(state.roles) : null,
    myVote: me !== null && state.stage === "vote" ? state.votes[me - 1] ?? null : null,
    draft: me !== null && state.stage === "team" && me === state.leader ? state.draft : null,
    target: me !== null && state.stage === "assassin" && me === assassinOf(state) ? state.target : null,
    lady: ladyView(state, me, over),
    lapses: state.lapses ?? [],
    withdrawn: state.withdrawn ?? false,
    withdrawals: state.withdrawals ?? [],
    departed: state.departed ?? [],
    assassin: over ? assassinOf(state) : me !== null && state.stage === "assassin" && assassinOf(state) === me ? me : null
  };
}
function ladyView(state, me, over) {
  const lady = state.lady;
  if (!lady) return null;
  const findings = lady.uses.flatMap(
    (u) => u.target !== null && (over || u.holder === me) ? [
      {
        round: u.round,
        holder: u.holder,
        target: u.target,
        team: TEAM_OF[state.roles[u.target - 1]]
      }
    ] : []
  );
  return {
    holder: lady.holder,
    holders: lady.holders,
    uses: lady.uses,
    pick: me !== null && state.stage === "lady" && me === lady.holder ? lady.pick : null,
    findings
  };
}

// packages/game-avalon/src/rules.ts
var seatsOf = (players) => Array.from({ length: players }, (_, i) => i + 1);
var isSeat = (state, seat) => Number.isInteger(seat) && seat >= 1 && seat <= state.players;
var sorted = (seats) => [...seats].sort((a, b) => a - b);
var sameSeats = (a, b) => a.length === b.length && sorted(a).every((s, i) => s === sorted(b)[i]);
function initial() {
  return {
    players: 0,
    settings: DEFAULT_SETTINGS,
    roles: [],
    stage: "setup",
    round: 0,
    attempt: 0,
    leader: 0,
    draft: [],
    proposals: [],
    votes: [],
    cards: [],
    played: [],
    quests: [],
    target: null,
    assassination: null,
    winner: null,
    reason: null,
    lady: null,
    withdrawn: false,
    withdrawals: []
  };
}
function rightOf(seat, players) {
  return (seat - 2 + players) % players + 1;
}
var LADY_ROUNDS = [2, 3, 4];
function ladyTargets(state, lady) {
  return seatsOf(state.players).filter((s) => !lady.holders.includes(s));
}
function current(state) {
  const last = state.proposals.at(-1);
  return last && last.round === state.round && last.attempt === state.attempt ? last : void 0;
}
function teamOf(state) {
  return state.stage === "vote" || state.stage === "quest" ? current(state)?.team ?? [] : [];
}
function assassinOf(state) {
  const gone = state.departed ?? [];
  const assassin = state.roles.indexOf("assassin") + 1;
  if (assassin > 0 && !gone.includes(assassin)) return assassin;
  return evilSeats(state.roles).find((s) => !gone.includes(s)) ?? null;
}
function afterQuest(state, quests, now) {
  const successes2 = quests.filter((q) => q.success).length;
  const failures2 = quests.length - successes2;
  if (failures2 >= 3) return [{ type: "GameOver", winner: "evil", reason: "three_fails" }];
  if (successes2 >= 3) {
    return state.roles.includes("merlin") && assassinOf(state) !== null ? [{ type: "AssassinationStarted", at: now }] : [{ type: "GameOver", winner: "good", reason: "three_successes" }];
  }
  if (state.lady && LADY_ROUNDS.includes(state.round)) {
    return [{ type: "LadyStarted", round: state.round, at: now }];
  }
  return [nextRound(state, now)];
}
function nextRound(state, now) {
  return {
    type: "TeamBuilding",
    round: state.round + 1,
    attempt: 1,
    leader: nextLeader(state.leader, state.players),
    at: now
  };
}
function reveal(state, votes, now) {
  const approvals = votes.filter((v) => v === true).length;
  const approved = approvals * 2 > state.players;
  const events = [
    { type: "VotesRevealed", round: state.round, attempt: state.attempt, votes, approved, at: now }
  ];
  if (approved) return events;
  if (state.attempt >= 5) {
    events.push({ type: "GameOver", winner: "evil", reason: "five_rejections" });
  } else {
    events.push({
      type: "TeamBuilding",
      round: state.round,
      attempt: state.attempt + 1,
      leader: nextLeader(state.leader, state.players),
      at: now
    });
  }
  return events;
}
function proposal(state, team, now) {
  const proposed = {
    type: "TeamProposed",
    round: state.round,
    attempt: state.attempt,
    leader: state.leader,
    team,
    at: now
  };
  if (state.attempt >= 5 && state.settings.fifthRejection === "auto_approve") {
    return [
      proposed,
      { type: "TeamAutoApproved", round: state.round, attempt: state.attempt, at: now }
    ];
  }
  return [proposed];
}
function resolveQuest(state, cards, now) {
  const fails = cards.filter((c) => c === "fail").length;
  const result2 = {
    round: state.round,
    team: teamOf(state),
    fails,
    success: fails < failsNeeded(state.players, state.round)
  };
  return [{ type: "QuestResolved", ...result2 }, ...afterQuest(state, [...state.quests, result2], now)];
}
function examine(state, target, now) {
  return [
    { type: "LadyExamined", round: state.round, holder: state.lady.holder, target },
    nextRound(state, now)
  ];
}
function assassinate(state, target) {
  const hit = state.roles[target - 1] === "merlin";
  return [
    { type: "AssassinationResolved", assassin: assassinOf(state), target, hit },
    hit ? { type: "GameOver", winner: "evil", reason: "merlin_assassinated" } : { type: "GameOver", winner: "good", reason: "assassin_missed" }
  ];
}
function awaited(state) {
  switch (state.stage) {
    case "team":
      return [state.leader];
    case "vote":
      return seatsOf(state.players).filter((s) => state.votes[s - 1] === null);
    case "quest":
      return teamOf(state).filter((s) => !state.played.includes(s));
    case "lady":
      return state.lady ? [state.lady.holder] : [];
    case "assassin": {
      const assassin = assassinOf(state);
      return assassin === null ? [] : [assassin];
    }
    default:
      return [];
  }
}
function filledTeam(state) {
  const size = teamSize(state.players, state.round);
  const team = [...state.draft];
  for (let i = 0; i < state.players && team.length < size; i++) {
    const seat = (state.leader - 1 + i) % state.players + 1;
    if (!team.includes(seat)) team.push(seat);
  }
  return sorted(team);
}
function defaults(state, by, now) {
  const { stage } = state;
  if (stage !== "team" && stage !== "vote" && stage !== "quest" && stage !== "lady" && stage !== "assassin") {
    return reject("wrong_stage");
  }
  const lapse = {
    type: "DefaultsApplied",
    stage,
    round: state.round,
    attempt: state.attempt,
    by,
    seats: awaited(state)
  };
  switch (stage) {
    case "team":
      return [lapse, ...proposal(state, filledTeam(state), now)];
    case "vote":
      return [lapse, ...reveal(state, state.votes, now)];
    case "quest":
      return [lapse, ...resolveQuest(state, state.cards, now)];
    case "lady": {
      const lady = state.lady;
      if (!lady) return reject("wrong_stage");
      return lady.pick !== null ? [lapse, ...examine(state, lady.pick, now)] : [
        lapse,
        { type: "LadySkipped", round: state.round, holder: lady.holder },
        nextRound(state, now)
      ];
    }
    case "assassin":
      return state.target !== null ? [lapse, ...assassinate(state, state.target)] : [lapse, { type: "GameOver", winner: "good", reason: "assassin_timeout" }];
  }
}
function phaseOf(state) {
  switch (state.stage) {
    case "team":
      return `team:${state.round}-${state.attempt}`;
    case "vote":
      return `vote:${state.round}-${state.attempt}`;
    case "quest":
      return `quest:${state.round}`;
    case "lady":
      return `lady:${state.round}`;
    default:
      return state.stage;
  }
}
function asLeader(state, seat) {
  if (state.stage !== "team") return reject("wrong_stage");
  if (seat !== state.leader) return reject("not_leader");
  return void 0;
}
function asAssassin(state, seat) {
  if (state.stage !== "assassin") return reject("wrong_stage");
  if (seat !== assassinOf(state)) return reject("not_assassin");
  return void 0;
}
function asHolder(state, seat) {
  if (state.stage !== "lady" || !state.lady) return reject("wrong_stage");
  if (seat !== state.lady.holder) return reject("not_holder");
  return state.lady;
}
function decide(state, command, _rng) {
  if (state.stage === "over") return reject("game_over");
  if (state.stage === "setup") return reject("not_started");
  const { actor, action, now } = command;
  if (action.type === "left") {
    if (actor !== "system") return reject("not_a_seat");
    if (!isSeat(state, action.seat) || (state.departed ?? []).includes(action.seat)) return [];
    const events = [{ type: "SeatLeft", seat: action.seat }];
    const after = events.reduce(evolve, state);
    if (state.stage === "assassin" && assassinOf(after) === null) {
      events.push({ type: "GameOver", winner: "good", reason: "three_successes" });
    }
    return events;
  }
  if (action.type === "timeout" || action.type === "skip") {
    const allowed2 = action.type === "timeout" ? actor === "system" : actor === "host" || actor === "system";
    if (!allowed2) return reject("not_a_seat");
    if (action.phase !== phaseOf(state)) return reject("stale");
    const by = action.type === "timeout" ? "timeout" : actor === "host" ? "host" : "absent";
    return defaults(state, by, now);
  }
  if (typeof actor !== "object" || !isSeat(state, actor.seat)) return reject("not_a_seat");
  const me = actor.seat;
  const size = teamSize(state.players, state.round);
  switch (action.type) {
    case "toggle": {
      const no = asLeader(state, me);
      if (no) return no;
      if (!isSeat(state, action.seat)) {
        return reject("seat_range", { seat: action.seat, players: state.players });
      }
      if (state.draft.includes(action.seat)) {
        return [{ type: "DraftChanged", team: state.draft.filter((s) => s !== action.seat) }];
      }
      if (state.draft.length >= size) return reject("team_full", { need: size });
      return [{ type: "DraftChanged", team: sorted([...state.draft, action.seat]) }];
    }
    case "draft": {
      const no = asLeader(state, me);
      if (no) return no;
      const team = action.team;
      const outside = team.find((s) => !isSeat(state, s));
      if (outside !== void 0)
        return reject("seat_range", { seat: outside, players: state.players });
      const twice = team.find((s, i) => team.indexOf(s) !== i);
      if (twice !== void 0) return reject("seat_duplicate", { seat: twice });
      if (team.length !== size) return reject("team_size", { need: size, got: team.length });
      if (sameSeats(team, state.draft)) return [];
      return [{ type: "DraftChanged", team: sorted(team) }];
    }
    case "propose": {
      const no = asLeader(state, me);
      if (no) return no;
      if (state.draft.length !== size) {
        return reject("team_size", { need: size, got: state.draft.length });
      }
      return proposal(state, state.draft, now);
    }
    case "vote": {
      if (state.stage !== "vote") return reject("wrong_stage");
      const mine = state.votes[me - 1] ?? null;
      if (mine === action.approve) return [];
      if (mine !== null && state.settings.voteChanges === "locked") return reject("vote_locked");
      const votes = state.votes.with(me - 1, action.approve);
      const cast = { type: "VoteCast", seat: me, approve: action.approve };
      return votes.includes(null) ? [cast] : [cast, ...reveal(state, votes, now)];
    }
    case "withdraw": {
      if (state.stage !== "vote") return reject("wrong_stage");
      if (me !== state.leader) return reject("not_leader");
      if (state.settings.withdraw === false) return reject("withdraw_off");
      if (state.withdrawn) return reject("withdrawn_once");
      const team = current(state)?.team;
      if (!team) return reject("wrong_stage");
      return [
        {
          type: "TeamWithdrawn",
          round: state.round,
          attempt: state.attempt,
          leader: me,
          team,
          at: now
        }
      ];
    }
    case "card": {
      if (state.stage !== "quest") return reject("wrong_stage");
      const team = teamOf(state);
      if (!team.includes(me)) return reject("not_on_team");
      if (state.played.includes(me)) return reject("card_played");
      if (action.card !== "success" && action.card !== "fail") return reject("bad_card");
      if (action.card === "fail" && !isEvil(state.roles[me - 1])) {
        return reject("good_must_succeed", void 0, true);
      }
      const played = { type: "QuestCardPlayed", seat: me, card: action.card };
      if (state.played.length + 1 < team.length) return [played];
      return [played, ...resolveQuest(state, state.cards.with(me - 1, action.card), now)];
    }
    case "ladyPick": {
      const lady = asHolder(state, me);
      if (isRejection(lady)) return lady;
      if (!isSeat(state, action.seat)) {
        return reject("seat_range", { seat: action.seat, players: state.players });
      }
      if (action.seat === me) return reject("lady_self");
      if (lady.holders.includes(action.seat)) return reject("lady_held", { seat: action.seat });
      if (lady.pick === action.seat) return [];
      return [{ type: "LadyPicked", seat: action.seat }];
    }
    case "ladyExamine": {
      const lady = asHolder(state, me);
      if (isRejection(lady)) return lady;
      if (lady.pick === null) return reject("no_pick");
      return examine(state, lady.pick, now);
    }
    case "target": {
      const no = asAssassin(state, me);
      if (no) return no;
      if (!isSeat(state, action.seat)) {
        return reject("seat_range", { seat: action.seat, players: state.players });
      }
      if (isEvil(state.roles[action.seat - 1])) return reject("target_evil", void 0, true);
      if (state.target === action.seat) return [];
      return [{ type: "TargetChanged", seat: action.seat }];
    }
    case "assassinate": {
      const no = asAssassin(state, me);
      if (no) return no;
      if (state.target === null) return reject("no_target");
      return assassinate(state, state.target);
    }
    default:
      return reject("unknown_action");
  }
}
var began = (at2) => at2 === void 0 ? {} : { since: at2 };
function evolve(state, event) {
  switch (event.type) {
    case "Dealt":
      return {
        ...initial(),
        players: event.players,
        settings: event.settings,
        roles: event.roles,
        ...event.mode ? { mode: event.mode } : {},
        votes: Array(event.players).fill(null),
        cards: Array(event.players).fill(null)
      };
    case "TeamBuilding":
      return {
        ...state,
        stage: "team",
        round: event.round,
        attempt: event.attempt,
        leader: event.leader,
        draft: [],
        votes: Array(state.players).fill(null),
        withdrawn: false,
        ...began(event.at)
      };
    case "TeamWithdrawn":
      return {
        ...state,
        stage: "team",
        draft: event.team,
        votes: Array(state.players).fill(null),
        withdrawn: true,
        ...began(event.at),
        proposals: state.proposals.filter(
          (p) => !(p.round === event.round && p.attempt === event.attempt)
        ),
        withdrawals: [
          ...state.withdrawals ?? [],
          { round: event.round, attempt: event.attempt, leader: event.leader, team: event.team }
        ]
      };
    case "DraftChanged":
      return { ...state, draft: event.team };
    case "TeamProposed":
      return {
        ...state,
        stage: "vote",
        draft: [],
        votes: Array(state.players).fill(null),
        ...began(event.at),
        proposals: [
          ...state.proposals,
          {
            round: event.round,
            attempt: event.attempt,
            leader: event.leader,
            team: event.team,
            votes: null,
            approved: null,
            auto: false
          }
        ]
      };
    case "VoteCast":
      return { ...state, votes: state.votes.with(event.seat - 1, event.approve) };
    case "VotesRevealed":
      return {
        ...state,
        // A rejected team waits here for what comes next in the same commit (the next proposal, or the end).
        stage: event.approved ? "quest" : state.stage,
        ...began(event.at),
        votes: Array(state.players).fill(null),
        cards: Array(state.players).fill(null),
        played: [],
        proposals: state.proposals.map(
          (p) => p.round === event.round && p.attempt === event.attempt ? { ...p, votes: event.votes, approved: event.approved } : p
        )
      };
    case "TeamAutoApproved":
      return {
        ...state,
        stage: "quest",
        ...began(event.at),
        cards: Array(state.players).fill(null),
        played: [],
        proposals: state.proposals.map(
          (p) => p.round === event.round && p.attempt === event.attempt ? { ...p, approved: true, auto: true } : p
        )
      };
    case "QuestCardPlayed":
      return {
        ...state,
        // An erased card (null) still counts as played: the log keeps "seat N submitted" (D10).
        cards: state.cards.with(event.seat - 1, event.card),
        played: [...state.played, event.seat]
      };
    case "QuestResolved":
      return {
        ...state,
        // The cards go: from here on only the number of Fails exists, in the state and in the log (D10).
        cards: Array(state.players).fill(null),
        played: [],
        quests: [
          ...state.quests,
          { round: event.round, team: event.team, fails: event.fails, success: event.success }
        ]
      };
    case "LadyGiven":
      return { ...state, lady: { holder: event.seat, holders: [event.seat], pick: null, uses: [] } };
    case "LadyStarted":
      return state.lady ? { ...state, stage: "lady", ...began(event.at), lady: { ...state.lady, pick: null } } : state;
    case "LadyPicked":
      return state.lady ? { ...state, lady: { ...state.lady, pick: event.seat } } : state;
    case "LadyExamined": {
      if (!state.lady) return state;
      const { holders, uses } = state.lady;
      return {
        ...state,
        // She passes to the player she examined, who can't be examined from now on.
        lady: {
          holder: event.target,
          holders: [...holders, event.target],
          pick: null,
          uses: [...uses, { round: event.round, holder: event.holder, target: event.target }]
        }
      };
    }
    case "LadySkipped":
      return state.lady ? {
        ...state,
        lady: {
          ...state.lady,
          pick: null,
          uses: [...state.lady.uses, { round: event.round, holder: event.holder, target: null }]
        }
      } : state;
    case "AssassinationStarted":
      return { ...state, stage: "assassin", target: null, ...began(event.at) };
    case "TargetChanged":
      return { ...state, target: event.seat };
    case "AssassinationResolved":
      return {
        ...state,
        assassination: { assassin: event.assassin, target: event.target, hit: event.hit }
      };
    case "DefaultsApplied": {
      const { stage, round, attempt, by, seats } = event;
      return { ...state, lapses: [...state.lapses ?? [], { stage, round, attempt, by, seats }] };
    }
    case "SeatLeft":
      return {
        ...state,
        departed: [...state.departed ?? [], event.seat],
        // A departed Assassin's pick goes with them: whoever names Merlin now picks afresh.
        target: state.stage === "assassin" && assassinOf(state) === event.seat ? null : state.target
      };
    case "GameOver":
      return { ...state, stage: "over", winner: event.winner, reason: event.reason };
    default:
      throw new Error(`Avalon can't fold an unknown event: ${event.type}`);
  }
}
var VOTE_OPTIONS = [
  { arg: "y", action: { type: "vote", approve: true } },
  { arg: "n", action: { type: "vote", approve: false } }
];
var WITHDRAW_OPTION = { arg: "w", action: { type: "withdraw" } };
var QUEST_OPTIONS = [
  { arg: "s", action: { type: "card", card: "success" } },
  { arg: "f", action: { type: "card", card: "fail" } }
];
function prompts(state, seat) {
  if (!isSeat(state, seat)) return [];
  const context = { round: state.round, attempt: state.attempt };
  switch (state.stage) {
    case "team":
      if (seat !== state.leader) return [];
      return [
        {
          key: "team",
          ns: "t",
          options: [
            ...seatsOf(state.players).map((s) => ({
              arg: String(s),
              action: { type: "toggle", seat: s }
            })),
            { arg: "ok", action: { type: "propose" } }
          ],
          context
        }
      ];
    // A part done stays on screen without buttons until the phase ends (a locked vote, a card in), then the prompt
    // is deleted: the sections show the outcome.
    case "vote": {
      const locked = state.settings.voteChanges === "locked" && state.votes[seat - 1] !== null;
      const options = locked ? [] : [...VOTE_OPTIONS];
      if (seat === state.leader && !state.withdrawn && state.settings.withdraw !== false) {
        options.push(WITHDRAW_OPTION);
      }
      return [{ key: "vote", ns: "v", options, context }];
    }
    case "quest": {
      if (!teamOf(state).includes(seat)) return [];
      const done = state.played.includes(seat);
      return [
        { key: "quest", ns: "q", options: done ? [] : QUEST_OPTIONS, context: { round: state.round } }
      ];
    }
    case "lady": {
      const lady = state.lady;
      if (!lady || seat !== lady.holder) return [];
      return [
        {
          key: "lady",
          ns: "ld",
          options: [
            ...ladyTargets(state, lady).map((s) => ({
              arg: String(s),
              action: { type: "ladyPick", seat: s }
            })),
            { arg: "ok", action: { type: "ladyExamine" } }
          ],
          context: { round: state.round }
        }
      ];
    }
    case "assassin": {
      if (seat !== assassinOf(state)) return [];
      const targets = seatsOf(state.players).filter((s) => !isEvil(state.roles[s - 1]));
      return [
        {
          key: "assassin",
          ns: "a",
          options: [
            ...targets.map((s) => ({ arg: String(s), action: { type: "target", seat: s } })),
            { arg: "ok", action: { type: "assassinate" } }
          ]
        }
      ];
    }
    default:
      return [];
  }
}
function outcome(state) {
  if (state.stage !== "over" || state.winner === null || state.reason === null) return void 0;
  const winner = state.winner;
  const results = seatsOf(state.players).map((seat) => {
    const role = state.roles[seat - 1];
    const left = (state.departed ?? []).includes(seat);
    return {
      seat,
      won: TEAM_OF[role] === winner,
      role,
      team: TEAM_OF[role],
      ...left ? { left: true } : {}
    };
  });
  return {
    winners: results.filter((r) => r.won).map((r) => r.seat),
    reason: state.reason,
    results
  };
}
var TIMED = ["team", "vote", "quest", "lady", "assassin"];
function stageSeconds(state) {
  const s = state.settings;
  if (!s.timers) return null;
  switch (state.stage) {
    case "team":
      return s.teamSeconds;
    case "vote":
      return s.voteSeconds;
    case "quest":
      return s.questSeconds;
    case "lady":
      return s.ladySeconds;
    case "assassin":
      return s.assassinSeconds;
    default:
      return null;
  }
}
function deadlines(state) {
  const seconds2 = stageSeconds(state);
  if (!seconds2 || !state.since) return [];
  return [
    {
      key: state.stage,
      at: state.since + seconds2 * 1e3,
      from: state.since,
      action: { type: "timeout", phase: phaseOf(state) }
    }
  ];
}
function skip(state) {
  return TIMED.includes(state.stage) && awaited(state).length > 0 ? { type: "skip", phase: phaseOf(state) } : void 0;
}
function talk(state, seat) {
  if (!isSeat(state, seat)) return null;
  if (state.stage === "assassin" && isEvil(state.roles[seat - 1])) {
    return { channel: "evil", to: evilSeats(state.roles).filter((s) => s !== seat) };
  }
  return { channel: "table", to: seatsOf(state.players).filter((s) => s !== seat) };
}
var APPROVE = /* @__PURE__ */ new Set([
  "y",
  "yes",
  "approve",
  "approved",
  "accept",
  "agree",
  "ok",
  "okay",
  "贊成",
  "赞成",
  "同意",
  "好",
  "通過",
  "通过",
  "✅",
  "👍"
]);
var REJECT = /* @__PURE__ */ new Set([
  "n",
  "no",
  "reject",
  "rejected",
  "decline",
  "disagree",
  "nope",
  "反對",
  "反对",
  "不同意",
  "不要",
  "否決",
  "否决",
  "❌",
  "👎"
]);
function parseText(state, seat, text) {
  if (!isSeat(state, seat)) return void 0;
  const typed = text.normalize("NFKC").trim().toLowerCase();
  const seats = () => {
    const parsed = parseSeatList(typed, state.players);
    if (!parsed) return void 0;
    if (parsed.ok) return { seats: parsed.seats };
    return parsed.error === "range" ? reject("seat_range", { seat: parsed.seat, players: state.players }) : reject("seat_duplicate", { seat: parsed.seat });
  };
  switch (state.stage) {
    case "team": {
      if (seat !== state.leader) return void 0;
      const got = seats();
      if (!got || "rejected" in got) return got;
      return { type: "draft", team: got.seats };
    }
    case "vote": {
      if (state.mode === "online") return void 0;
      const word = typed.replace(/[!.。！]+$/u, "");
      if (APPROVE.has(word)) return { type: "vote", approve: true };
      if (REJECT.has(word)) return { type: "vote", approve: false };
      return void 0;
    }
    case "lady": {
      if (seat !== state.lady?.holder) return void 0;
      const got = seats();
      if (!got || "rejected" in got) return got;
      if (got.seats.length !== 1) return reject("one_target");
      return { type: "ladyPick", seat: got.seats[0] };
    }
    case "assassin": {
      if (seat !== assassinOf(state)) return void 0;
      const got = seats();
      if (!got || "rejected" in got) return got;
      if (got.seats.length !== 1) return reject("one_target");
      return { type: "target", seat: got.seats[0] };
    }
    // Never a quest card: a typed 失敗 would stay readable in the chat (S4).
    default:
      return void 0;
  }
}
function autoplay(state, seat, rng) {
  switch (state.stage) {
    case "team": {
      if (seat !== state.leader) return void 0;
      const size = teamSize(state.players, state.round);
      if (state.draft.length === size) return { type: "propose" };
      const others = rng.shuffle(seatsOf(state.players).filter((s) => s !== seat));
      const team = (rng.int(100) < 70 ? [seat, ...others] : others).slice(0, size);
      return { type: "draft", team: sorted(team) };
    }
    case "vote":
      if (state.votes[seat - 1] !== null) return void 0;
      return { type: "vote", approve: rng.int(100) < 65 };
    case "quest": {
      if (!teamOf(state).includes(seat) || state.played.includes(seat)) return void 0;
      const fail = isEvil(state.roles[seat - 1]) && rng.int(100) < 60;
      return { type: "card", card: fail ? "fail" : "success" };
    }
    case "lady": {
      const lady = state.lady;
      if (!lady || seat !== lady.holder) return void 0;
      if (lady.pick !== null) return { type: "ladyExamine" };
      return { type: "ladyPick", seat: rng.pick(ladyTargets(state, lady)) };
    }
    case "assassin": {
      if (seat !== assassinOf(state)) return void 0;
      if (state.target !== null) return { type: "assassinate" };
      const targets = seatsOf(state.players).filter((s) => !isEvil(state.roles[s - 1]));
      return { type: "target", seat: rng.pick(targets) };
    }
    default:
      return void 0;
  }
}
function scrub(appended, history2) {
  if (!appended.some((e) => e.type === "QuestResolved")) return [];
  return history2().flatMap(
    ({ seq, event }) => event.type === "QuestCardPlayed" && event.card !== null ? [{ seq, event: { ...event, card: null } }] : []
  );
}
function scrubEnded(history2) {
  return history2().flatMap(
    ({ seq, event }) => event.type === "QuestCardPlayed" && event.card !== null ? [{ seq, event: { ...event, card: null } }] : []
  );
}
function stats(state) {
  const evil = (seat) => isEvil(state.roles[seat - 1]);
  return seatsOf(state.players).map((seat) => {
    const led = state.proposals.filter((p) => p.leader === seat);
    const voted = state.proposals.filter((p) => p.votes && p.votes[seat - 1] != null);
    const approvals = voted.filter((p) => p.votes[seat - 1] === true);
    const accurate = voted.filter((p) => p.votes[seat - 1] === !p.team.some(evil));
    const quests = state.quests.filter((q) => q.team.includes(seat));
    const a = state.assassination;
    const role = state.roles[seat - 1];
    const looked = (state.lady?.uses ?? []).filter((u) => u.holder === seat && u.target !== null);
    const hunted = a !== null || state.reason === "assassin_timeout";
    return {
      seat,
      stats: {
        proposals: led.length,
        proposalsApproved: led.filter((p) => p.approved === true).length,
        proposalsWithSelf: led.filter((p) => p.team.includes(seat)).length,
        votes: voted.length,
        approvals: approvals.length,
        accurateVotes: accurate.length,
        quests: quests.length,
        questsFailed: quests.filter((q) => !q.success).length,
        ...role === "assassin" && a ? { assassinations: 1, assassinHits: a.hit ? 1 : 0 } : {},
        ...role === "merlin" && hunted ? { merlinHunted: 1, merlinSurvived: a?.hit ? 0 : 1 } : {},
        // The Lady's uses, and how many found an evil player: her results are public once the game is over.
        ...looked.length > 0 ? { ladyChecks: looked.length, ladyFoundEvil: looked.filter((u) => evil(u.target)).length } : {}
      }
    };
  });
}
var avalonRules = {
  id: "avalon",
  rulesVersion: 1,
  players: { min: 5, max: 10, usual: [7, 10] },
  // 09: the names `/new` and `/rules` accept.
  aliases: ["阿瓦隆", "抵抗組織", "抵抗组织", "resistance", "the resistance"],
  settings: avalonSettings,
  initial,
  setup({ players, settings, mode, rng, now, dev }) {
    const roles = composition(settings, players);
    if (!roles) throw new Error(`no Avalon setup for ${players} players with these settings`);
    const leader = settings.firstLeader === "seat1" ? 1 : 1 + rng.int(players);
    return [
      // The owner's pinned role (dev only, 16) is swapped in after the shuffle: the deal is recorded as dealt.
      { type: "Dealt", players, settings, roles: pinRoles(rng.shuffle(roles), dev?.pins), mode },
      { type: "TeamBuilding", round: 1, attempt: 1, leader, at: now },
      // The Lady starts at the first leader's right (05 §1).
      ...settings.lady ? [{ type: "LadyGiven", seat: rightOf(leader, players) }] : []
    ];
  },
  decide,
  evolve,
  phase: phaseOf,
  view,
  prompts,
  outcome,
  deadlines,
  skip,
  awaited,
  // Who names Merlin is a secret inside the evil team until the end: the host's 🔔 counts nobody then, and an AI seat's
  // lines in the log stop.
  waitSecret: (state) => state.stage === "assassin",
  talk,
  // A departed seat is recorded (Q22): its result isn't counted, and a departed Assassin's call passes on.
  // A game ended early: its record shows every role, as at the end (no winner, so no outcome). Quest cards stay out of
  // every view (D10).
  reveal: (state) => ({ ...state, stage: "over" }),
  leave: (state, seat) => state.stage === "over" ? void 0 : { type: "left", seat },
  parseText,
  autoplay,
  // The roles a deal hands out at this count: the dev tools' 🎭 offers them (16).
  composition: (settings, players) => composition(settings, players) ?? void 0,
  // 🔮 透視 (16): who holds what, for the owner's board in dev only.
  seatRoles: (state) => state.roles.map((role, i) => ({ seat: i + 1, role })),
  secret: (event) => event.type === "Dealt" || event.type === "VoteCast" || event.type === "QuestCardPlayed" || event.type === "TargetChanged",
  scrub,
  scrubEnded,
  stats
};

// packages/game-avalon/src/copy.ts
var ROLE_NAMES = {
  merlin: ["梅林", "Merlin"],
  percival: ["派西維爾", "Percival"],
  servant: ["亞瑟的忠臣", "Loyal Servant of Arthur"],
  assassin: ["刺客", "Assassin"],
  morgana: ["莫甘娜", "Morgana"],
  mordred: ["莫德雷德", "Mordred"],
  oberon: ["奧伯倫", "Oberon"],
  minion: ["莫德雷德的爪牙", "Minion of Mordred"]
};
var SHORT_NAMES = {
  servant: ["忠臣", "Servant"],
  minion: ["爪牙", "Minion"]
};
function roleName(role, lang) {
  const [zh, en] = ROLE_NAMES[role];
  return pick(lang)(zh, en);
}
function shortRoleName(role, lang) {
  const [zh, en] = SHORT_NAMES[role] ?? ROLE_NAMES[role];
  return pick(lang)(zh, en);
}
function teamName(team, lang) {
  return team === "good" ? pick(lang)("正義方", "Good") : pick(lang)("邪惡方", "Evil");
}
function rolesLine(roles, lang) {
  const t = pick(lang);
  const side = (team) => ROLES.filter((r) => TEAM_OF[r] === team && roles.includes(r)).map((r) => {
    const n = roles.filter((x) => x === r).length;
    const name = shortRoleName(r, lang);
    return n > 1 ? t(`${name}×${n}`, `${n} ${name}s`) : name;
  }).join(t("、", ", "));
  return `${side("good")}${t("｜", " | ")}${side("evil")}`;
}
function limit(seconds2, lang, short = false) {
  const t = pick(lang);
  if (seconds2 === 0) return short ? t("不限", "off") : t("不限時", "no limit");
  return short && seconds2 > 60 && seconds2 % 60 > 0 ? `${Math.floor(seconds2 / 60)}:${String(seconds2 % 60).padStart(2, "0")}` : duration(seconds2, lang);
}
function duration(seconds2, lang) {
  const t = pick(lang);
  const m = Math.floor(seconds2 / 60);
  const s = seconds2 % 60;
  if (m === 0) return t(`${s} 秒`, `${s} s`);
  if (s === 0) return t(`${m} 分`, `${m} min`);
  return t(`${m} 分 ${s} 秒`, `${m} min ${s} s`);
}
function sizesLine(players, lang) {
  const two = twoFailQuest(players);
  return teamSizes(players).map((n, i) => `${n}${two === i + 1 ? "*" : ""}`).join(lang === "en" ? " · " : "・");
}
function lobbyLines(settings, players, lang, detail = false) {
  const t = pick(lang);
  const count2 = Math.min(10, Math.max(5, players));
  const roles = composition(settings, count2);
  const lines = [];
  if (roles) {
    lines.push(
      (count2 === players ? "" : t(`${count2} 人時：`, `At ${count2} players: `)) + rolesLine(roles, lang)
    );
  }
  if (!detail) return lines;
  const two = twoFailQuest(count2) !== null;
  lines.push(
    t("任務人數 ", "Team sizes ") + sizesLine(count2, lang) + (two ? t("（* 要 2 張失敗）", " (* needs 2 Fails)") : "")
  );
  if (settings.lady && count2 < 7) {
    lines.push(
      t("（湖中女神建議 7 人以上）", "(The Lady of the Lake is suggested from 7 players)")
    );
  }
  if (settings.roles === "custom") {
    if (settings.morgana && !settings.percival) {
      lines.push(
        t("（沒有派西維爾時，莫甘娜沒有作用）", "(Without Percival, Morgana has nothing to fool)")
      );
    }
    if (settings.mordred && !settings.merlin) {
      lines.push(
        t("（沒有梅林時，莫德雷德沒有作用）", "(Without Merlin, Mordred has nobody to hide from)")
      );
    }
  }
  return lines;
}
function settingLabel(key, lang) {
  const t = pick(lang);
  switch (key) {
    case "roles":
      return t("角色", "Roles");
    case "merlin":
      return t("梅林與刺客", "Merlin & Assassin");
    case "percival":
      return t("派西維爾", "Percival");
    case "morgana":
      return t("莫甘娜", "Morgana");
    case "mordred":
      return t("莫德雷德", "Mordred");
    case "oberon":
      return t("奧伯倫", "Oberon");
    case "roleset":
      return t("🎭 角色", "🎭 Roles");
    case "houserules":
      return t("📜 規則細節", "📜 Finer rules");
    case "knowledge":
      return t("身分資訊", "Role info");
    case "fifthRejection":
      return t("第五次否決", "5th no");
    case "firstLeader":
      return t("首任隊長", "First leader");
    case "voteChanges":
      return t("改票", "Revote");
    case "lady":
      return t("🌊 湖中女神", "🌊 The Lady");
    case "withdraw":
      return t("隊長撤回一次", "Taking a team back");
    case "timers":
      return t("⏱️ 時限", "⏱️ Timers");
    case "timerset":
      return t("⏱️ 時限", "⏱️ Timers");
    case "teamSeconds":
      return t("選隊伍", "Picking a team");
    case "voteSeconds":
      return t("投票", "Voting");
    case "questSeconds":
      return t("出任務", "Quest cards");
    case "ladySeconds":
      return t("湖中女神", "The Lady");
    case "assassinSeconds":
      return t("刺殺", "Naming Merlin");
    default:
      return key;
  }
}
function settingValue(key, value, lang, short = false) {
  const t = pick(lang);
  switch (key) {
    case "roles":
      return value === "basic" ? t("基本版", "basic") : value === "custom" ? t("自訂", "custom") : t("標準", "standard");
    case "merlin":
    case "percival":
    case "morgana":
    case "mordred":
    case "oberon":
      return value ? t("有", "in") : t("無", "out");
    case "knowledge":
      return value === "script" ? t("閉眼唸稿", "read aloud") : t("機器人說", "by the bot");
    case "fifthRejection":
      return value === "auto_approve" ? t("自動通過", "auto-approve") : t("邪惡方勝", "evil wins");
    case "firstLeader":
      return value === "seat1" ? t("1 號", "seat #1") : t("隨機", "random");
    case "voteChanges":
      return value === "locked" ? t("不行", "no") : t("可以", "yes");
    case "lady":
    case "timers":
      return value ? t("開", "on") : t("關", "off");
    case "withdraw":
      return value ? t("可以", "yes") : t("不行", "no");
    case "teamSeconds":
    case "voteSeconds":
    case "questSeconds":
    case "ladySeconds":
    case "assassinSeconds":
      return typeof value === "number" ? limit(value, lang, short) : String(value);
    default:
      return String(value);
  }
}
function issueText(issue, lang) {
  const t = pick(lang);
  const p = issue.params ?? {};
  switch (issue.code) {
    case "script_in_person":
      return t(
        "閉眼唸稿只適用面對面；線上請用「機器人說」",
        "The eyes-closed script needs one table; online, let the bot tell"
      );
    case "percival_needs_merlin":
      return t("派西維爾需要梅林", "Percival needs Merlin");
    case "too_many_evil":
      return t(
        `${p.players} 人局只有 ${p.evil} 個邪惡方，選了 ${p.specials} 個邪惡角色`,
        `${p.players} players have ${p.evil} evil seats, and ${p.specials} evil roles are picked`
      );
    case "too_many_good":
      return t(
        `${p.players} 人局只有 ${p.good} 個正義方，選了 ${p.specials} 個正義角色`,
        `${p.players} players have ${p.good} good seats, and ${p.specials} good roles are picked`
      );
    default:
      return issue.code;
  }
}
function rejectionText(rejection, lang) {
  const t = pick(lang);
  const p = rejection.params ?? {};
  switch (rejection.rejected) {
    case "game_over":
      return t("遊戲已經結束了", "The game is over");
    case "not_a_seat":
      return t("你不在這局遊戲裡", "You're not in this game");
    case "not_leader":
      return t("只有隊長可以選人", "Only the leader picks the team");
    case "team_full":
      return t(
        `已經選滿 ${p.need} 人了：先點一位取消`,
        `The team is full (${p.need}): tap someone to drop them first`
      );
    case "team_size":
      return t(
        `需要 ${p.need} 人，你選了 ${p.got} 人`,
        `The team needs ${p.need}; you have ${p.got}`
      );
    case "seat_range":
      return t(
        `沒有 ${p.seat} 號：這桌是 1–${p.players} 號`,
        `There is no seat #${p.seat}: this table has #1–#${p.players}`
      );
    case "seat_duplicate":
      return t(`${p.seat} 號重複了`, `Seat #${p.seat} is there twice`);
    case "vote_locked":
      return t("這桌設定投票後不能改", "At this table a vote is final");
    case "withdraw_off":
      return t("這桌沒有開放隊長撤回", "At this table a team cannot be taken back");
    case "withdrawn_once":
      return t("每位隊長只能撤回一次", "A leader can take a team back only once");
    case "not_on_team":
      return t("你不在這次任務的隊伍裡", "You're not on this quest");
    case "card_played":
      return t("你已經出過牌了", "You have played your card");
    case "good_must_succeed":
      return t("你是正義方，只能出成功", "You are good: you can only play Success");
    case "not_assassin":
      return t("只有刺客可以刺殺", "Only the Assassin names Merlin");
    case "target_evil":
      return t("只能刺殺正義方的玩家", "The Assassin names a good player");
    case "no_target":
      return t("先選一位要刺殺的玩家", "Pick who to name first");
    case "one_target":
      return t("只能選一位：輸入一個座號", "Name one player: type one seat number");
    case "not_holder":
      return t("只有湖中女神的持有者可以查驗", "Only the Lady’s holder examines");
    case "lady_self":
      return t("不能查驗自己", "You can't examine yourself");
    case "lady_held":
      return t(
        `${p.seat} 號拿過湖中女神，不能被查驗`,
        `#${p.seat} has held the Lady and can't be examined`
      );
    case "no_pick":
      return t("先選一位要查驗的玩家", "Pick who to examine first");
    case "stale":
      return t("這一步已經過去了", "That step is over");
    default:
      return t("現在不能這樣做", "You can't do that now");
  }
}
function rulesText(lang) {
  return pick(lang)(
    "🏰 阿瓦隆（5–10 人）\n正義方（亞瑟的忠臣）對抗邪惡方（莫德雷德的爪牙）。開局時機器人私訊發身分，邪惡方互相認得（奧伯倫除外）。\n\n每一輪：\n• 隊長選人出任務：點座位按鈕，或直接輸入座號（例：1 3 4），再按 ✅ 確認隊伍。\n• 所有人（包括隊長）同時投贊成或反對；過半數贊成才通過，平手算否決。\n• 否決：隊長順時針交給下一位，同一輪再提案。同一輪第 5 次否決，邪惡方獲勝。\n• 通過：隊員祕密出牌。正義方只能出成功，邪惡方可以出成功或失敗。只要 1 張失敗，任務就失敗——7 人以上的第 4 輪要 2 張失敗。\n• 只公布失敗張數；是誰出的失敗，永遠不會公開，遊戲結束後也不會。\n\n結局：3 個任務失敗，邪惡方獲勝。3 個任務成功，刺客還有一次機會：猜中梅林，邪惡方獲勝；猜錯，正義方獲勝。\n\n湖中女神（房主可在設定開啟）：開局交給首任隊長右手邊的人。第 2、3、4 輪任務後，持有者祕密查看一位玩家是正義方還是邪惡方，再把湖中女神交給他；拿過的人不能被查驗。查到什麼只有持有者知道，要不要說、說真話還是假話都可以。\n\n隊長撤回（本桌規則，房主可在設定關閉）：投票結束前，隊長可以撤回隊伍、重選一次；剛才的票不算，也不公開。下一支隊伍就不能再撤回，換下一位隊長才有新的一次。\n\n角色：\n• 梅林：知道邪惡方是誰（莫德雷德除外），但不能被刺客認出來。\n• 派西維爾：知道誰是梅林——如果莫甘娜在場，會看到兩位候選人。\n• 亞瑟的忠臣：沒有額外資訊。\n• 刺客：三個任務成功後，由刺客刺殺梅林。\n• 莫甘娜：在派西維爾眼中看起來像梅林。\n• 莫德雷德：梅林看不到莫德雷德。\n• 奧伯倫：不認識其他邪惡方，其他邪惡方也不認識奧伯倫；梅林看得到奧伯倫。\n• 莫德雷德的爪牙：普通的邪惡方。\n\n各輪任務人數：5 人 2・3・2・3・3｜6 人 2・3・4・3・4｜7 人 2・3・3・4*・4｜8–10 人 3・4・4・5*・5（* 需 2 張失敗）\n指令：/role 再看一次身分，/table 把牌桌叫回最下面；每一次投票的紀錄：按「📜 紀錄」，結束後在復盤下面。",
    `🏰 Avalon (5–10 players)
Good (Arthur's loyal servants) against Evil (Mordred's minions). The bot deals the roles in private; the evil players know each other (except Oberon).

Each round:
• The leader picks a team: tap the seats, or type their numbers (e.g. 1 3 4), then ✅ confirm.
• Everyone, the leader too, votes at once; more than half must approve, a tie rejects.
• Rejected: the next player clockwise leads and proposes again. A fifth rejection in one round: evil wins.
• Approved: the team plays cards in secret. Good can only play Success; evil may play either. One Fail fails the quest; with 7+ players, quest 4 needs two.
• Only the number of Fails is shown. Who played them is never revealed, not even after the game.

The end: three failed quests and evil wins. Three successful quests, and the Assassin gets one guess: name Merlin and evil wins; miss and good wins.

The Lady of the Lake (the host can switch her on): she starts with the player to the first leader’s right. After quests 2, 3 and 4 her holder secretly sees whether one player is good or evil, then hands her to that player; nobody who has held her can be examined. Only the holder knows the result, and may tell it — truly or not.

Taking a team back (a house rule; the host can switch it off): until the last vote is in, the leader may take the team back and pick again, once; the votes cast on it don’t count and are never shown. The next team can’t be taken back; the next leader gets their own once.

Roles:
• Merlin knows the evil players (except Mordred), and must not be found by the Assassin.
• Percival knows Merlin; with Morgana in play, Percival sees two candidates.
• Loyal Servant of Arthur: no extra knowledge.
• Assassin: names Merlin after three successes.
• Morgana looks like Merlin to Percival.
• Mordred is hidden from Merlin.
• Oberon doesn't know the other evil players and they don't know Oberon; Merlin sees Oberon.
• Minion of Mordred: a plain evil player.

Team sizes: 5 players 2·3·2·3·3 | 6: 2·3·4·3·4 | 7: 2·3·3·4*·4 | 8–10: 3·4·4·5*·5 (* needs 2 Fails)
Commands: /role shows your role again, /table brings the table back to the bottom; the vote track: "📜 Record", after the game under the review.`
  );
}
function scriptText(roles, lang) {
  const t = pick(lang);
  const has = (r) => roles.includes(r);
  const steps = [
    t(
      "所有人閉上眼睛，手握拳放在面前。",
      "Everyone, close your eyes and put your fists in front of you."
    )
  ];
  steps.push(
    has("oberon") ? t(
      "邪惡方（奧伯倫除外）請睜眼，確認彼此身分。……邪惡方請閉眼。",
      "Evil players, except Oberon, open your eyes and look at each other. … Evil, close your eyes."
    ) : t(
      "邪惡方請睜眼，確認彼此身分。……邪惡方請閉眼。",
      "Evil players, open your eyes and look at each other. … Evil, close your eyes."
    )
  );
  if (has("merlin")) {
    steps.push(
      has("mordred") ? t(
        "邪惡方（莫德雷德除外）請豎起大拇指。梅林請睜眼，看看誰是邪惡方。",
        "Evil players, except Mordred, raise your thumbs. Merlin, open your eyes and see the evil players."
      ) : t(
        "邪惡方請豎起大拇指。梅林請睜眼，看看誰是邪惡方。",
        "Evil players, raise your thumbs. Merlin, open your eyes and see the evil players."
      ),
      t("邪惡方放下拇指。梅林請閉眼。", "Evil, put your thumbs down. Merlin, close your eyes.")
    );
  }
  if (has("percival") && has("merlin")) {
    steps.push(
      has("morgana") ? t(
        "梅林與莫甘娜請豎起大拇指。派西維爾請睜眼，找出梅林。",
        "Merlin and Morgana, raise your thumbs. Percival, open your eyes and find Merlin."
      ) : t(
        "梅林請豎起大拇指。派西維爾請睜眼，認識梅林。",
        "Merlin, raise your thumb. Percival, open your eyes and see Merlin."
      ),
      has("morgana") ? t(
        "梅林與莫甘娜放下拇指。派西維爾請閉眼。",
        "Merlin and Morgana, thumbs down. Percival, close your eyes."
      ) : t("梅林放下拇指。派西維爾請閉眼。", "Merlin, thumb down. Percival, close your eyes.")
    );
  }
  steps.push(t("所有人請睜眼，遊戲開始。", "Everyone, open your eyes. The game begins."));
  return [
    t("📖 閉眼腳本（請房主唸出來）", "📖 The eyes-closed script (for the host to read aloud)"),
    ...steps.map((s, i) => `${i + 1}. ${s}`)
  ].join("\n");
}

// packages/game-avalon/src/ui.ts
var ICON = "🏰";
var sep = (lang) => lang === "en" ? ", " : "、";
function names(seats, ctx) {
  return seats.map((s) => seatLabel(s, ctx)).join(sep(ctx.lang));
}
function numbers(seats, lang) {
  return lang === "en" ? seats.map((s) => `#${s}`).join(", ") : `${seats.join("、")} 號`;
}
function compact(seat, ctx) {
  const name = ctx.seats.find((s) => s.seat === seat)?.name;
  return name ? `${seat} ${name}` : String(seat);
}
var sizeOf = (view2, round = view2.round) => view2.sizes[round - 1] ?? 0;
var playing = (view2) => view2.stage === "team" || view2.stage === "vote" || view2.stage === "quest";
function track(view2) {
  return [1, 2, 3, 4, 5].map((round) => {
    const q = view2.quests.find((x) => x.round === round);
    if (q) return q.success ? "✅" : "❌";
    return round === view2.round && playing(view2) ? "⏳" : "⬜";
  }).join(" ");
}
function rejections(view2) {
  const n = Math.max(0, view2.attempt - 1);
  return "●".repeat(n) + "○".repeat(Math.max(0, 5 - n));
}
function fifthWarning(view2, lang) {
  const t = pick(lang);
  return view2.fifthRejection === "auto_approve" ? t(
    "🔨 本輪第 5 次提案：這支隊伍會自動通過",
    "🔨 The fifth proposal of the round: this team goes without a vote"
  ) : t(
    "⚠️ 本輪第 5 次提案：再否決，邪惡方直接獲勝！",
    "⚠️ The fifth proposal of the round: one more rejection and evil wins!"
  );
}
function twoFailNote(lang) {
  return pick(lang)(
    "（這一輪要 2 張失敗，任務才會失敗）",
    "(This quest fails only with two Fail cards.)"
  );
}
function ladyLine(holder, holders, ctx) {
  const t = pick(ctx.lang);
  return t(`🌊 湖中女神：${seatLabel(holder, ctx)}`, `🌊 Lady of the Lake: ${seatLabel(holder, ctx)}`) + (holders.length > 1 ? t(`｜拿過：${numbers(holders, "zh")}`, ` | has held her: ${numbers(holders, "en")}`) : "");
}
function ladyUseLine(use, ctx) {
  const t = pick(ctx.lang);
  return t(
    `🌊 ${seatLabel(use.holder, ctx)} 查驗了 ${seatLabel(use.target, ctx)}，湖中女神交給 ${seatLabel(use.target, ctx)}`,
    `🌊 ${seatLabel(use.holder, ctx)} examined ${seatLabel(use.target, ctx)}, who takes the Lady`
  );
}
function lapseOf(view2, stage, round, attempt) {
  return view2.lapses.find(
    (l) => l.stage === stage && l.round === round && (attempt === void 0 || l.attempt === attempt)
  );
}
function lapseLine(l, view2, ctx) {
  const t = pick(ctx.lang);
  const mark = l.by === "host" ? "⏭️" : l.by === "absent" ? "🚪" : "⏰";
  const why = l.by === "host" ? t("房主略過", "the host skipped") : l.by === "absent" ? t("已離開", "left the table") : t("時間到", "time ran out");
  const who = (lang) => numbers(l.seats, lang);
  switch (l.stage) {
    case "team":
      return t(
        `${mark} 隊長沒送出隊伍（${why}）：系統用他選的人，再從隊長起順時針補齊`,
        `${mark} The leader sent no team (${why}): their picks, then the seats from the leader on clockwise`
      );
    case "vote":
      return t(
        `${mark} ${who("zh")}沒投票（${why}）：算作不贊成`,
        `${mark} ${who("en")} did not vote (${why}): not an approval`
      );
    case "quest":
      return t(
        `${mark} ${who("zh")}沒出牌（${why}）：以成功計`,
        `${mark} ${who("en")} played no card (${why}): counted as Success`
      );
    case "lady": {
      const use = view2.lady?.uses.find((u) => u.round === l.round);
      return use?.target ? t(
        `${mark} 湖中女神沒按確定（${why}）：以選好的 ${seatLabel(use.target, ctx)} 為準`,
        `${mark} The Lady was not confirmed (${why}): her pick, ${seatLabel(use.target, ctx)}, stands`
      ) : t(
        `${mark} 湖中女神沒有選人（${why}）：這一輪不查驗`,
        `${mark} The Lady picked nobody (${why}): no examination this round`
      );
    }
    case "assassin":
      return view2.assassination ? t(
        `${mark} 刺客沒按確定（${why}）：以選好的 ${seatLabel(view2.assassination.target, ctx)} 為準`,
        `${mark} The Assassin did not confirm (${why}): the pick, ${seatLabel(view2.assassination.target, ctx)}, stands`
      ) : t(
        `${mark} 刺客沒有選人（${why}）：刺殺失敗`,
        `${mark} The Assassin named nobody (${why}): no hit`
      );
  }
}
function endText(reason, lang) {
  const t = pick(lang);
  switch (reason) {
    case "three_fails":
      return t("😈 邪惡方獲勝！三個任務失敗。", "😈 Evil wins! Three quests failed.");
    case "five_rejections":
      return t(
        "😈 邪惡方獲勝！同一輪 5 次提案都被否決。",
        "😈 Evil wins! Five teams were rejected in one round."
      );
    case "merlin_assassinated":
      return t("😈 邪惡方獲勝！刺客找到了梅林。", "😈 Evil wins! The Assassin found Merlin.");
    case "assassin_missed":
      return t("🏆 正義方獲勝！刺客沒有找到梅林。", "🏆 Good wins! The Assassin missed Merlin.");
    case "assassin_timeout":
      return t("🏆 正義方獲勝！刺客沒有出手。", "🏆 Good wins! The Assassin named nobody.");
    case "three_successes":
      return t("🏆 正義方獲勝！三個任務成功。", "🏆 Good wins! Three quests succeeded.");
    default:
      return t("🏁 遊戲結束", "🏁 Game over");
  }
}
function board(view2, ctx) {
  const t = pick(ctx.lang);
  const b = new TextBuilder();
  b.line(`${ICON} ${t("阿瓦隆", "Avalon")}｜${t("桌號", "table")} ${ctx.code}`);
  b.line();
  b.line(t("任務：", "Quests: ") + track(view2));
  b.line(
    t("各輪人數：", "Team sizes: ") + sizesLine(view2.players, ctx.lang) + (view2.twoFails ? t("（* 需 2 張失敗）", " (* needs 2 Fails)") : "")
  );
  if (view2.lady) b.line(ladyLine(view2.lady.holder, view2.lady.holders, ctx));
  if (playing(view2)) {
    b.line(
      t(
        `第 ${view2.round} 輪・第 ${view2.attempt} 次提案`,
        `Round ${view2.round} · proposal ${view2.attempt}`
      ) + (view2.attempt > 1 ? t(`　否決 ${rejections(view2)}`, ` · rejected ${rejections(view2)}`) : "")
    );
    if (view2.attempt >= 5 && view2.stage !== "quest") b.line(fifthWarning(view2, ctx.lang));
  }
  b.line();
  for (const info of ctx.seats) {
    const s = info.seat;
    const who = ` ${seatLabel(s, ctx)}` + (info.host ? " 🏠" : "") + (s === ctx.me ? t("（你）", " (you)") : "") + seatStatusMark(info);
    const marks = [];
    const role = view2.roles?.[s - 1];
    if (view2.stage === "over" && role) {
      marks.push(shortRoleName(role, ctx.lang) + (view2.winner === TEAM_OF[role] ? " 🏆" : ""));
    } else {
      if (playing(view2) && s === view2.leader) marks.push("👑");
      if (view2.lady?.holder === s) marks.push("🌊");
      if (view2.team.includes(s)) marks.push("⚔️");
      if (view2.stage === "vote") marks.push(view2.voted.includes(s) ? "✅" : "⏳");
      if (view2.stage === "quest" && view2.team.includes(s)) {
        marks.push(view2.played.includes(s) ? "🃏" : "⏳");
      }
    }
    b.line(marks.length > 0 ? `${who}　${marks.join(" ")}` : who);
  }
  const log = questLog(view2, ctx);
  if (log.length > 0) {
    b.line();
    for (const line of log) b.line(line);
  }
  if (view2.stage !== "setup") b.line();
  switch (view2.stage) {
    case "team":
      b.line(
        view2.withdrawn ? t(
          `↩️ 隊長 ${seatLabel(view2.leader, ctx)} 撤回了隊伍，正在重選 ${sizeOf(view2)} 人…`,
          `↩️ The leader, ${seatLabel(view2.leader, ctx)}, took the team back and is picking ${sizeOf(view2)} again…`
        ) : t(
          `⏳ 隊長 ${seatLabel(view2.leader, ctx)} 正在選 ${sizeOf(view2)} 人…`,
          `⏳ The leader, ${seatLabel(view2.leader, ctx)}, is picking ${sizeOf(view2)}…`
        )
      );
      break;
    case "vote":
      b.line(
        t(
          `🗳️ 投票中 ${view2.voted.length}/${view2.players}`,
          `🗳️ Voting: ${view2.voted.length}/${view2.players}`
        )
      );
      break;
    case "quest":
      b.line(
        t(
          `⚔️ 任務中：已出牌 ${view2.played.length}/${view2.team.length}`,
          `⚔️ On the quest: ${view2.played.length}/${view2.team.length} cards in`
        )
      );
      break;
    case "lady":
      if (view2.lady) {
        b.line(
          t(
            `🌊 湖中女神：${seatLabel(view2.lady.holder, ctx)} 正在選一位查驗…`,
            `🌊 The Lady of the Lake: ${seatLabel(view2.lady.holder, ctx)} is choosing whom to examine…`
          )
        );
      }
      break;
    case "assassin":
      b.line(
        t(
          "🗡️ 三個任務成功！刺客正在找梅林…",
          "🗡️ Three successes! The Assassin is looking for Merlin…"
        )
      );
      break;
    case "over":
      b.line(endText(view2.reason, ctx.lang));
      break;
    default:
      break;
  }
  return b.build({ silent: true });
}
var bare = (seats, lang) => seats.join(sep(lang));
var lapseMark = (l) => l.by === "host" ? "⏭️" : l.by === "absent" ? "🚪" : "⏰";
function questsLine(view2, lang) {
  const t = pick(lang);
  const quests = view2.sizes.map((size, i) => {
    const q = view2.quests.find((x) => x.round === i + 1);
    if (q) return questMark(q);
    return playing(view2) && view2.round === i + 1 ? "⏳" : String(size);
  }).join(" ");
  const rejected = Math.max(0, view2.attempt - 1);
  return t(`任務 ${quests}`, `Quests ${quests}`) + (playing(view2) ? t(`　否決 ${rejected}/5`, `  Rejected ${rejected}/5`) : "");
}
function votesLine(p, view2, lang) {
  const t = pick(lang);
  if (p.auto) return t("🔨 第 5 次提案，自動通過", "🔨 Fifth team: went without a vote");
  const of = (vote) => (p.votes ?? []).flatMap((v, i) => v === vote ? [i + 1] : []);
  const side = (seats) => seats.length > 0 ? bare(seats, lang) : t("無", "none");
  const none = of(null);
  const lapse = lapseOf(view2, "vote", p.round, p.attempt);
  return [
    `👍 ${side(of(true))}`,
    `👎 ${side(of(false))}`,
    ...none.length > 0 ? [`${lapse ? lapseMark(lapse) : "⏳"} ${bare(none, lang)} ${t("沒投", "no vote")}`] : []
  ].join(t("　", "  "));
}
function questShort(q, lang) {
  const t = pick(lang);
  const fails = t(`${q.fails} 張失敗`, failsEn(q.fails));
  if (!q.success) return `❌ ${fails}`;
  return q.fails > 0 ? t(`✅ 成功，${fails}`, `✅ Success, ${fails}`) : t("✅ 任務成功", "✅ Success");
}
function filledLines(view2, lang) {
  const l = lapseOf(view2, "team", view2.round, view2.attempt);
  if (!l) return [];
  const mark = lapseMark(l);
  return [pick(lang)(`${mark} 隊長沒送出，由系統補齊`, `${mark} Not sent in time: filled up`)];
}
function lastTeamLines(view2, ctx) {
  const t = pick(ctx.lang);
  const p = view2.proposals.filter((x) => x.approved !== null).at(-1);
  if (!p) return [];
  const q = p.approved ? view2.quests.find((x) => x.round === p.round) : void 0;
  const unplayed = q && lapseOf(view2, "quest", q.round);
  const team = p.team.map((s) => cardSeat(s, ctx)).join(sep(ctx.lang));
  const nums = bare(p.team, ctx.lang);
  return [
    view2.stage === "quest" ? t(`⚔️ 隊員：${team}`, `⚔️ Team: ${team}`) : t(`上一隊 ${nums}：`, `Last team ${nums}: `) + (q ? questShort(q, ctx.lang) : t("否決", "rejected")),
    ...view2.stage === "quest" ? filledLines(view2, ctx.lang) : [],
    votesLine(p, view2, ctx.lang),
    ...unplayed ? [
      t(
        `${lapseMark(unplayed)} ${bare(unplayed.seats, "zh")} 沒出牌，算成功`,
        `${lapseMark(unplayed)} ${bare(unplayed.seats, "en")}: no card, a Success`
      )
    ] : []
  ];
}
function ladyLines(view2, ctx) {
  const { lady } = view2;
  if (!lady || !playing(view2)) return [];
  const t = pick(ctx.lang);
  const use = lady.uses.find((u) => u.round === view2.round - 1);
  const lapse = use && lapseOf(view2, "lady", use.round);
  const mark = lapse ? `${lapseMark(lapse)} ` : "";
  if (!use) {
    const holder = cardSeat(lady.holder, ctx);
    return [t(`🌊 湖中女神：${holder}`, `🌊 The Lady: ${holder}`)];
  }
  const by = cardSeat(use.holder, ctx);
  if (use.target === null) return [`🌊 ${mark}${t(`${by} 沒有查驗`, `${by}: nobody examined`)}`];
  const target = cardSeat(use.target, ctx);
  return [
    `🌊 ${mark}${t(`${by} 查驗了 ${target}，女神給 ${use.target} 號`, `${by} examined ${target}, now the holder`)}`
  ];
}
function roundNotes(view2, lang) {
  const t = pick(lang);
  return [
    ...view2.twoFails === view2.round ? [t("🛡️ 這輪要 2 張失敗才算失敗", "🛡️ This quest takes two Fails")] : [],
    ...view2.attempt >= 5 && view2.stage !== "quest" ? [
      view2.fifthRejection === "auto_approve" ? t("🔨 第 5 次提案：不投票，直接出發", "🔨 Fifth team: it goes without a vote") : t("⚠️ 再否決一次，邪惡方就贏了！", "⚠️ Rejected again, evil wins!")
    ] : []
  ];
}
function seatChoices(p, ctx, chosen) {
  return p.options.filter((o) => o.arg !== "ok").map((o) => {
    const seat = Number(o.arg);
    const gone = ctx.seats.find((s) => s.seat === seat)?.status === "left";
    return {
      label: `${chosen(seat) ? "✓ " : ""}${gone ? "🚪 " : ""}${buttonSeat(seat, ctx)}`,
      prompt: p.key,
      option: o.arg
    };
  });
}
var confirmButton = (p, label, style, ready) => ({ label, prompt: p.key, option: "ok", ...ready && style ? { style } : {} });
function voteRows(p, view2, lang) {
  const choice = (option, approve, style) => ({
    label: voteLabel(approve, lang).replace(
      /^\S+/u,
      (icon) => view2.myVote === approve ? "✓" : icon
    ),
    prompt: p.key,
    option,
    ...view2.myVote === null || view2.myVote === approve ? { style } : {}
  });
  const has = (arg) => p.options.some((o) => o.arg === arg);
  return [
    ...has("y") ? [[choice("y", true, "success"), choice("n", false, "danger")]] : [],
    ...has("w") ? [[{ ...withdrawButton(lang), prompt: p.key, option: "w" }]] : []
  ];
}
function card(view2, prompts2, ctx) {
  const t = pick(ctx.lang);
  const round = t(`第 ${view2.round} 輪`, `Round ${view2.round}`);
  const chapter = (phase) => `${round}${t("・", " · ")}${phase}`;
  const nth = view2.attempt;
  const asked = prompts2.find((p) => p.options.length > 0);
  const leader = cardSeat(view2.leader, ctx);
  const size = sizeOf(view2);
  const table = [questsLine(view2, ctx.lang), ...lastTeamLines(view2, ctx), ...ladyLines(view2, ctx)];
  const back = view2.withdrawals.find((w) => w.round === view2.round && w.attempt === view2.attempt);
  const taken = back ? [
    t(
      `↩️ 隊長撤回了 ${bare(back.team, "zh")}，票不算`,
      `↩️ ${bare(back.team, "en")} taken back, votes void`
    )
  ] : [];
  const seen = view2.lady?.findings.at(-1);
  const showed = seen && seen.holder === view2.me && seen.round === view2.round - 1 && view2.attempt === 1 ? {
    advice: t(
      `👉 ${cardSeat(seen.target, ctx)} 是哪一方：看 👁`,
      `👉 Which side is ${cardSeat(seen.target, ctx)}? See 👁`
    )
  } : {};
  switch (view2.stage) {
    case "team": {
      const draft = view2.draft ?? [];
      return {
        title: (asked ? t(`👑 你是隊長：選 ${size} 人出任務`, `👑 You lead: pick ${size}`) : t(`👑 ${leader} 選 ${size} 人中`, `👑 ${leader} picks ${size}`)) + `｜${round}`,
        table: [...table, ...taken, ...roundNotes(view2, ctx.lang)],
        ...showed,
        ...asked ? {
          choices: seatChoices(asked, ctx, (s) => draft.includes(s)),
          rows: [
            [
              confirmButton(
                asked,
                t(
                  `✅ 確認隊伍（${draft.length}/${size}）`,
                  `✅ Confirm (${draft.length}/${size})`
                ),
                "success",
                draft.length === size
              )
            ]
          ]
        } : {},
        chapter: chapter(t(`👑 第 ${nth} 次提案`, `👑 Proposal ${nth}`))
      };
    }
    case "vote": {
      const open = asked?.options.some((o) => o.arg === "y") ?? false;
      const team = view2.team.map((s) => cardSeat(s, ctx)).join(sep(ctx.lang));
      return {
        title: (!open ? t("🗳️ 投票中", "🗳️ The vote") : view2.myVote === null ? t("🗳️ 投票：這隊出任務嗎？", "🗳️ Send this team?") : t("🗳️ 投好了，還可以改", "🗳️ Voted (can change)")) + `｜${round}`,
        table: [
          ...table,
          ...taken,
          "",
          t(`👑 ${leader} 提名：${team}`, `👑 ${leader} named: ${team}`),
          ...filledLines(view2, ctx.lang),
          ...roundNotes(view2, ctx.lang)
        ],
        ...showed,
        ...view2.myVote === null ? {} : {
          mine: view2.myVote ? t("✅ 你投贊成", "✅ Approved") : t("❌ 你投反對", "❌ Rejected")
        },
        waits: ctx.seats.map((s) => s.seat).filter((s) => !view2.voted.includes(s)),
        ...asked ? { rows: voteRows(asked, view2, ctx.lang) } : {},
        chapter: chapter(t(`🗳️ 第 ${nth} 次提案投票`, `🗳️ Vote on proposal ${nth}`))
      };
    }
    case "quest":
      return {
        title: (asked ? t("⚔️ 請出牌", "⚔️ Play your card") : t("⚔️ 出任務中", "⚔️ On the quest")) + `｜${round}`,
        table: [...table, ...roundNotes(view2, ctx.lang)],
        // Once the card is in it says so, never which one, good and evil alike (D10, S4).
        ...view2.me !== null && view2.played.includes(view2.me) ? { mine: t("🃏 你已出牌", "🃏 Card played") } : {},
        waits: view2.team.filter((s) => !view2.played.includes(s)),
        ...asked ? {
          advice: t("👉 出了不能改；只公布失敗張數", "👉 Final; only the Fails are counted"),
          rows: [
            [
              {
                label: t("✅ 成功", "✅ Success"),
                prompt: asked.key,
                option: "s",
                style: "success"
              },
              { label: t("❌ 失敗", "❌ Fail"), prompt: asked.key, option: "f", style: "danger" }
            ]
          ]
        } : {},
        chapter: chapter(t("⚔️ 出任務", "⚔️ The quest"))
      };
    case "lady": {
      const target = view2.lady?.pick ?? null;
      const holder = view2.lady ? cardSeat(view2.lady.holder, ctx) : "";
      return {
        title: (asked ? t("🌊 湖中女神：查驗誰？", "🌊 The Lady: examine whom?") : t(`🌊 ${holder} 選人查驗中`, `🌊 ${holder} examines`)) + `｜${round}`,
        table,
        ...asked ? {
          advice: t("👉 結果只有你知道，女神交給對方", "👉 Only you learn it; they get her"),
          choices: seatChoices(asked, ctx, (s) => s === target),
          rows: [
            [
              confirmButton(
                asked,
                t("🌊 確定查驗", "🌊 Examine") + (target === null ? "" : ` ${buttonSeat(target, ctx)}`),
                "primary",
                target !== null
              )
            ]
          ]
        } : {},
        chapter: chapter(t("🌊 湖中女神", "🌊 The Lady of the Lake"))
      };
    }
    case "assassin":
      return {
        title: t("🗡️ 三個任務成功，刺客在找梅林", "🗡️ The Assassin looks for Merlin"),
        table: [
          ...table,
          "",
          t("😈 邪惡方：按 👁 看全隊，和刺客討論", "😈 Evil: 👁 shows your team; talk it over"),
          ...ctx.mode === "online" ? [t("（邪惡方打的字只有邪惡方看得到）", "(What evil types, evil alone reads)")] : [],
          t("🏰 正義方：等刺客決定", "🏰 Good: wait for the Assassin")
        ],
        ...asked ? {
          advice: t("👉 你覺得誰是梅林？猜中就贏", "👉 Who is Merlin? Right, and evil wins"),
          choices: seatChoices(asked, ctx, (s) => s === view2.target),
          rows: [
            [
              confirmButton(
                asked,
                t("🗡️ 確定刺殺", "🗡️ Name Merlin") + (view2.target === null ? "" : `${t(" ", ": ")}${buttonSeat(view2.target, ctx)}`),
                "danger",
                view2.target !== null
              )
            ]
          ]
        } : {},
        chapter: t("🗡️ 刺殺梅林", "🗡️ The assassination")
      };
    default:
      return { title: endText(view2.reason, ctx.lang) };
  }
}
function seatRows(seats, ctx, chosen) {
  const width = seats.length > 9 ? 4 : 3;
  const rows = [];
  for (let i = 0; i < seats.length; i += width) {
    rows.push(
      seats.slice(i, i + width).map((s) => ({
        label: `${compact(s, ctx)}${chosen(s) ? " ✓" : ""}`,
        option: String(s)
      }))
    );
  }
  return rows;
}
function teamPrompt(view2, ctx) {
  const t = pick(ctx.lang);
  const size = sizeOf(view2);
  const draft = view2.draft ?? [];
  const example = Array.from({ length: size }, (_, i) => i + 1).join(" ");
  const b = new TextBuilder().line(
    t(
      `👑 你是第 ${view2.round} 輪隊長：請選 ${size} 人出任務`,
      `👑 You lead round ${view2.round}: pick ${size} players for the quest`
    )
  ).line().line(
    t(
      `（點座位選人，或直接輸入座號，例如：${example}）`,
      `(Tap the seats, or type their numbers, e.g. ${example}.)`
    )
  );
  if (view2.twoFails === view2.round) b.line(twoFailNote(ctx.lang));
  if (view2.attempt >= 5) b.line(fifthWarning(view2, ctx.lang));
  if (view2.withdrawn) {
    b.line(
      t(
        "↩️ 你撤回過一次了：這次送出的隊伍就直接投票，不能再撤回。",
        "↩️ You took a team back once: the next one goes to the vote for good."
      )
    );
  }
  b.line();
  b.line(
    draft.length > 0 ? t(
      `已選：${names(draft, ctx)}（${draft.length}/${size}）`,
      `Picked: ${names(draft, ctx)} (${draft.length}/${size})`
    ) : t(`已選：還沒有（0/${size}）`, `Picked: nobody yet (0/${size})`)
  );
  const seats = ctx.seats.map((s) => s.seat);
  return b.build({
    buttons: [
      ...seatRows(seats, ctx, (s) => draft.includes(s)),
      [
        // Green once the count is right (the friends' game: two leaders pressed it short); before that a plain
        // button whose press `decide` refuses with the count it needs — never a grey one, which Telegram Web
        // can't show (Q20).
        {
          label: t(
            `✅ 確認隊伍（${draft.length}/${size}）`,
            `✅ Confirm (${draft.length}/${size})`
          ),
          option: "ok",
          ...draft.length === size ? { style: "success" } : {}
        }
      ]
    ]
  });
}
function voteLabel(approve, lang) {
  return approve ? pick(lang)("✅ 贊成", "✅ Approve") : pick(lang)("❌ 反對", "❌ Reject");
}
function leaderAndTeam(b, leader, team, ctx) {
  const t = pick(ctx.lang);
  b.line(t(`👑 隊長：${seatLabel(leader, ctx)}`, `👑 Leader: ${seatLabel(leader, ctx)}`));
  b.line(t(`⚔️ 提名：${names(team, ctx)}`, `⚔️ Team: ${names(team, ctx)}`));
}
function withdrawButton(lang) {
  return { label: pick(lang)("↩️ 撤回重選（限一次）", "↩️ Take it back (once)"), option: "w" };
}
function votePrompt(p, view2, ctx) {
  const t = pick(ctx.lang);
  const b = new TextBuilder().line(
    t(
      `🗳️ 第 ${view2.round} 輪・第 ${view2.attempt} 次提案`,
      `🗳️ Round ${view2.round} · proposal ${view2.attempt}`
    )
  ).line();
  leaderAndTeam(b, view2.leader, view2.team, ctx);
  const filled = lapseOf(view2, "team", view2.round, view2.attempt);
  if (filled) b.line(lapseLine(filled, view2, ctx));
  const back = view2.withdrawals.find((w) => w.round === view2.round && w.attempt === view2.attempt);
  if (back) {
    b.line(
      t(
        `↩️ 隊長撤回了原本的隊伍（${numbers(back.team, "zh")}）後重選：剛才的票不算、也不公開。`,
        `↩️ The leader took the first team (${numbers(back.team, "en")}) back and picked again: the votes cast on it don't count and stay unseen.`
      )
    );
  }
  if (view2.attempt >= 5) b.line(fifthWarning(view2, ctx.lang));
  const canVote = p.options.some((o) => o.arg === "y");
  const canWithdraw = p.options.some((o) => o.arg === "w");
  const withdrawRow = canWithdraw ? [[withdrawButton(ctx.lang)]] : [];
  const withdrawNote = t(
    "（大家投完前，你可以撤回這支隊伍、重選一次）",
    "(Until everyone has voted, you can take this team back and pick again, once.)"
  );
  if (!canVote) {
    if (view2.myVote !== null) {
      b.line().line(
        t(
          `你投了：${voteLabel(view2.myVote, "zh")}（不能改）；等大家投完…`,
          `Your vote: ${voteLabel(view2.myVote, "en")} (final); waiting for the others…`
        )
      );
    }
    if (canWithdraw) b.line(withdrawNote);
    return withdrawRow.length > 0 ? b.build({ buttons: withdrawRow }) : b.build();
  }
  b.line().line(t("贊成這支隊伍出任務嗎？", "Send this team on the quest?")).line(
    // Online a typed word is table talk, never a vote (Q23): only in person is typing one.
    ctx.mode === "online" ? t(
      "（請按按鈕投票：打的字會轉給同桌）",
      "(Vote with the buttons: what you type goes to the table.)"
    ) : t("（也可以輸入「贊成」或「反對」）", "(You can also type approve or reject.)")
  );
  if (view2.myVote !== null) {
    b.line();
    b.line(
      t(
        `你投了：${voteLabel(view2.myVote, "zh")}（大家投完前都可以改）`,
        `Your vote: ${voteLabel(view2.myVote, "en")} (you can change it until everyone has voted)`
      )
    );
  }
  if (canWithdraw) b.line(withdrawNote);
  const mark = (approve) => view2.myVote === approve ? " ✓" : "";
  return b.build({
    buttons: [
      [
        { label: voteLabel(true, ctx.lang) + mark(true), option: "y", style: "success" },
        { label: voteLabel(false, ctx.lang) + mark(false), option: "n", style: "danger" }
      ],
      ...withdrawRow
    ]
  });
}
function questPrompt(p, view2, ctx) {
  const t = pick(ctx.lang);
  const b = new TextBuilder().line(t(`⚔️ 第 ${view2.round} 輪任務`, `⚔️ Quest ${view2.round}`)).line().line(t(`隊員：${names(view2.team, ctx)}`, `Team: ${names(view2.team, ctx)}`));
  if (view2.twoFails === view2.round) b.line(twoFailNote(ctx.lang));
  b.line();
  if (p.options.length === 0) {
    const n = `${view2.played.length}/${view2.team.length}`;
    b.line(
      t(`🃏 你已出牌，等其他隊員…（${n}）`, `🃏 Your card is in; waiting for the others… (${n})`)
    );
    return b.build();
  }
  b.line(
    t(
      "請出牌：正義方只能出成功，邪惡方可以出成功或失敗。",
      "Play your card: good can only play Success; evil may play either."
    )
  );
  b.line(
    t(
      "出牌後不能改；只會公布失敗的張數，不會公布誰出的。",
      "A card is final. Only the number of Fails is shown, never who played them."
    )
  );
  return b.build({
    buttons: [
      [
        { label: t("✅ 成功", "✅ Success"), option: "s", style: "success" },
        { label: t("❌ 失敗", "❌ Fail"), option: "f", style: "danger" }
      ]
    ]
  });
}
function assassinPrompt(p, view2, ctx) {
  const t = pick(ctx.lang);
  const targets = p.options.flatMap((o) => o.action.type === "target" ? [o.action.seat] : []);
  const b = new TextBuilder().line(
    t(
      "🗡️ 刺殺梅林：三個任務成功了，這是邪惡方最後的機會！",
      "🗡️ Name Merlin: three quests succeeded, and this is evil's last chance!"
    )
  ).line().line(
    t(
      "和邪惡夥伴討論後，選出你認為是梅林的玩家（也可以輸入座號）。",
      "Talk it over with your partners, then pick who you think is Merlin (or type the seat number)."
    )
  ).line().line(
    view2.target !== null ? t(`已選：${seatLabel(view2.target, ctx)}`, `Picked: ${seatLabel(view2.target, ctx)}`) : t("已選：還沒有", "Picked: nobody yet")
  );
  return b.build({
    buttons: [
      ...seatRows(targets, ctx, (s) => s === view2.target),
      ...view2.target !== null ? [
        [
          {
            label: t(
              `🗡️ 確定刺殺 ${seatLabel(view2.target, ctx)}`,
              `🗡️ Name ${seatLabel(view2.target, ctx)} as Merlin`
            ),
            option: "ok",
            style: "danger"
          }
        ]
      ] : []
    ]
  });
}
function ladyPrompt(p, view2, ctx) {
  const t = pick(ctx.lang);
  const targets = p.options.flatMap((o) => o.action.type === "ladyPick" ? [o.action.seat] : []);
  const chosen = view2.lady?.pick ?? null;
  const b = new TextBuilder().line(
    t(
      `🌊 湖中女神：第 ${view2.round} 輪任務後，由你查驗一位玩家`,
      `🌊 The Lady of the Lake: after quest ${view2.round}, you examine one player`
    )
  ).line().line(
    t(
      "你會祕密看到他是正義方還是邪惡方，然後湖中女神交給他。拿過湖中女神的人不能被查驗。（也可以輸入座號）",
      "You alone see whether they are good or evil; then they take the Lady. Nobody who has held her can be examined. (Or type the seat number.)"
    )
  ).line().line(
    chosen !== null ? t(`已選：${seatLabel(chosen, ctx)}`, `Picked: ${seatLabel(chosen, ctx)}`) : t("已選：還沒有", "Picked: nobody yet")
  );
  return b.build({
    buttons: [
      ...seatRows(targets, ctx, (s) => s === chosen),
      ...chosen !== null ? [
        [
          {
            label: t(
              `🌊 確定查驗 ${seatLabel(chosen, ctx)}`,
              `🌊 Examine ${seatLabel(chosen, ctx)}`
            ),
            option: "ok",
            style: "primary"
          }
        ]
      ] : []
    ]
  });
}
function prompt(p, view2, ctx) {
  switch (p.key) {
    case "team":
      return teamPrompt(view2, ctx);
    case "vote":
      return votePrompt(p, view2, ctx);
    case "quest":
      return questPrompt(p, view2, ctx);
    case "lady":
      return ladyPrompt(p, view2, ctx);
    default:
      return assassinPrompt(p, view2, ctx);
  }
}
function proposalResult(p, view2, ctx) {
  const t = pick(ctx.lang);
  const head = t(
    `第 ${p.round} 輪・第 ${p.attempt} 次提案`,
    `Round ${p.round} · proposal ${p.attempt}`
  );
  const b = new TextBuilder();
  const yes = (p.votes ?? []).flatMap((v, i) => v === true ? [i + 1] : []);
  const no = (p.votes ?? []).flatMap((v, i) => v === false ? [i + 1] : []);
  const none = (p.votes ?? []).flatMap((v, i) => v === null ? [i + 1] : []);
  if (p.auto) {
    b.line(t("📊 上次提案結果", "📊 The last proposal"));
    b.line(t(`🔨 ${head}：自動通過`, `🔨 ${head}: approved without a vote`));
  } else {
    b.line(t("📊 上次投票結果", "📊 The last vote"));
    b.line(
      p.approved ? t(
        `${head}：通過（${yes.length} 贊成／${no.length} 反對）`,
        `${head}: approved (${yes.length}–${no.length})`
      ) : t(
        `${head}：否決（${yes.length} 贊成／${no.length} 反對）`,
        `${head}: rejected (${yes.length}–${no.length})`
      )
    );
  }
  b.line();
  leaderAndTeam(b, p.leader, p.team, ctx);
  if (!p.auto) {
    const list = (seats) => seats.length > 0 ? seats.map((s) => compact(s, ctx)).join("　") : t("（無）", "(none)");
    b.line().line(`✅ ${list(yes)}`).line(`❌ ${list(no)}`);
    if (none.length > 0) b.line(t(`⏳ 沒投：${list(none)}`, `⏳ No vote: ${list(none)}`));
  }
  const lapses = ["team", "vote"].flatMap((stage) => {
    const l = lapseOf(view2, stage, p.round, p.attempt);
    return l ? [lapseLine(l, view2, ctx)] : [];
  });
  if (lapses.length > 0) {
    b.line();
    for (const line of lapses) b.line(line);
  }
  b.line();
  if (p.approved) {
    const q = view2.quests.find((x) => x.round === p.round);
    const outcome2 = q ? `${questMark(q)} ${questOutcome(q, ctx.lang, view2.players)}` : void 0;
    b.line(
      outcome2 ? t(
        `→ ${numbers(p.team, "zh")}出任務：${outcome2}`,
        `→ ${numbers(p.team, "en")} went on the quest: ${outcome2}`
      ) : t(`→ ${numbers(p.team, "zh")}出任務`, `→ ${numbers(p.team, "en")} go on the quest`)
    );
  } else if (view2.stage === "over") {
    b.line(t("→ 第 5 次否決", "→ The fifth rejection"));
  } else if (view2.round === p.round && view2.attempt === p.attempt + 1) {
    b.line(
      t(
        `→ 本輪否決 ${p.attempt}/5；下一任隊長：${seatLabel(view2.leader, ctx)}`,
        `→ Rejected ${p.attempt}/5 this round; the next leader is ${seatLabel(view2.leader, ctx)}`
      )
    );
  } else {
    b.line(t(`→ 本輪否決 ${p.attempt}/5`, `→ Rejected ${p.attempt}/5 this round`));
  }
  return b.build({ silent: true });
}
var failsEn = (n) => `${n} Fail${n === 1 ? "" : "s"}`;
function questOutcome(q, lang, players) {
  const t = pick(lang);
  const two = players >= 7 && q.round === 4;
  if (q.success) {
    return two && q.fails === 1 ? t("成功（1 張失敗；這一輪要 2 張失敗才算失敗）", "success (1 Fail; this quest needed two)") : t(`成功（${q.fails} 張失敗）`, `success (${failsEn(q.fails)})`);
  }
  return t(`失敗（${q.fails} 張失敗）`, `failed (${failsEn(q.fails)})`);
}
var questMark = (q) => q.success ? "✅" : "❌";
function questLine(q, lang, players) {
  const t = pick(lang);
  return `${questMark(q)} ${t(`第 ${q.round} 輪任務：`, `Quest ${q.round}: `)}${questOutcome(q, lang, players)}`;
}
var INDENT = "　";
function questLog(view2, ctx) {
  const t = pick(ctx.lang);
  const lines = [];
  for (const q of view2.quests) {
    lines.push(questLine(q, ctx.lang, view2.players));
    const leader = view2.proposals.find((p) => p.round === q.round && p.approved)?.leader;
    if (leader !== void 0) {
      lines.push(
        INDENT + t(`👑 隊長：${seatLabel(leader, ctx)}`, `👑 Leader: ${seatLabel(leader, ctx)}`)
      );
    }
    lines.push(INDENT + t(`⚔️ 隊員：${names(q.team, ctx)}`, `⚔️ Team: ${names(q.team, ctx)}`));
    const missed = lapseOf(view2, "quest", q.round);
    if (missed) lines.push(INDENT + lapseLine(missed, view2, ctx));
    const ladyLapse = lapseOf(view2, "lady", q.round);
    if (ladyLapse) lines.push(INDENT + lapseLine(ladyLapse, view2, ctx));
    const use = view2.lady?.uses.find((u) => u.round === q.round);
    if (use && use.target !== null) {
      lines.push(INDENT + ladyUseLine({ holder: use.holder, target: use.target }, ctx));
    }
  }
  return lines;
}
function sections(view2, ctx) {
  const vote = view2.proposals.filter((p) => p.approved !== null).at(-1);
  return [{ key: "vote", message: vote ? proposalResult(vote, view2, ctx) : null }];
}
function assassinationCall(after, ctx) {
  const t = pick(ctx.lang);
  const lines = [
    t(
      "🗡️ 三個任務都成功了！最後一步：刺客要找出梅林。",
      "🗡️ Three quests succeeded! One last step: the Assassin tries to find Merlin."
    ),
    t(
      "邪惡方：按「👁 看身分」看全隊名單，和刺客討論；正義方：等刺客決定。",
      'Evil: press "👁 Show my role" for the whole evil team and help the Assassin; good: wait for the decision.'
    )
  ];
  if (ctx.mode === "online") {
    lines.push(
      t(
        "（線上：這段時間邪惡方打的字，只有邪惡方看得到。）",
        "(Online: until then, what evil players type reaches the evil team only.)"
      )
    );
  }
  return { text: lines.join("\n"), onCard: true };
}
function announce(before, after, ctx) {
  const t = pick(ctx.lang);
  const out = [];
  if (before.round === 0 && after.round >= 1) {
    const host = ctx.seats.find((s) => s.host)?.seat;
    if (after.knowledge === "script" && host !== void 0 && host === ctx.me) {
      out.push({ text: scriptText(after.inPlay, ctx.lang), silent: true });
    }
  }
  const seen = after.lady?.findings ?? [];
  if (after.stage !== "over" && seen.length > (before.lady?.findings.length ?? 0)) {
    const target = seatLabel(seen.at(-1).target, ctx);
    out.push({
      text: t(
        `🌊 你用湖中女神查驗了 ${target}：結果按「👁 看身分」看（只會跳出小視窗）。
要不要說、怎麼說都由你。`,
        `🌊 You examined ${target} with the Lady: press "👁 Show my role" for what she showed (a popup only).
Tell it or not, as you like.`
      ),
      protect: true,
      silent: true,
      onCard: true
    });
  }
  if (before.stage !== "assassin" && after.stage === "assassin") {
    out.push(assassinationCall(after, ctx));
  }
  if (before.stage !== "over" && after.stage === "over") {
    const a = after.assassination;
    const lines = [];
    const late = lapseOf(after, "assassin", after.round);
    if (late) lines.push(lapseLine(late, after, ctx));
    if (a) {
      lines.push(
        a.hit ? t(
          `🗡️ 刺客 ${seatLabel(a.assassin, ctx)} 刺殺了 ${seatLabel(a.target, ctx)}：是梅林！`,
          `🗡️ The Assassin, ${seatLabel(a.assassin, ctx)}, named ${seatLabel(a.target, ctx)}: Merlin!`
        ) : t(
          `🗡️ 刺客 ${seatLabel(a.assassin, ctx)} 刺殺了 ${seatLabel(a.target, ctx)}：不是梅林。`,
          `🗡️ The Assassin, ${seatLabel(a.assassin, ctx)}, named ${seatLabel(a.target, ctx)}: not Merlin.`
        )
      );
    }
    lines.push(endText(after.reason, ctx.lang));
    out.push({ text: lines.join("\n"), onCard: true });
  }
  return out;
}
function roleCard(view2, ctx) {
  const t = pick(ctx.lang);
  const b = new TextBuilder().line(t("🎭 你的身分：按下面的「👁 看身分」", '🎭 Your role: press "👁 Show my role" below')).line(
    t(
      "（會跳出一個小視窗，按確定就關掉，畫面上不會留下）",
      "(A small window pops up and closes on OK: nothing stays on the screen.)"
    )
  ).line();
  b.line(t("本局角色：", "Roles in this game: ") + rolesLine(view2.inPlay, ctx.lang));
  if (view2.knowledge === "script") {
    b.line(t("閉眼確認身分由房主唸稿帶領。", "The host reads the eyes-closed script."));
  }
  b.line(
    t(
      "只有你能看；/role 可以再傳一次這張卡。",
      "Only you can see it; /role sends this card again."
    )
  );
  return b.build({ protect: true, silent: true });
}
function peek(view2, ctx) {
  const t = pick(ctx.lang);
  if (view2.myRole === null || view2.myTeam === null)
    return t("你不在這局遊戲裡", "You're not in this game");
  const parts = [
    t(
      `你是${roleName(view2.myRole, "zh")}（${teamName(view2.myTeam, "zh")}）`,
      `You are ${roleName(view2.myRole, "en")} (${teamName(view2.myTeam, "en")})`
    )
  ];
  if (view2.evilTeam) {
    parts.push(
      t(
        `邪惡方全員：${numbers(view2.evilTeam, "zh")}`,
        `the evil team: ${numbers(view2.evilTeam, "en")}`
      )
    );
  } else if (view2.knowledge === "bot") {
    const has = (r) => view2.inPlay.includes(r);
    if (view2.myRole === "merlin" && view2.seenEvil) {
      parts.push(
        t(`邪惡方：${numbers(view2.seenEvil, "zh")}`, `evil: ${numbers(view2.seenEvil, "en")}`) + (has("mordred") ? t("（莫德雷德不在名單上）", " (Mordred is not on the list)") : "")
      );
    } else if (view2.myRole === "percival" && view2.merlinCandidates?.length) {
      const c = view2.merlinCandidates;
      parts.push(t(`梅林：${c.join(" 或 ")} 號`, `Merlin: ${c.map((s) => `#${s}`).join(" or ")}`));
    } else if (view2.myRole === "oberon") {
      parts.push(
        t("你不認識其他邪惡方", "you know no other evil player") + (has("merlin") ? t("；梅林看得到你", "; Merlin sees you") : "")
      );
    } else if (view2.myTeam === "evil" && view2.seenEvil?.length) {
      parts.push(
        t(`夥伴：${numbers(view2.seenEvil, "zh")}`, `partners: ${numbers(view2.seenEvil, "en")}`) + (has("oberon") ? t("（奧伯倫不在名單上）", " (Oberon is not on the list)") : "")
      );
    } else if (view2.myRole === "servant") {
      parts.push(t("沒有額外資訊", "no extra knowledge"));
    }
    if (view2.myRole === "assassin") {
      parts.push(t("三個任務成功後由你刺殺梅林", "after three successes you name Merlin"));
    } else if (view2.stage === "assassin" && view2.assassin === view2.me) {
      parts.push(t("刺客離開了：由你代替刺殺梅林", "the Assassin left: you name Merlin"));
    }
    if (view2.myRole === "morgana" && has("percival")) {
      parts.push(t("派西維爾把你當成梅林候選", "Percival sees you as a Merlin candidate"));
    }
    if (view2.myRole === "mordred" && has("merlin")) {
      parts.push(t("梅林看不到你", "Merlin can't see you"));
    }
  }
  for (const f of view2.lady?.findings ?? []) {
    parts.push(
      t(
        `湖中女神：${f.target} 號${f.team === "evil" ? "邪惡" : "正義"}`,
        `Lady: #${f.target} ${f.team}`
      )
    );
  }
  return parts.join(ctx.lang === "en" ? " | " : "｜");
}
function trackLines(p, mark, lang) {
  const t = pick(lang);
  const gap = t("　", "  ");
  const seats = (list) => list.map((s) => `${s}${mark(s)}`);
  const head = ` ${p.round}-${p.attempt} 👑${p.leader}${mark(p.leader)} → ${seats(p.team).join(",")}`;
  if (p.auto) return [head + gap + t("🔨 自動通過", "🔨 auto-approved")];
  if (!p.votes) return [head + gap + t("🗳️ 投票中", "🗳️ voting")];
  const yes = p.votes.flatMap((v, i) => v === true ? [i + 1] : []);
  const no = p.votes.flatMap((v, i) => v === false ? [i + 1] : []);
  const none = p.votes.flatMap((v, i) => v === null ? [i + 1] : []);
  let votes = `    ✅ ${seats(yes).join(" ") || "-"}${gap}❌ ${seats(no).join(" ") || "-"}`;
  if (none.length) votes += `${gap}⏳ ${seats(none).join(" ")}`;
  return [head + gap + (p.approved ? t("通過", "approved") : t("否決", "rejected")), votes];
}
function roundHeading(round, view2, lang) {
  const t = pick(lang);
  const gap = t("　", "  ");
  const head = t(
    `第 ${round} 輪（${sizeOf(view2, round)} 人）`,
    `Round ${round} (${sizeOf(view2, round)} players)`
  );
  const q = view2.quests.find((x) => x.round === round);
  if (q) {
    const late = lapseOf(view2, "quest", round) ? " ⏰" : "";
    return head + gap + (q.success ? t(`⚔️ 成功（${q.fails} 失敗）`, `⚔️ success (${failsEn(q.fails)})`) : t(`⚔️ 失敗（${q.fails} 失敗）`, `⚔️ failed (${failsEn(q.fails)})`)) + late;
  }
  const sent = view2.proposals.some((p) => p.round === round && p.approved);
  return sent ? head + gap + t("⚔️ 任務中", "⚔️ on the quest") : head;
}
function history(view2, ctx) {
  const t = pick(ctx.lang);
  const evil = (s) => view2.roles && TEAM_OF[view2.roles[s - 1]] === "evil" ? "😈" : "";
  const lines = [t(`📜 投票紀錄｜阿瓦隆 ${ctx.code}`, `📜 Vote track | Avalon ${ctx.code}`), ""];
  if (view2.roles) {
    const side = (team) => view2.roles.flatMap(
      (r, i) => TEAM_OF[r] === team ? [`${i + 1} ${shortRoleName(r, ctx.lang)}`] : []
    ).join(sep(ctx.lang));
    lines.push(
      `${teamName("good", ctx.lang)}${t("：", ": ")}${side("good")}`,
      `😈 ${teamName("evil", ctx.lang)}${t("：", ": ")}${side("evil")}`,
      ""
    );
  }
  if (view2.proposals.length === 0) {
    lines.push(t("（還沒有任何提案）", "(No proposals yet.)"));
    return [{ text: lines.join("\n"), silent: true }];
  }
  const gap = t("　", "  ");
  const withdrawalLine = (w) => ` ${w.round}-${w.attempt} 👑${w.leader}${evil(w.leader)} → ${w.team.map((s) => `${s}${evil(s)}`).join(",")}${gap}${t("↩️ 撤回", "↩️ taken back")}`;
  for (let round = 1; round <= 5; round++) {
    const ps = view2.proposals.filter((p) => p.round === round);
    const ws = view2.withdrawals.filter((w) => w.round === round);
    if (ps.length === 0 && ws.length === 0) continue;
    lines.push(roundHeading(round, view2, ctx.lang));
    const entries = [
      ...ws.map((w) => ({ attempt: w.attempt, back: 0, lines: [withdrawalLine(w)] })),
      ...ps.map((p) => {
        const [head, ...rest] = trackLines(p, evil, ctx.lang);
        const filled = lapseOf(view2, "team", p.round, p.attempt) !== void 0;
        return { attempt: p.attempt, back: 1, lines: [filled ? `${head} ⏰` : head, ...rest] };
      })
    ].sort((a, b) => a.attempt - b.attempt || a.back - b.back);
    for (const entry of entries) lines.push(...entry.lines);
    const use = view2.lady?.uses.find((u) => u.round === round);
    if (use) {
      lines.push(
        ` 🌊 ${use.holder}${evil(use.holder)} ` + (use.target === null ? t("沒有查驗", "not used") : `→ ${use.target}${evil(use.target)}`)
      );
    }
    lines.push("");
  }
  const rejected = [1, 2, 3, 4, 5].map((round) => ({
    round,
    n: view2.proposals.filter((p) => p.round === round && p.approved === false).length
  })).filter((x) => x.n > 0);
  if (rejected.length > 0) {
    lines.push(
      t("否決：", "Rejections: ") + rejected.map((x) => t(`第 ${x.round} 輪 ${x.n} 次`, `round ${x.round} ×${x.n}`)).join(sep(ctx.lang))
    );
  }
  return [{ text: lines.join("\n").trimEnd(), silent: true }];
}
function highlights(view2, ctx) {
  const t = pick(ctx.lang);
  const roles = view2.roles ?? [];
  const evil = (s) => roles[s - 1] !== void 0 && TEAM_OF[roles[s - 1]] === "evil";
  const seats = Array.from({ length: view2.players }, (_, i) => i + 1);
  const best2 = (score, min) => {
    let top;
    for (const s of seats)
      if (score(s) >= min && (top === void 0 || score(s) > score(top))) top = s;
    return top;
  };
  const led = (s) => view2.proposals.filter((p) => p.leader === s && !p.auto);
  const lines = [];
  const builder = best2((s) => led(s).filter((p) => p.approved).length, 2);
  if (builder !== void 0) {
    const mine = led(builder);
    const passed = mine.filter((p) => p.approved).length;
    lines.push(
      t(
        `👑 最會組隊：${seatLabel(builder, ctx)}（提案 ${mine.length} 次，通過 ${passed} 次）`,
        `👑 Best at building a team: ${seatLabel(builder, ctx)} (${passed} of ${mine.length} teams approved)`
      )
    );
  }
  const reads = (s) => view2.proposals.flatMap(
    (p) => p.votes && p.votes[s - 1] != null ? [p.votes[s - 1] === !p.team.some(evil)] : []
  );
  const reader = best2((s) => evil(s) ? -1 : reads(s).filter(Boolean).length, 3);
  if (reader !== void 0) {
    const mine = reads(reader);
    lines.push(
      t(
        `🎯 最會看人：${seatLabel(reader, ctx)}（${mine.length} 票裡 ${mine.filter(Boolean).length} 票看對）`,
        `🎯 Sharpest eye: ${seatLabel(reader, ctx)} (${mine.filter(Boolean).length} of ${mine.length} votes right)`
      )
    );
  }
  const rejected = best2((s) => led(s).filter((p) => p.approved === false).length, 2);
  if (rejected !== void 0) {
    const n = led(rejected).filter((p) => p.approved === false).length;
    lines.push(
      t(
        `🙅 最常被否決：${seatLabel(rejected, ctx)}（${n} 次）`,
        `🙅 Rejected most: ${seatLabel(rejected, ctx)} (${n} times)`
      )
    );
  }
  return lines;
}
var rate = (part, whole) => `${Math.round(part / whole * 100)}%`;
function record(r, lang, detail) {
  const t = pick(lang);
  const n = (k, from = r.totals) => from[k] ?? 0;
  const teamLine = ["good", "evil"].flatMap((team) => {
    const x = r.teams.find((y) => y.team === team);
    return x ? [
      t(
        `${teamName(team, "zh")} ${x.games} 局 ${rate(x.wins, x.games)}`,
        `${teamName(team, "en")} ${x.games} · ${rate(x.wins, x.games)}`
      )
    ] : [];
  }).join(t("｜", " | "));
  const merlin = r.byRole.merlin ?? {};
  const assassin = r.byRole.assassin ?? {};
  const survival = n("merlinHunted", merlin) > 0 ? t(
    `存活 ${n("merlinSurvived", merlin)}/${n("merlinHunted", merlin)}`,
    `survived ${n("merlinSurvived", merlin)}/${n("merlinHunted", merlin)}`
  ) : "";
  const hits = n("assassinations", assassin) > 0 ? t(
    `命中 ${n("assassinHits", assassin)}/${n("assassinations", assassin)}`,
    `hit ${n("assassinHits", assassin)}/${n("assassinations", assassin)}`
  ) : "";
  const lines = teamLine ? [teamLine] : [];
  if (!detail) {
    const special = [
      ...survival ? [`${roleName("merlin", lang)} ${survival}`] : [],
      ...hits ? [`${roleName("assassin", lang)} ${hits}`] : []
    ];
    if (special.length > 0) lines.push(special.join(t("｜", " | ")));
    return lines;
  }
  const roles = [...r.roles].sort(
    (a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role)
  );
  if (roles.length > 0) {
    lines.push("", t("角色：", "Roles:"));
    for (const x of roles) {
      const role = x.role;
      const extra = role === "merlin" ? survival : role === "assassin" ? hits : "";
      lines.push(
        `  ${ROLES.includes(role) ? shortRoleName(role, lang) : x.role} ` + t(
          `${x.games} 局　勝 ${x.wins}（${rate(x.wins, x.games)}）`,
          `${x.games} · won ${x.wins} (${rate(x.wins, x.games)})`
        ) + (extra ? t(`　${extra}`, ` · ${extra}`) : "")
      );
    }
  }
  const play = [];
  if (n("proposals") > 0) {
    play.push(
      t(
        `👑 當隊長 ${n("proposals")} 次：通過 ${rate(n("proposalsApproved"), n("proposals"))}，帶自己 ${rate(n("proposalsWithSelf"), n("proposals"))}`,
        `👑 Led ${n("proposals")} teams: ${rate(n("proposalsApproved"), n("proposals"))} approved, ${rate(n("proposalsWithSelf"), n("proposals"))} with yourself`
      )
    );
  }
  if (n("votes") > 0) {
    const good = r.byTeam.good ?? {};
    const accurate = n("votes", good) > 0 ? t(
      `；當正義方時看對 ${rate(n("accurateVotes", good), n("votes", good))}`,
      `; read right as good ${rate(n("accurateVotes", good), n("votes", good))}`
    ) : "";
    play.push(
      t(
        `🗳️ 投票 ${n("votes")} 次：贊成 ${rate(n("approvals"), n("votes"))}${accurate}`,
        `🗳️ Voted ${n("votes")} times: ${rate(n("approvals"), n("votes"))} approvals${accurate}`
      )
    );
  }
  if (n("quests") > 0) {
    play.push(
      t(
        `⚔️ 出任務 ${n("quests")} 次：失敗 ${n("questsFailed")} 次`,
        `⚔️ On ${n("quests")} quests: ${n("questsFailed")} failed`
      )
    );
  }
  if (n("ladyChecks") > 0) {
    play.push(
      t(
        `🌊 湖中女神：查驗 ${n("ladyChecks")} 次，查到邪惡方 ${n("ladyFoundEvil")} 次`,
        `🌊 Lady of the Lake: ${n("ladyChecks")} examined, ${n("ladyFoundEvil")} evil found`
      )
    );
  }
  if (play.length > 0) lines.push("", ...play);
  return lines;
}
function result(view2, ctx) {
  const t = pick(ctx.lang);
  const roles = view2.roles ?? [];
  const side = (team) => ROLES.filter((role) => TEAM_OF[role] === team && roles.includes(role)).map((role) => {
    const seats = roles.flatMap((r, i) => r === role ? [cardSeat(i + 1, ctx)] : []);
    return `${shortRoleName(role, ctx.lang)} ${seats.join(sep(ctx.lang))}`;
  }).join(t("・", " · "));
  const a = view2.assassination;
  const how = a ? a.hit ? t(
    `🗡️ 刺殺 ${cardSeat(a.target, ctx)}，就是梅林`,
    `🗡️ Named ${cardSeat(a.target, ctx)}: Merlin`
  ) : t(`🗡️ 刺殺 ${cardSeat(a.target, ctx)}，沒中`, `🗡️ Named ${cardSeat(a.target, ctx)}: a miss`) : view2.reason === "assassin_timeout" ? t("🗡️ 刺客沒有出手", "🗡️ The Assassin named nobody") : view2.reason === "five_rejections" ? t("同一輪 5 次提案都被否決", "Five teams rejected in one round") : void 0;
  const quests = view2.quests.map((q) => q.success ? "✅" : "❌").join(" ");
  const played = quests === "" ? "" : t(`｜任務 ${quests}`, ` | Quests ${quests}`);
  return {
    title: (view2.winner === "good" ? t("🏆 正義贏了！", "🏆 Good wins!") : t("😈 邪惡贏了！", "😈 Evil wins!")) + played,
    table: [`😈 ${side("evil")}`, ...how === void 0 ? [] : [how], side("good")]
  };
}
function summary(view2, ctx) {
  const t = pick(ctx.lang);
  const roles = view2.roles ?? [];
  const side = (team) => roles.flatMap(
    (r, i) => TEAM_OF[r] === team ? [
      `${seatLabel(i + 1, ctx)}${t(`（${shortRoleName(r, "zh")}）`, ` (${shortRoleName(r, "en")})`)}`
    ] : []
  ).join(sep(ctx.lang));
  const lines = [
    t(`📜 復盤｜阿瓦隆 ${ctx.code}`, `📜 Review | Avalon ${ctx.code}`),
    endText(view2.reason, ctx.lang),
    "",
    `${teamName("good", ctx.lang)}${t("：", ": ")}${side("good")}`,
    `${teamName("evil", ctx.lang)}${t("：", ": ")}${side("evil")}`,
    "",
    t("任務：", "Quests: ") + track(view2)
  ];
  const found = view2.lady?.findings ?? [];
  if (found.length > 0) {
    lines.push(
      t("🌊 湖中女神：", "🌊 Lady of the Lake: ") + found.map(
        (f) => t(
          `${f.holder} 號 → ${f.target} 號（${teamName(f.team, "zh")}）`,
          `#${f.holder} → #${f.target} (${teamName(f.team, "en")})`
        )
      ).join(sep(ctx.lang))
    );
  }
  const a = view2.assassination;
  if (view2.reason === "assassin_timeout") {
    const assassin = view2.assassin ?? roles.indexOf("assassin") + 1;
    lines.push(
      t(
        `🗡️ 刺客 ${seatLabel(assassin, ctx)} 沒有出手`,
        `🗡️ The Assassin, ${seatLabel(assassin, ctx)}, named nobody`
      )
    );
  }
  if (a) {
    const role = roles[a.target - 1];
    lines.push(
      t(
        `🗡️ 刺客 ${seatLabel(a.assassin, ctx)} 刺殺了 ${seatLabel(a.target, ctx)}（${role ? shortRoleName(role, "zh") : "?"}）`,
        `🗡️ The Assassin, ${seatLabel(a.assassin, ctx)}, named ${seatLabel(a.target, ctx)} (${role ? shortRoleName(role, "en") : "?"})`
      )
    );
  }
  const best2 = highlights(view2, ctx);
  if (best2.length > 0) lines.push("", t("✨ 本局亮點", "✨ Highlights"), ...best2);
  lines.push("", t("誰出了失敗，永遠不會公開。", "Who played the Fail cards is never revealed."));
  return [{ text: lines.join("\n"), silent: true }];
}
function skipText(view2, ctx) {
  const t = pick(ctx.lang);
  const seats = Array.from({ length: view2.players }, (_, i) => i + 1);
  switch (view2.stage) {
    case "team":
      return t(
        `⏭️ 略過：隊長 ${seatLabel(view2.leader, ctx)} 還沒送出隊伍。系統會用他選的人，再從隊長起順時針補齊，然後大家投票。`,
        `⏭️ Skip: the leader, ${seatLabel(view2.leader, ctx)}, hasn't sent a team. The system fills it — their picks, then the seats from the leader on clockwise — and the vote begins.`
      );
    case "vote": {
      const missing = seats.filter((s) => !view2.voted.includes(s));
      return t(
        `⏭️ 略過：還沒投票的 ${numbers(missing, "zh")}會算作不贊成，然後公布結果。`,
        `⏭️ Skip: ${numbers(missing, "en")}, who haven't voted, count as not approving; then the votes are revealed.`
      );
    }
    case "quest": {
      const missing = view2.team.filter((s) => !view2.played.includes(s));
      return t(
        `⏭️ 略過：還沒出牌的 ${numbers(missing, "zh")}會以成功計，然後公布任務結果。`,
        `⏭️ Skip: ${numbers(missing, "en")}, who haven't played, count as Success; then the quest resolves.`
      );
    }
    case "lady":
      return t(
        `⏭️ 略過：湖中女神${view2.lady ? ` ${seatLabel(view2.lady.holder, ctx)}` : ""} 還沒查驗。選好了人就以那位為準；還沒選，這一輪就不查驗。`,
        `⏭️ Skip: the Lady${view2.lady ? `'s holder, ${seatLabel(view2.lady.holder, ctx)},` : ""} hasn't examined anyone. A pick stands; with none, she isn't used this round.`
      );
    case "assassin":
      return t(
        "⏭️ 略過：刺客還沒出手。選好了人就以那位為準；還沒選，就算刺殺失敗，正義方獲勝。",
        "⏭️ Skip: the Assassin hasn't named anyone. A pick stands; with none, the assassination misses and good wins."
      );
    default:
      return t("⏭️ 現在沒有要等的人。", "⏭️ Nobody is being waited for.");
  }
}
var avalonUi = {
  // The 🖼 role picture: one per role, in assets/roles (placeholders until real art replaces them).
  roleImage: (view2) => view2.myRole ? `roles/${view2.myRole}` : void 0,
  name: (lang) => pick(lang)("阿瓦隆", "Avalon"),
  icon: ICON,
  board,
  card,
  prompt,
  sections,
  announce,
  roleCard,
  peek,
  result,
  summary,
  history,
  lobby: lobbyLines,
  rules: rulesText,
  // The dev tools' 🎭 buttons (16): a role id from another build reads as itself.
  roleName: (role, lang) => ROLES.includes(role) ? roleName(role, lang) : role,
  settingLabel,
  settingValue,
  issue: issueText,
  rejection: rejectionText,
  skipText,
  channel: (channel, lang) => channel === "evil" ? pick(lang)("😈 邪惡方", "😈 Evil") : "💬",
  record,
  ack: (action, lang) => {
    const t = pick(lang);
    switch (action.type) {
      case "draft":
        return t(
          `✅ 已選 ${numbers(action.team, "zh")}：按「✅ 確認隊伍」送出`,
          `✅ Picked ${numbers(action.team, "en")}: tap ✅ Confirm to send the team`
        );
      case "propose":
        return t("✅ 隊伍已送出", "✅ Team sent");
      case "vote":
        return t("✅ 已投票", "✅ Voted");
      case "withdraw":
        return t("↩️ 已撤回：重新選人", "↩️ Taken back: pick again");
      case "card":
        return t("🃏 已出牌", "🃏 Card played");
      case "ladyExamine":
        return t("🌊 已查驗", "🌊 Examined");
      case "assassinate":
        return t("🗡️ 已出手", "🗡️ Done");
      default:
        return "";
    }
  }
};

// apps/ai/src/games/avalon/belief.ts
var bit = (seat) => 1 << seat - 1;
var maskOf = (seats) => seats.reduce((m, s) => m | bit(s), 0);
function count(mask) {
  let n = 0;
  for (let m = mask; m !== 0; m &= m - 1) n += 1;
  return n;
}
function choose(players, size) {
  const out = [];
  const walk = (from, left, mask) => {
    if (left === 0) {
      out.push(mask);
      return;
    }
    for (let seat = from; seat <= players - left + 1; seat++)
      walk(seat + 1, left - 1, mask | bit(seat));
  };
  walk(1, size, 0);
  return out;
}
var seatsIn = (mask) => {
  const out = [];
  for (let seat = 1; mask >> seat - 1 !== 0; seat++) if (mask & bit(seat)) out.push(seat);
  return out;
};
var HABITS = {
  /** An evil player alone on a quest plays Fail, by round: the first one is often let through. */
  fail: [0.6, 0.75, 0.85, 0.85, 0.95],
  /** Two or more evil players on a quest: the chance that a second Fail comes too. */
  secondFail: 0.35,
  /** Approving a team, for an evil player: one with evil on it, and a clean one. */
  evilApproves: { dirty: 0.7, clean: 0.42 },
  /** The same for a good player who isn't on it (they find out as they go), and for one who is. */
  goodApproves: { dirty: 0.48, clean: 0.58, on: 0.78 },
  /** A round's fifth team: a good player approves it, or evil wins. */
  fifth: { good: 0.92, evilDirty: 0.92, evilClean: 0.4 },
  /** A leader off their own team, who put evil on it: evil that sends a partner, more often than good that errs. */
  leaderOff: 1.5,
  /** What the talk says counts this much: a word is cheap. */
  suspect: 1.6,
  trust: 0.7
};
function questWeight(evil, fails, round, needed) {
  if (fails > evil) return 0;
  if (evil === 0) return 1;
  const p = HABITS.fail[round - 1] ?? 0.85;
  if (evil === 1) {
    const alone = needed > 1 ? 0.3 : p;
    return fails === 1 ? alone : 1 - alone;
  }
  if (needed > 1) return fails >= 2 ? 0.6 : fails === 1 ? 0.25 : 0.15;
  const none = (1 - p) * 0.6;
  if (fails === 0) return none;
  return (1 - none) * (fails === 1 ? 1 - HABITS.secondFail : HABITS.secondFail);
}
function recordWeight(view2, evil, me) {
  let w = 1;
  for (const q of view2.quests) {
    const on = count(maskOf(q.team) & evil);
    w *= questWeight(on, q.fails, q.round, failsNeeded(view2.players, q.round));
    if (w === 0) return 0;
  }
  for (const p of view2.proposals) {
    const team = maskOf(p.team);
    const dirty = (team & evil) !== 0;
    if (p.leader !== me && !(team & bit(p.leader)) && evil & bit(p.leader) && dirty) {
      w *= HABITS.leaderOff;
    }
    if (!p.votes) continue;
    for (let seat = 1; seat <= view2.players; seat++) {
      const vote = p.votes[seat - 1];
      if (vote === null || vote === void 0 || seat === me) continue;
      const isBad = (evil & bit(seat)) !== 0;
      const yes = p.attempt >= 5 ? isBad ? dirty ? HABITS.fifth.evilDirty : HABITS.fifth.evilClean : HABITS.fifth.good : isBad ? dirty ? HABITS.evilApproves.dirty : HABITS.evilApproves.clean : team & bit(seat) ? HABITS.goodApproves.on : dirty ? HABITS.goodApproves.dirty : HABITS.goodApproves.clean;
      w *= vote ? yes : 1 - yes;
    }
  }
  return w;
}
function allowed(view2, me, evil) {
  const role = view2.myRole;
  if (role === null) return true;
  if ((evil & bit(me)) !== 0 !== isEvil(role)) return false;
  const seen = view2.evilTeam ?? view2.seenEvil;
  if (seen && (evil & maskOf(seen)) !== maskOf(seen)) return false;
  if (view2.evilTeam && evil !== maskOf(view2.evilTeam)) return false;
  if (view2.merlinCandidates) {
    const evilOnes = count(evil & maskOf(view2.merlinCandidates));
    if (evilOnes !== (view2.merlinCandidates.length > 1 ? 1 : 0)) return false;
  }
  for (const f of view2.lady?.findings ?? []) {
    if (f.holder === me && (evil & bit(f.target)) !== 0 !== (f.team === "evil")) return false;
  }
  return true;
}
function beliefOf(view2, me, opts = {}) {
  const { as, read = {} } = opts;
  const suspect = read.suspect === void 0 ? 0 : bit(read.suspect);
  const trust = read.trust === void 0 ? 0 : bit(read.trust);
  const possible = choose(view2.players, evilCount(view2.players)).filter(
    (evil) => as === "servant" ? (evil & bit(me)) === 0 : allowed(view2, me, evil)
  );
  const talk2 = (evil) => (evil & suspect ? HABITS.suspect : 1) * (evil & trust ? HABITS.trust : 1);
  let worlds = possible.map((evil) => ({ evil, p: recordWeight(view2, evil, me) * talk2(evil) }));
  let sum = worlds.reduce((a, w) => a + w.p, 0);
  if (sum <= 0) {
    worlds = possible.map((evil) => ({ evil, p: 1 }));
    sum = worlds.length;
  }
  worlds = worlds.flatMap((w) => w.p > 0 ? [{ evil: w.evil, p: w.p / sum }] : []);
  const total = (test) => worlds.reduce((a, w) => test(w.evil) ? a + w.p : a, 0);
  return {
    worlds,
    evil: (seat) => total((evil) => (evil & bit(seat)) !== 0),
    clean: (team, fails = 1) => {
      const on = maskOf(team);
      return total((evil) => count(evil & on) < fails);
    }
  };
}
function merlinOdds(view2, evilTeam) {
  const evil = maskOf(evilTeam);
  const odds = /* @__PURE__ */ new Map();
  for (let seat = 1; seat <= view2.players; seat++) {
    if (evil & bit(seat)) continue;
    let w = 1;
    for (const p of view2.proposals) {
      const team = maskOf(p.team);
      const dirty = (team & evil) !== 0;
      if (p.leader === seat) w *= dirty ? 0.45 : 1.4;
      const vote = p.votes?.[seat - 1];
      if (vote === null || vote === void 0 || p.attempt >= 5) continue;
      const on = (team & bit(seat)) !== 0;
      if (dirty) w *= vote ? on ? 0.8 : 0.6 : on ? 2 : 1.35;
      else w *= vote ? on ? 1.05 : 1.25 : 0.8;
    }
    odds.set(seat, w);
  }
  const sum = [...odds.values()].reduce((a, b) => a + b, 0) || 1;
  for (const [seat, w] of odds) odds.set(seat, w / sum);
  return odds;
}

// apps/ai/src/games/avalon/rules.ts
var TUNING = {
  /** A good player approves a team this close to the best they could think of, by the round's proposal: 1 to 4. */
  approve: [0.8, 0.7, 0.55, 0.35],
  /** How often Merlin votes as a servant would, by round, while a lost quest doesn't end the game. */
  merlinHides: [1, 0.9, 0.7, 0.5, 0],
  /** How often an evil player votes as a servant would rather than for its side, by round. */
  evilHides: [0.6, 0.4, 0.25, 0.1, 0],
  /** How often an evil player lets the first quest through. */
  firstPass: 0.35
};
var at = (list, n) => list[Math.min(n, list.length) - 1] ?? 0;
var often = (rng, share) => rng.int(1e3) < share * 1e3;
function mindOf({ view: view2, me, read }) {
  const knows = view2.myTeam === "evil" || view2.myRole === "merlin";
  return beliefOf(view2, me, knows ? {} : { read });
}
function knownEvil(view2, me) {
  if (view2.myTeam !== "evil") return [];
  return [.../* @__PURE__ */ new Set([me, ...view2.evilTeam ?? view2.seenEvil ?? []])].sort((a, b) => a - b);
}
var successes = (view2) => view2.quests.filter((q) => q.success).length;
var failures = (view2) => view2.quests.length - successes(view2);
function best(rng, teams, score) {
  let top = -Infinity;
  let found = [];
  for (const team of teams) {
    const s = score(team);
    if (s > top + 1e-9) {
      top = s;
      found = [team];
    } else if (s > top - 1e-9) {
      found.push(team);
    }
  }
  return rng.pick(found);
}
function teamFor(mind) {
  const { view: view2, me, rng } = mind;
  const size = view2.sizes[view2.round - 1] ?? 0;
  const needed = failsNeeded(view2.players, view2.round);
  const all = choose(view2.players, size).map(seatsIn);
  const mine = all.filter((team) => team.includes(me));
  const cover = beliefOf(view2, me, { as: "servant" });
  const looks = (team) => cover.clean(team, needed);
  if (view2.myTeam === "evil") {
    const known = knownEvil(view2, me);
    const evilOn = (team) => team.filter((s) => known.includes(s)).length;
    const want = Math.min(needed, known.length, size);
    return best(rng, mine, (team) => looks(team) - Math.abs(evilOn(team) - want));
  }
  const belief = mindOf(mind);
  const knows = view2.myRole === "merlin";
  return best(rng, mine, (team) => belief.clean(team, needed) + (knows ? looks(team) / 100 : 0));
}
function believes(mind, belief) {
  const { view: view2, me, tuning = TUNING } = mind;
  if (view2.attempt >= 5) return true;
  const needed = failsNeeded(view2.players, view2.round);
  const size = view2.team.length;
  const top = Math.max(
    ...choose(view2.players, size).map(seatsIn).filter((team) => team.includes(me)).map((team) => belief.clean(team, needed))
  );
  return belief.clean(view2.team, needed) >= at(tuning.approve, view2.attempt) * top;
}
function voteFor(mind) {
  const { view: view2, me, rng, tuning = TUNING } = mind;
  const servant = () => believes(mind, beliefOf(view2, me, { as: "servant" }));
  const needed = failsNeeded(view2.players, view2.round);
  if (view2.myTeam === "evil") {
    const known = knownEvil(view2, me);
    const enough = view2.team.filter((s) => known.includes(s)).length >= needed;
    if (view2.attempt >= 5) return enough;
    if (view2.team.includes(me)) return true;
    const decisive = failures(view2) === 2 || successes(view2) === 2;
    if (!decisive && often(rng, at(tuning.evilHides, view2.round))) return servant();
    return enough;
  }
  if (view2.myRole === "merlin" && view2.attempt < 5) {
    const decisive = failures(view2) === 2;
    if (!decisive && often(rng, at(tuning.merlinHides, view2.round))) return servant();
  }
  return believes(mind, mindOf(mind));
}
function cardFor(mind) {
  const { view: view2, me, rng, tuning = TUNING } = mind;
  if (view2.myTeam !== "evil") return "success";
  const known = knownEvil(view2, me).filter((s) => view2.team.includes(s));
  if (known.length < failsNeeded(view2.players, view2.round)) return "success";
  if (failsNeeded(view2.players, view2.round) > 1) return "fail";
  if (failures(view2) === 2 || successes(view2) === 2) return "fail";
  if (known[0] !== me) return "success";
  return view2.round === 1 && often(rng, tuning.firstPass) ? "success" : "fail";
}
function merlinGuess(view2, evilTeam, rng) {
  const odds = merlinOdds(view2, evilTeam);
  return best(
    rng,
    [...odds.keys()].map((s) => [s]),
    ([s]) => odds.get(s) ?? 0
  )[0];
}
export {
  DEFAULT_SETTINGS,
  cardFor,
  deriveRng,
  isRejection,
  merlinGuess,
  avalonRules as rules,
  teamFor,
  avalonUi as ui,
  voteFor
};
