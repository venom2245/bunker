const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, randomInt, randomBytes } = require('node:crypto');
const { fields } = require('./content');
const { scenarios, shelterFeatures } = require('./scenarios');
const { abilities } = require('./abilities');
const { cardDetails, jobDetail, healthDetail, keepJobDetail, hobbyDetail, keepHobbyDetail, ageDetail, bodyDetail, traitDetail, fearDetail, bagDetail, factDetail, healthSeverities, professionLevels, hobbyLevels } = require('./card-details');
const { dealBalancedCharacters } = require('./balance');
const { professionSkill } = require('./profession-skills');

const rooms = new Map();
const pick = (values) => values[randomInt(values.length)];
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const living = (room) => room.players.filter(p => p.alive);
const log = (room, message) => { room.log.push(message); room.log = room.log.slice(-40); };
const occupiedProfessions = players => new Set(players.map(p => p.cards.job));
const randomCards = (occupiedJobs = new Set()) => Object.fromEntries(Object.entries(fields).map(([key, values]) => [key, pick(key === 'job' ? values.filter(value => !occupiedJobs.has(value)) : values)]));
const dealAbilities = () => {
  const first = pick(abilities);
  return [first, pick(abilities.filter(card => card.id !== first.id))].map(card => ({ id: card.id, used: false }));
};
const newCharacter = (balanced = null, occupiedJobs = new Set()) => {
  const cards = balanced?.cards || randomCards(occupiedJobs);
  return { alive: true, cards, details: balanced?.details || cardDetails(cards), initialBalance: balanced ? { tier: balanced.tier, scores: balanced.scores } : null, revealed: [], abilities: dealAbilities(), professionUsed: false };
};
const normalizeName = name => name.normalize('NFKC').trim().toLocaleLowerCase('ru');
const makePlayer = (name, bot = false, players = []) => ({ id: randomUUID(), token: randomUUID(), recoveryCode: bot ? null : randomBytes(10).toString('hex').toUpperCase(), name, bot, ...newCharacter(null, occupiedProfessions(players)) });
const fieldNames = { job: 'профессия', age: 'пол и возраст', body: 'телосложение', trait: 'черта характера', health: 'здоровье', fear: 'фобия', hobby: 'хобби', inventory: 'крупный инвентарь', bag: 'рюкзак', fact: 'дополнительное сведение' };
const newShelter = () => ({ area: `${randomInt(70, 181)} м²`, supplies: pick(shelterFeatures.supplies), equipment: pick(shelterFeatures.equipment), limitation: pick(shelterFeatures.limitations) });
const otherValue = (values, current) => pick(values.filter(value => value !== current));

function checkReveal(room) {
  if (room.phase === 'reveal' && living(room).every(p => room.revealedThisRound.includes(p.id) || p.revealed.length === Object.keys(fields).length)) room.phase = 'discussion';
}

function changeCapacity(room, difference) {
  const capacity = room.capacity + difference;
  if (capacity < 1 || capacity > living(room).length) fail('Число мест выходит за допустимые пределы.');
  room.capacity = capacity;
  log(room, `Вместимость убежища: ${capacity}.`);
  if (living(room).length <= capacity) room.phase = 'finished';
}

function changeScenario(room) {
  room.scenario = pick(scenarios.filter(s => s.title !== room.scenario.title));
  log(room, 'Получены новые сведения о катастрофе.');
}

function applyPassiveProfession(room, player) {
  const skill = professionSkill(player.cards.job, player.details.job);
  if (!player.revealed.includes('job') || player.professionUsed || skill?.type !== 'passive') return;
  player.details.bag.items.push(skill.item);
  player.professionUsed = true;
  log(room, `${player.name} получил профессиональный бонус: ${skill.item}.`);
}

function refreshAgeExperience(player) {
  player.details.job = keepJobDetail(player.details.job, player.cards.age);
  player.details.hobby = keepHobbyDetail(player.details.hobby, player.cards.age);
}

function reroll(room, player, key) {
  if (!Object.hasOwn(fields, key)) fail('Неизвестная характеристика.');
  if (key === 'job') {
    const occupied = occupiedProfessions(room.players);
    player.cards.job = pick(fields.job.filter(value => !occupied.has(value)));
  } else player.cards[key] = otherValue(fields[key], player.cards[key]);
  const generators = { job: () => jobDetail(player.cards.age), age: () => ageDetail(player.cards.age), health: () => healthDetail(player.cards.health), body: () => bodyDetail(player.cards.body), trait: () => traitDetail(player.cards.trait), hobby: () => hobbyDetail(player.cards.age), fear: () => fearDetail(player.cards.fear), bag: () => bagDetail(player.cards.bag), fact: () => factDetail(player.cards.fact, room.players, player.id) };
  if (generators[key]) player.details[key] = generators[key]();
  if (key === 'age') refreshAgeExperience(player);
  if (key === 'job' || key === 'age') applyPassiveProfession(room, player);
}

function swap(room, first, second, key) {
  if (first.id === second.id || !Object.hasOwn(fields, key)) fail('Выберите двух разных участников и характеристику.');
  [first.cards[key], second.cards[key]] = [second.cards[key], first.cards[key]];
  if (Object.hasOwn(first.details, key) || Object.hasOwn(second.details, key)) [first.details[key], second.details[key]] = [second.details[key], first.details[key]];
  if (['age', 'job', 'hobby'].includes(key)) {
    refreshAgeExperience(first);
    refreshAgeExperience(second);
    applyPassiveProfession(room, first);
    applyPassiveProfession(room, second);
  }
  if (key === 'fact') for (const player of [first, second]) if (!player.details.fact || player.details.fact.targetId === player.id) player.details.fact = factDetail(player.cards.fact, room.players, player.id);
}

function disclose(room, player) {
  const key = Object.keys(fields).find(key => !player.revealed.includes(key));
  if (!key) fail('Все характеристики уже раскрыты.');
  player.revealed.push(pick(Object.keys(fields).filter(key => !player.revealed.includes(key))));
  applyPassiveProfession(room, player);
  checkReveal(room);
}

function revive(room, player) {
  if (player.alive) fail('Этот участник уже в игре.');
  player.alive = true;
  if (room.phase === 'discussion' && player.revealed.length < Object.keys(fields).length && !room.revealedThisRound.includes(player.id)) room.phase = 'reveal';
}

function getPlayer(room, id, alive = true) {
  const target = room.players.find(p => p.id === id && p.alive === alive);
  if (!target) fail('Выберите подходящего участника.');
  return target;
}

function playAbility(room, player, body) {
  if (!player.alive || !['reveal', 'discussion', 'result'].includes(room.phase)) fail('Сейчас возможность использовать нельзя.');
  const owned = player.abilities.find(card => card.id === body.id && !card.used);
  if (!owned) fail('Эта возможность недоступна.');
  const card = abilities.find(item => item.id === owned.id);
  const target = card.target === 'none' ? null : getPlayer(room, body.target, card.target !== 'eliminated');
  if (card.target === 'other' && target.id === player.id) fail('Выберите другого участника.');
  switch (card.action) {
    case 'reroll': reroll(room, target, card.key); break;
    case 'swap': swap(room, player, target, card.key); break;
    case 'all': living(room).forEach(p => reroll(room, p, card.key)); break;
    case 'scenario': changeScenario(room); break;
    case 'shelter': room.shelter = newShelter(); break;
    case 'capacity': changeCapacity(room, 1); break;
    case 'shield': if (room.shield) fail('Защита уже действует.'); room.shield = target.id; break;
    case 'revive': revive(room, target); break;
    case 'disclose': disclose(room, target); break;
  }
  owned.used = true;
  log(room, `${player.name} использует возможность «${card.title}»${target ? ` для ${target.name}` : ''}.`);
  bots(room);
}

function playProfession(room, player, body) {
  const skill = professionSkill(player.cards.job, player.details.job);
  if (!player.alive || !player.revealed.includes('job') || player.professionUsed || skill?.type !== 'active' || !['reveal', 'discussion', 'result'].includes(room.phase)) fail('Профессиональная возможность сейчас недоступна.');
  const target = skill.target === 'player' ? getPlayer(room, body.target) : null;
  switch (skill.effect) {
    case 'health': {
      const current = healthSeverities.findIndex(level => level.code === target.details.health.code);
      const next = current > 0 ? healthDetail(target.cards.health, healthSeverities[current - 1].code) : null;
      if (!next) fail('Эту степень тяжести сейчас нельзя уменьшить.');
      target.details.health = next; break;
    }
    case 'food': room.shelter.supplies += '; дополнительный ящик сухих пайков'; break;
    case 'equipment': room.shelter.equipment += '; ремонтные инструменты и запасные детали'; break;
    case 'disclose': disclose(room, target); break;
    case 'shield': if (room.shield) fail('Защита уже действует.'); room.shield = target.id; break;
  }
  player.professionUsed = true;
  log(room, `${player.name} использует профессиональную возможность «${skill.title}»${target ? ` для ${target.name}` : ''}.`);
  bots(room);
}

function reveal(room, player, key) {
  if (!player.alive || room.phase !== 'reveal' || !Object.hasOwn(fields, key) || player.revealed.includes(key) || room.revealedThisRound.includes(player.id)) fail('Эту карту сейчас нельзя раскрыть.');
  if (room.round === 1 && key !== 'job' && !player.revealed.includes('job')) fail('Первой необходимо раскрыть профессию.');
  player.revealed.push(key);
  applyPassiveProfession(room, player);
  room.revealedThisRound.push(player.id);
  log(room, `${player.name} раскрывает характеристику.`);
  checkReveal(room);
}

function resolveVotes(room) {
  if (!living(room).every(p => Object.hasOwn(room.votes, p.id))) return;
  const totals = {};
  Object.values(room.votes).forEach(id => { totals[id] = (totals[id] || 0) + 1; });
  const candidates = living(room).filter(p => p.id !== room.shield);
  const highest = Math.max(...candidates.map(p => totals[p.id] || 0));
  const tied = candidates.filter(p => (totals[p.id] || 0) === highest);
  const eliminated = pick(tied);
  room.shield = null;
  room.timerEndsAt = null;
  eliminated.alive = false;
  log(room, `${eliminated.name} покидает группу.${tied.length > 1 ? ' Равенство голосов решено жеребьёвкой.' : ''}`);
  room.lastResult = { name: eliminated.name, totals };
  room.phase = living(room).length <= room.capacity ? 'finished' : 'result';
}

function bots(room) {
  if (room.phase === 'reveal') {
    for (const p of living(room).filter(p => p.bot && !room.revealedThisRound.includes(p.id))) {
      const hidden = Object.keys(fields).filter(key => !p.revealed.includes(key));
      if (hidden.length && room.phase === 'reveal') reveal(room, p, room.round === 1 && hidden.includes('job') ? 'job' : pick(hidden));
    }
  }
  if (room.phase === 'vote') {
    for (const p of living(room).filter(p => p.bot)) room.votes[p.id] = pick(living(room).filter(other => other.id !== p.id)).id;
    resolveVotes(room);
  }
}

function nextRound(room) {
  room.round++;
  room.phase = 'reveal';
  room.revealedThisRound = [];
  room.votes = {};
  room.timerEndsAt = null;
  if (living(room).every(p => p.revealed.length === Object.keys(fields).length)) room.phase = 'discussion';
  bots(room);
}

function startMatch(room, capacity) {
  room.capacity = capacity;
  room.scenario = pick(scenarios);
  room.shelter = newShelter();
  room.round = 0;
  room.lastResult = null;
  room.shield = null;
  room.skipped = false;
  room.log = [];
  const deal = dealBalancedCharacters(room.scenario, room.players.length);
  room.players.forEach((p, index) => Object.assign(p, newCharacter(deal[index])));
  room.players.forEach(p => { p.details.fact = factDetail(p.cards.fact, room.players, p.id); });
  log(room, 'Сигнал тревоги. Отбор начался.');
  nextRound(room);
}

function view(room, player) {
  const completed = ['result', 'finished'].includes(room.phase);
  const scenario = room.scenario && Object.fromEntries(Object.entries(room.scenario).filter(([key]) => key !== 'threat' && key !== 'objective'));
  return { code: room.code, host: room.host, you: player.id, recoveryCode: player.recoveryCode, phase: room.phase, round: room.round, capacity: room.capacity, scenario, shelter: room.shelter, log: room.log, messages: room.messages, revealedThisRound: room.revealedThisRound, lastResult: completed ? room.lastResult : null, voted: Object.keys(room.votes), myVote: room.votes[player.id] || null, timerEndsAt: room.timerEndsAt, shield: room.shield, skipped: room.skipped,
    players: room.players.map(p => {
      const visible = p.id === player.id || room.phase === 'finished';
      const skill = (visible || p.revealed.includes('job')) ? professionSkill(p.cards.job, p.details.job) : null;
      return { id: p.id, name: p.name, bot: p.bot, alive: p.alive, revealed: p.revealed, cards: visible ? p.cards : Object.fromEntries(p.revealed.map(key => [key, p.cards[key]])),
        details: Object.fromEntries(Object.entries(p.details).filter(([key]) => visible || p.revealed.includes(key))),
        professionSkill: skill ? { ...skill, used: p.professionUsed } : null,
        abilities: p.abilities.filter(card => p.id === player.id || card.used || room.phase === 'finished').map(card => ({ ...abilities.find(item => item.id === card.id), used: card.used })) };
    }) };
}

function act(body) {
  const name = String(body.name || '').trim().slice(0, 24);
  if (body.action === 'create') {
    if (!name) fail('Введите имя.');
    let code; do { code = randomInt(100000, 1000000).toString(); } while (rooms.has(code));
    const player = makePlayer(name);
    const room = { code, host: player.id, players: [player], phase: 'lobby', round: 0, capacity: 0, scenario: null, shelter: null, log: [], messages: [], votes: {}, revealedThisRound: [], lastResult: null, timerEndsAt: null, shield: null, skipped: false };
    rooms.set(code, room);
    return { token: player.token, room: view(room, player) };
  }
  const code = String(body.code || '').trim();
  if (['join', 'recover'].includes(body.action) && !/^\d{6}$/.test(code)) fail('Введите шестизначный код комнаты.');
  const room = rooms.get(code);
  if (!room) fail('Комната не найдена. Возможно, сервер был перезапущен.', 404);
  if (body.action === 'recover') {
    const recoveryCode = String(body.recoveryCode || '').replace(/[\s-]/g, '').toUpperCase();
    const existing = name && /^[0-9A-F]{20}$/.test(recoveryCode) && room.players.find(p => !p.bot && normalizeName(p.name) === normalizeName(name) && p.recoveryCode === recoveryCode);
    if (!existing) fail('Имя или личный код восстановления не совпадают.', 403);
    existing.token = randomUUID();
    return { token: existing.token, room: view(room, existing) };
  }
  if (body.action === 'join') {
    const existing = room.players.find(p => p.token === body.token && !p.bot);
    if (existing) return { token: existing.token, room: view(room, existing) };
    if (!name) fail('Введите имя игрока.');
    if (room.players.some(p => !p.bot && normalizeName(p.name) === normalizeName(name))) fail('Это имя уже занято в комнате. Если вы играли ранее, воспользуйтесь восстановлением подключения.');
    if (room.phase !== 'lobby') fail('Партия уже началась. Попросите ведущего вернуться в лобби, чтобы вы могли подключиться.');
    if (room.players.length >= 12) fail('В комнате уже 12 участников. Попросите ведущего освободить место.');
    const player = makePlayer(name, false, room.players);
    room.players.push(player);
    log(room, `${name} присоединяется к комнате.`);
    return { token: player.token, room: view(room, player) };
  }
  const player = room.players.find(p => p.token === body.token && !p.bot);
  if (!player) fail('Сессия игрока не найдена.', 403);
  const host = () => { if (player.id !== room.host) fail('Действие доступно ведущему.', 403); };
  const manage = () => { host(); if (!['reveal', 'discussion', 'result'].includes(room.phase)) fail('Действие доступно между голосованиями.'); };
  switch (body.action) {
    case 'state': break;
    case 'addBot': {
      host(); if (room.phase !== 'lobby' || room.players.length >= 12) fail('Добавить участника нельзя.');
      let number = 1; while (room.players.some(p => p.name === `Бот ${number}`)) number++;
      room.players.push(makePlayer(`Бот ${number}`, true, room.players)); break;
    }
    case 'removeLobbyPlayer': {
      host(); if (room.phase !== 'lobby') fail('Освободить место можно только в лобби.');
      const target = room.players.find(p => p.id === body.target && p.id !== room.host);
      if (!target) fail('Участник не найден.');
      room.players = room.players.filter(p => p.id !== target.id); log(room, `${target.name} покидает комнату.`); break;
    }
    case 'leaveLobby': {
      if (room.phase !== 'lobby') fail('Партия уже началась.');
      room.players = room.players.filter(p => p.id !== player.id);
      const remaining = room.players.filter(p => !p.bot);
      if (!remaining.length) rooms.delete(room.code);
      else if (room.host === player.id) room.host = remaining[0].id;
      return { closed: true };
    }
    case 'start': {
      host(); if (room.phase !== 'lobby' || room.players.length < 3) fail('Нужно минимум три участника.');
      const capacity = Number(body.capacity);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity >= room.players.length) fail('Укажите допустимое число мест.');
      startMatch(room, capacity); break;
    }
    case 'reveal': reveal(room, player, body.key); break;
    case 'voteStart':
      host(); if (room.phase !== 'discussion') fail('Сначала завершите раскрытие карт.');
      room.phase = 'vote'; room.votes = {}; room.timerEndsAt = Date.now() + 15000; bots(room); break;
    case 'vote':
      if (room.phase !== 'vote' || !player.alive || Object.hasOwn(room.votes, player.id) || body.target === player.id || !living(room).some(p => p.id === body.target)) fail('Этот голос нельзя принять.');
      room.votes[player.id] = body.target; resolveVotes(room); break;
    case 'next':
      host(); if (room.phase !== 'result') fail('Дождитесь завершения голосования.'); nextRound(room); break;
    case 'ability': playAbility(room, player, body); break;
    case 'professionAbility': playProfession(room, player, body); break;
    case 'hostTimer': {
      host(); if (['lobby', 'finished'].includes(room.phase)) fail('Таймер доступен во время партии.');
      const seconds = Number(body.seconds);
      if (![0, 15, 30, 60].includes(seconds)) fail('Недопустимое время.');
      room.timerEndsAt = seconds ? Date.now() + seconds * 1000 : null; break;
    }
    case 'hostScenario': manage(); changeScenario(room); break;
    case 'hostShelter': manage(); room.shelter = newShelter(); log(room, 'Ведущий обновил данные убежища.'); break;
    case 'hostCapacity': manage(); if (![1, -1].includes(body.delta)) fail('Недопустимое изменение мест.'); changeCapacity(room, body.delta); break;
    case 'hostReroll': {
      manage(); const target = getPlayer(room, body.target); reroll(room, target, body.key); log(room, `Ведущий изменил характеристику (${fieldNames[body.key]}) игрока ${target.name}.`); break;
    }
    case 'hostJobLevel': {
      manage(); const target = getPlayer(room, body.target); const detail = jobDetail(target.cards.age, body.level);
      if (!body.level || !detail) fail('Этот уровень недоступен для выбранного персонажа.');
      target.details.job = detail; applyPassiveProfession(room, target); log(room, `Ведущий изменил профессиональный опыт игрока ${target.name}.`); break;
    }
    case 'hostHobbyLevel': {
      manage(); const target = getPlayer(room, body.target); const detail = hobbyDetail(target.cards.age, body.level);
      if (!body.level || !detail) fail('Этот уровень увлечения недоступен.');
      target.details.hobby = detail; log(room, `Ведущий изменил опыт увлечения игрока ${target.name}.`); break;
    }
    case 'hostGender': {
      manage(); const target = getPlayer(room, body.target); target.details.age.gender = target.details.age.gender === 'Мужской' ? 'Женский' : 'Мужской'; log(room, `Ведущий изменил пол персонажа игрока ${target.name}.`); break;
    }
    case 'hostHealthSeverity': {
      manage(); const target = getPlayer(room, body.target); const detail = healthDetail(target.cards.health, body.severity);
      if (!body.severity || !detail) fail('Эта степень тяжести недоступна для выбранного состояния.');
      target.details.health = detail; log(room, `Ведущий изменил степень тяжести состояния игрока ${target.name}.`); break;
    }
    case 'hostSwap': {
      manage(); const first = getPlayer(room, body.target); const second = getPlayer(room, body.other); swap(room, first, second, body.key); log(room, `Ведущий обменял характеристики (${fieldNames[body.key]}) игроков ${first.name} и ${second.name}.`); break;
    }
    case 'hostDisclose': {
      manage(); const target = getPlayer(room, body.target); disclose(room, target); log(room, `Ведущий открыл характеристику игрока ${target.name}.`); break;
    }
    case 'hostRevive': {
      manage(); const target = getPlayer(room, body.target, false); revive(room, target); log(room, `${target.name} возвращается в группу.`); bots(room); break;
    }
    case 'hostSkip':
      host(); if (!['discussion', 'vote'].includes(room.phase) || room.round !== 1 || room.skipped) fail('Пропуск доступен только в первом раунде.');
      room.skipped = true; log(room, 'Ведущий завершил первый раунд без исключения.'); nextRound(room); break;
    case 'hostFinishVote':
      host(); if (room.phase !== 'vote') fail('Голосование не началось.');
      for (const p of living(room)) if (!Object.hasOwn(room.votes, p.id)) room.votes[p.id] = p.id;
      resolveVotes(room); break;
    case 'hostDice':
      host(); if (room.phase === 'lobby' || room.phase === 'finished') fail('Кубик доступен во время партии.');
      log(room, `Ведущий бросил кубик: ${randomInt(1, 7)}.`); break;
    case 'hostTransfer': {
      host(); const target = room.players.find(p => p.id === body.target && !p.bot && p.id !== room.host);
      if (!target) fail('Выберите другого реального игрока.');
      room.host = target.id; log(room, `${target.name} становится ведущим.`); break;
    }
    case 'hostRestart':
      host(); if (room.phase === 'lobby') fail('Партия еще не началась.'); startMatch(room, Math.min(room.capacity, room.players.length - 1)); break;
    case 'hostLobby':
      host(); if (room.phase === 'lobby') break;
      Object.assign(room, { phase: 'lobby', round: 0, capacity: 0, scenario: null, shelter: null, votes: {}, revealedThisRound: [], lastResult: null, timerEndsAt: null, shield: null, skipped: false });
      const occupied = new Set();
      room.players.forEach(p => { Object.assign(p, newCharacter(null, occupied)); occupied.add(p.cards.job); });
      log(room, 'Ведущий вернулся в лобби. Можно подключать новых участников.'); break;
    case 'hostClose':
      host(); rooms.delete(room.code); return { closed: true };
    case 'chat': {
      const text = String(body.text || '').trim().slice(0, 500);
      if (!text || (!player.alive && room.phase !== 'finished')) fail('Сообщение недоступно.');
      room.messages.push({ name: player.name, text }); room.messages = room.messages.slice(-80); break;
    }
    default: fail('Неизвестное действие.');
  }
  return { room: view(room, player) };
}

const staticFiles = { '/': ['index.html', 'text/html'], '/wiki': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/character-content.js': ['character-content.js', 'text/javascript'], '/favicon.png': ['favicon.png', 'image/png'] };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/api/catalog') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ fields, abilities, professionLevels, hobbyLevels })); return;
    }
    if (req.method === 'POST' && url.pathname === '/api') {
      let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 10000) fail('Запрос слишком большой.', 413); }
      const result = act(JSON.parse(raw));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(result)); return;
    }
    const file = staticFiles[url.pathname];
    if (req.method !== 'GET' || !file) fail('Страница не найдена.', 404);
    res.writeHead(200, { 'Content-Type': file[1].startsWith('image/') ? file[1] : `${file[1]}; charset=utf-8` }); res.end(fs.readFileSync(path.join(__dirname, file[0])));
  } catch (error) {
    res.writeHead(error.status || 400, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: error.message }));
  }
});
if (require.main === module) server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Бункер: http://localhost:' + server.address().port));
module.exports = { act, server };
