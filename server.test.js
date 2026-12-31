const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { act } = require('./server');
const { fields } = require('./content');
const { scenarios, shelterFeatures } = require('./scenarios');
const { extraScenarios } = require('./extra-scenarios');
const { fantasticScenarios } = require('./fantastic-scenarios');
const { professionLevels, hobbyLevels, healthSeverities, jobDetail, hobbyDetail, bodyDetail, healthDetail, severityOptions } = require('./card-details');
const { professionSkill } = require('./profession-skills');
const { tiers, profileFor, scoreCard, drawTiers, generateCharacter, dealBalancedCharacters } = require('./balance');

test('Контент содержит только непустые уникальные карточки и полные сценарии', () => {
  const minimum = { job: 281, age: 64, health: 122, fear: 80, hobby: 187, bag: 135, fact: 116, body: 7, trait: 60, inventory: 60 };
  for (const [key, values] of Object.entries(fields)) {
    assert.ok(values.length >= minimum[key]);
    assert.equal(new Set(values).size, values.length);
    assert.ok(values.every(value => typeof value === 'string' && value.trim()));
  }
  for (const scenario of scenarios) {
    for (const field of ['title', 'duration', 'threat', 'description', 'timeline', 'outside', 'objective']) {
      assert.ok(scenario[field]?.trim(), `${scenario.title}: ${field}`);
    }
  }
  assert.equal(new Set(scenarios.map(s => s.title)).size, scenarios.length);
  assert.equal(scenarios.length, 65);
  assert.equal(extraScenarios.length, 30);
  assert.equal(fantasticScenarios.length, 20);
  for (const scenario of [...extraScenarios, ...fantasticScenarios]) {
    assert.ok(scenario.reports.length > 200);
    assert.ok(['description', 'timeline', 'outside', 'reports'].reduce((total, key) => total + scenario[key].length, 0) > 1400);
  }
  assert.ok(Object.values(shelterFeatures).every(values => values.length && values.every(value => value.trim())));
});

test('Уровни удачности соблюдают границы полезных и слабых характеристик для всех катастроф', () => {
  assert.equal(tiers.reduce((sum, tier) => sum + tier.chance, 0), 100);
  for (const scenario of scenarios) {
    const profile = profileFor(scenario);
    assert.ok(profile.domains.length && profile.fears.length);
    for (const tier of tiers) {
      const character = generateCharacter(scenario, tier);
      const scores = Object.values(character.scores);
      const positive = scores.filter(score => score > 0).length;
      const weak = scores.filter(score => score < 0).length;
      assert.equal(Object.keys(character.cards).length, 10);
      assert.equal(character.scores.age, 0);
      assert.ok(positive >= tier.positive[0] && positive <= tier.positive[1], `${scenario.title} / ${tier.id} positive ${positive}`);
      assert.ok(weak >= tier.weak[0] && weak <= tier.weak[1], `${scenario.title} / ${tier.id} weak ${weak}`);
      assert.ok(character.details.job.months <= (parseInt(character.cards.age, 10) - 16) * 12);
      assert.ok(character.details.hobby.months <= (parseInt(character.cards.age, 10) - 10) * 12);
      assert.equal(character.details.bag.items[0], character.cards.bag);
      assert.equal(new Set(character.details.bag.items).size, character.details.bag.items.length);
      assert.equal(scoreCard('bag', character.cards.bag, character.details.bag, profile), character.scores.bag);
      for (const [key, value] of Object.entries(character.cards)) assert.ok(fields[key].includes(value));
    }
  }
});

test('Оценка одной характеристики зависит от апокалипсиса и реального стажа', () => {
  const storm = profileFor(scenarios.find(s => s.title === 'Тихая буря'));
  const famine = profileFor(scenarios.find(s => s.title === 'Зелёная тишина'));
  const night = profileFor(scenarios.find(s => s.title === 'Ночной охотник'));
  const experienced = { level: 'Профессионал', years: 8 };
  const beginner = { level: 'Дилетант', years: 1 };
  assert.ok(scoreCard('job', 'Агроном', experienced, famine) > scoreCard('job', 'Агроном', experienced, storm));
  assert.ok(scoreCard('job', 'Инженер-энергетик', experienced, storm) > scoreCard('job', 'Инженер-энергетик', beginner, storm));
  assert.ok(scoreCard('fear', 'Никтофобия — темнота', null, night) < scoreCard('fear', 'Никтофобия — темнота', null, famine));
  assert.ok(scoreCard('bag', 'Семена овощей', null, famine) > scoreCard('bag', 'Семена овощей', null, storm));
});

test('Раздача распределяет крайние уровни по комнате и строго исключает занятые профессии', () => {
  const counts = Object.fromEntries(tiers.map(tier => [tier.id, 0]));
  for (let game = 0; game < 1500; game++) {
    const dealt = drawTiers(12);
    assert.equal(dealt.length, 12);
    assert.ok(dealt.filter(t => t.id === 'awful').length <= 1);
    assert.ok(dealt.filter(t => t.id === 'excellent').length <= 1);
    assert.ok(dealt.filter(t => t.id === 'average').length >= 6);
    dealt.forEach(t => counts[t.id]++);
  }
  for (const tier of tiers) assert.ok(Math.abs(counts[tier.id] / 18_000 * 100 - tier.chance) < 0.8, tier.id);
  for (const scenario of fantasticScenarios) {
    const deal = dealBalancedCharacters(scenario, 12);
    assert.equal(new Set(deal.map(p => p.cards.job)).size, 12);
  }
  const lastJob = fields.job[fields.job.length - 1];
  const occupied = new Set(fields.job.slice(0, -1));
  assert.equal(generateCharacter(scenarios[0], tiers.find(t => t.id === 'average'), { job: occupied }).cards.job, lastJob);
});

test('Профессии остаются уникальными при входе, раздаче, исключении, смене и обмене', () => {
  const host = act({ action: 'create', name: 'Ведущий' });
  const code = host.room.code;
  const participants = [host, ...Array.from({ length: 11 }, (_, i) => act({ action: 'join', code, name: `Игрок ${i + 1}` }))];
  const call = (p, action, extra = {}) => act({ code, token: p.token, action, ...extra }).room;
  const professions = () => participants.map(p => { const state = call(p, 'state'); return state.players.find(x => x.id === state.you).cards.job; });
  const unique = () => { const jobs = professions(); assert.equal(new Set(jobs).size, participants.length); return jobs; };
  unique();
  call(host, 'start', { capacity: 1 });
  unique();
  for (const p of participants) call(p, 'reveal', { key: 'job' });
  call(host, 'voteStart');
  const result = call(host, 'hostFinishVote');
  assert.equal(result.phase, 'result');
  const alive = result.players.filter(p => p.alive);
  for (let i = 0; i < 60; i++) {
    const target = alive[i % alive.length].id;
    call(host, 'hostReroll', { target, key: 'job' });
    unique();
  }
  const first = alive[0].id;
  const second = alive[1].id;
  const before = call(host, 'state');
  const a = before.players.find(p => p.id === first).cards.job;
  const b = before.players.find(p => p.id === second).cards.job;
  const swapped = call(host, 'hostSwap', { target: first, other: second, key: 'job' });
  assert.equal(swapped.players.find(p => p.id === first).cards.job, b);
  assert.equal(swapped.players.find(p => p.id === second).cards.job, a);
  unique();
  call(host, 'hostLobby'); unique();
  call(host, 'start', { capacity: 1 }); unique();
});

test('Уровни профессий, стаж и степени тяжести согласованы с карточками', () => {
  assert.equal(professionLevels.length, 6);
  assert.equal(healthSeverities.length, 4);
  assert.equal(jobDetail('18 лет', 'Эксперт'), null);
  for (const age of fields.age) {
    for (const level of professionLevels) {
      const detail = jobDetail(age, level.name);
      if (!detail) { assert.ok(level.minMonths > (parseInt(age, 10) - 16) * 12); continue; }
      assert.ok(detail.months >= level.minMonths && detail.months <= level.maxMonths);
      assert.ok(detail.months <= (parseInt(age, 10) - 16) * 12);
    }
    for (const level of hobbyLevels) {
      const detail = hobbyDetail(age, level.name);
      if (!detail) continue;
      assert.ok(detail.months >= level.minMonths && detail.months <= level.maxMonths);
      assert.ok(detail.months <= (parseInt(age, 10) - 10) * 12);
    }
  }
  assert.equal(healthDetail('Здоров, хронических заболеваний нет').severity, null);
  assert.equal(healthDetail('Бронхиальная астма лёгкой степени').code, 'mild');
  assert.equal(healthDetail('Бронхиальная астма лёгкой степени', 'critical'), null);
  assert.equal(healthDetail('Бронхиальная астма средней тяжести').code, 'moderate');
  assert.equal(healthDetail('Сахарный диабет 1 типа', 'critical').code, 'critical');
  for (const health of fields.health) {
    const detail = healthDetail(health);
    assert.ok(detail && detail.description);
    assert.ok(detail.code === 'none' || severityOptions(health).some(option => option.code === detail.code));
  }
});

test('Дополнительные поля раскрываются вместе с пояснениями и профессиональные возможности зависят от опыта', () => {
  assert.equal(professionSkill('Врач скорой помощи', jobDetail('30 лет', 'Стажёр')), null);
  assert.equal(professionSkill('Врач скорой помощи', jobDetail('30 лет', 'Любитель')).type, 'active');
  assert.equal(professionSkill('Таксист', jobDetail('30 лет', 'Любитель')).type, 'passive');
  for (const value of fields.body) {
    const detail = bodyDetail(value);
    assert.ok(detail.height >= 150 && detail.height <= 195 && detail.weight > 0);
    for (const key of ['strength', 'endurance', 'agility', 'supplies']) assert.ok(detail[key] >= 1 && detail[key] <= 5);
  }
  const created = act({ action: 'create', name: 'Ведущий' });
  const joined = act({ action: 'join', code: created.room.code, name: 'Друг' });
  const call = (p, action, extra = {}) => act({ code: created.room.code, token: p.token, action, ...extra }).room;
  call(created, 'addBot');
  const start = call(created, 'start', { capacity: 1 });
  const me = start.players.find(p => p.id === start.you);
  assert.ok(me.details.age.gender && me.details.age.familyChoice);
  assert.ok(me.details.body.height);
  assert.ok(me.details.trait.group);
  assert.ok(me.details.hobby.months >= 1);
  assert.equal(me.details.bag.items.length, 2);
  const stranger = call(joined, 'state').players.find(p => p.id === created.room.you);
  assert.deepEqual(stranger.details, {});
  assert.equal(stranger.professionSkill, null);
  const oldGender = me.details.age.gender;
  const gender = call(created, 'hostGender', { target: created.room.you }).players.find(p => p.id === created.room.you).details.age.gender;
  assert.notEqual(gender, oldGender);
  assert.equal(call(created, 'hostHobbyLevel', { target: created.room.you, level: 'Новичок' }).players.find(p => p.id === created.room.you).details.hobby.level, 'Новичок');
  const prepared = call(created, 'hostJobLevel', { target: created.room.you, level: 'Любитель' });
  const before = prepared.players.find(p => p.id === created.room.you);
  assert.ok(before.professionSkill);
  assert.throws(() => call(created, 'professionAbility'), /недоступна/);
  const revealed = call(created, 'reveal', { key: 'job' });
  const after = revealed.players.find(p => p.id === created.room.you);
  if (after.professionSkill.type === 'passive') {
    assert.ok(after.professionSkill.used);
    assert.ok(after.details.bag.items.includes(after.professionSkill.item));
  } else {
    assert.equal(after.professionSkill.used, false);
    if (after.professionSkill.effect !== 'health') {
      const used = call(created, 'professionAbility', { target: joined.room.you });
      assert.equal(used.players.find(p => p.id === created.room.you).professionSkill.used, true);
      assert.throws(() => call(created, 'professionAbility', { target: joined.room.you }), /недоступна/);
    }
  }
});

test('Стаж и степень тяжести скрыты вместе с основной карточкой', () => {
  const created = act({ action: 'create', name: 'Ведущий' });
  const joined = act({ action: 'join', code: created.room.code, name: 'Игрок' });
  const call = (p, action, extra = {}) => act({ code: created.room.code, token: p.token, action, ...extra }).room;
  call(created, 'addBot'); call(created, 'start', { capacity: 1 });
  const before = call(joined, 'state');
  assert.ok(before.players.find(p => p.id === before.you).details.job.months >= 1);
  assert.deepEqual(before.players.find(p => p.id === created.room.you).details, {});
  call(created, 'reveal', { key: 'job' });
  const after = call(joined, 'state').players.find(p => p.id === created.room.you);
  assert.ok(after.details.job.months >= 1);
  assert.equal(after.details.health, undefined);
  assert.throws(() => call(joined, 'hostJobLevel', { target: created.room.you, level: 'Дилетант' }), /ведущему/);
  const updated = call(created, 'hostJobLevel', { target: created.room.you, level: 'Дилетант' });
  assert.ok(updated.players.find(p => p.id === updated.you).details.job.months <= 2);
});

test('Для каждой игровой характеристики есть пояснение', () => {
  const element = { innerHTML: '', addEventListener() {} };
  const browser = vm.createContext({
    document: { querySelector: () => element },
    localStorage: { getItem: () => null },
    location: { search: '' },
    URLSearchParams,
    setInterval() {}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'character-content.js'), 'utf8'), browser);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), browser);
  const describe = vm.runInContext('describeCard', browser);
  for (const [category, values] of Object.entries(fields)) {
    for (const value of values) {
      const detail = describe(category, value);
      assert.ok(detail && !detail.startsWith('Дополнительная характеристика'), `${category}: ${value}`);
    }
  }
});

test('Партия с тремя реальными игроками: приватность, раскрытие, голоса и финал', () => {
  const created = act({ action: 'create', name: 'Анна' });
  const code = created.room.code;
  const joined = act({ action: 'join', code, name: 'Иван' });
  const third = act({ action: 'join', code, name: 'Олег' });
  const players = [created, joined, third];
  const call = (p, action, extra = {}) => act({ code, token: p.token, action, ...extra }).room;
  assert.throws(() => act({ action: 'state', code, token: created.room.you }), /Сессия/);
  assert.throws(() => call(joined, 'start', { capacity: 2 }), /ведущему/);
  const started = call(created, 'start', { capacity: 2 });
  assert.equal(started.phase, 'reveal');
  assert.equal(Object.keys(started.players[1].cards).length, 0);
  call(created, 'reveal', { key: 'job' });
  assert.throws(() => call(created, 'reveal', { key: 'age' }), /нельзя/);
  call(joined, 'reveal', { key: 'job' });
  assert.equal(call(third, 'reveal', { key: 'job' }).phase, 'discussion');
  call(created, 'chat', { text: 'Привет!' });
  assert.equal(call(third, 'state').messages[0].text, 'Привет!');
  call(created, 'voteStart');
  assert.throws(() => call(created, 'vote', { target: created.room.you }), /нельзя/);
  call(created, 'vote', { target: third.room.you });
  assert.throws(() => call(created, 'vote', { target: joined.room.you }), /нельзя/);
  call(joined, 'vote', { target: third.room.you });
  const finished = call(third, 'vote', { target: created.room.you });
  assert.equal(finished.phase, 'finished');
  assert.equal(finished.players.filter(p => p.alive).length, 2);
  assert.equal(finished.players.find(p => p.id === third.room.you).alive, false);
  assert.equal(Object.keys(finished.players[0].cards).length, 10);
});

test('Боты участвуют в раскрытии и голосовании', () => {
  const result = act({ action: 'create', name: 'Ведущий' });
  const call = (action, extra = {}) => act({ code: result.room.code, token: result.token, action, ...extra }).room;
  call('addBot'); call('addBot');
  assert.equal(call('start', { capacity: 2 }).revealedThisRound.length, 2);
  assert.equal(call('reveal', { key: 'job' }).phase, 'discussion');
  const voting = call('voteStart');
  assert.equal(voting.voted.length, 2);
  assert.equal(call('vote', { target: voting.players[1].id }).phase, 'finished');
});

test('Приглашения, повторное подключение и освобождение мест в лобби', () => {
  const created = act({ action: 'create', name: 'Ведущий' });
  const code = created.room.code;
  const host = (action, extra = {}) => act({ code, token: created.token, action, ...extra }).room;
  assert.throws(() => act({ action: 'join', code: '123', name: 'Друг' }), /шестизначный/);
  assert.throws(() => act({ action: 'join', code, name: '' }), /Введите имя/);
  const joined = act({ action: 'join', code: ` ${code} `, name: 'Друг' });
  host('addBot');
  host('start', { capacity: 1 });
  assert.throws(() => act({ action: 'join', code, name: 'Новый друг' }), /Партия уже началась/);
  const reconnect = act({ action: 'join', code, token: joined.token });
  assert.equal(reconnect.room.you, joined.room.you);
  const lobby = host('hostLobby');
  assert.equal(lobby.phase, 'lobby');
  assert.equal(lobby.players.length, 3);
  const bot = lobby.players.find(p => p.bot);
  host('removeLobbyPlayer', { target: bot.id });
  const newPlayer = act({ action: 'join', code, name: 'Новый друг' });
  assert.equal(newPlayer.room.players.length, 3);
  assert.equal(act({ action: 'leaveLobby', code, token: newPlayer.token }).closed, true);
  assert.equal(host('state').players.length, 2);
  for (let i = 0; i < 10; i++) host('addBot');
  assert.throws(() => act({ action: 'join', code, name: 'Тринадцатый' }), /12 участников/);
});

test('Личный код восстанавливает исходного персонажа и ведущего даже во время партии', () => {
  const created = act({ action: 'create', name: 'Ведущий' });
  const code = created.room.code;
  const recoveryCode = created.room.recoveryCode;
  assert.match(recoveryCode, /^[0-9A-F]{20}$/);
  assert.throws(() => act({ action: 'join', code, name: 'ведущий' }), /Имя|имя/);
  const guest = act({ action: 'join', code, name: 'Друг' });
  assert.notEqual(guest.room.recoveryCode, recoveryCode);
  assert.ok(guest.room.players.every(p => !Object.hasOwn(p, 'recoveryCode')));
  const call = (action, extra = {}) => act({ action, code, token: created.token, ...extra }).room;
  call('addBot');
  const before = call('start', { capacity: 1 });
  call('reveal', { key: 'job' });
  assert.throws(() => act({ action: 'recover', code, name: 'Друг', recoveryCode }), /не совпадают/);
  assert.throws(() => act({ action: 'recover', code, name: 'Ведущий', recoveryCode: '00000000000000000000' }), /не совпадают/);
  const recovered = act({ action: 'recover', code, name: 'ведущий', recoveryCode: recoveryCode.match(/.{1,4}/g).join('-') });
  assert.equal(recovered.room.you, created.room.you);
  assert.equal(recovered.room.host, created.room.you);
  assert.equal(recovered.room.players.length, before.players.length);
  assert.equal(recovered.room.recoveryCode, recoveryCode);
  assert.deepEqual(recovered.room.players.find(p => p.id === recovered.room.you).cards, before.players.find(p => p.id === before.you).cards);
  assert.ok(recovered.room.players.find(p => p.id === recovered.room.you).revealed.includes('job'));
  assert.notEqual(recovered.token, created.token);
  assert.throws(() => call('state'), /Сессия/);
});

test('Браузер сохраняет сеанс при потере связи и может вернуться после выхода в меню', async () => {
  const storage = new Map();
  const element = { innerHTML: '', addEventListener() {} };
  let offline = false;
  const browser = vm.createContext({
    document: { querySelector: () => element, querySelectorAll: () => [], getElementById: () => null },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    location: { search: '' }, URLSearchParams, setInterval() {}, setTimeout() {}, clearTimeout() {},
    fetch: async (_, options) => {
      if (offline) throw new Error('Network disconnected');
      try { return { ok: true, json: async () => act(JSON.parse(options.body)) }; }
      catch (error) { return { ok: false, status: error.status, json: async () => ({ error: error.message }) }; }
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), browser);
  await vm.runInContext("send('create', {name:'Игрок'})", browser);
  const original = JSON.parse(storage.get('rubezh-session'));
  const originalId = vm.runInContext('room.you', browser);
  offline = true;
  await vm.runInContext("send('state',{},true)", browser);
  assert.equal(JSON.parse(storage.get('rubezh-session')).token, original.token);
  offline = false;
  await vm.runInContext("send('state',{},true)", browser);
  assert.equal(vm.runInContext('room.you', browser), originalId);
  vm.runInContext('leave(true)', browser);
  assert.equal(storage.has('rubezh-session'), false);
  assert.equal(JSON.parse(storage.get('rubezh-return')).token, original.token);
  await vm.runInContext("send('state',readSession('rubezh-return'))", browser);
  assert.equal(vm.runInContext('room.you', browser), originalId);
  assert.equal(storage.has('rubezh-return'), false);
  assert.equal(JSON.parse(storage.get('rubezh-session')).token, original.token);
});

test('Спецвозможности скрыты, одноразовые и изменяют игровое состояние', () => {
  const created = act({ action: 'create', name: 'Ведущий' });
  const code = created.room.code;
  const joined = act({ action: 'join', code, name: 'Друг' });
  const call = (p, action, extra = {}) => act({ code, token: p.token, action, ...extra }).room;
  call(created, 'addBot');
  const state = call(created, 'start', { capacity: 1 });
  const me = state.players.find(p => p.id === state.you);
  assert.equal(me.abilities.length, 2);
  assert.notEqual(me.abilities[0].id, me.abilities[1].id);
  assert.equal(state.players.find(p => p.id === joined.room.you).abilities.length, 0);
  assert.equal(state.scenario.threat, undefined);
  assert.equal(state.scenario.objective, undefined);
  const card = me.abilities.find(a => a.target !== 'eliminated');
  const target = joined.room.you;
  assert.throws(() => call(created, 'ability', { id: 'invalid-card', target }), /недоступна/);
  const after = call(created, 'ability', { id: card.id, target });
  assert.equal(after.players.find(p => p.id === after.you).abilities.find(a => a.id === card.id).used, true);
  assert.equal(call(joined, 'state').players.find(p => p.id === me.id).abilities[0].id, card.id);
  assert.throws(() => call(created, 'ability', { id: card.id, target }), /недоступна/);
});

test('Ведущий управляет таймером, карточками, сценарием, голосованием и статусом комнаты', () => {
  const created = act({ action: 'create', name: 'Ведущий' });
  const code = created.room.code;
  const joined = act({ action: 'join', code, name: 'Друг' });
  const call = (p, action, extra = {}) => act({ code, token: p.token, action, ...extra }).room;
  call(created, 'addBot');
  const started = call(created, 'start', { capacity: 1 });
  assert.throws(() => call(joined, 'hostScenario'), /ведущему/);
  assert.throws(() => call(created, 'reveal', { key: 'age' }), /профессию/);
  assert.notEqual(call(created, 'hostScenario').scenario.title, started.scenario.title);
  assert.ok(call(created, 'hostTimer', { seconds: 30 }).timerEndsAt > Date.now());
  const before = call(joined, 'state').players.find(p => p.id === joined.room.you).cards.job;
  call(created, 'hostReroll', { target: joined.room.you, key: 'job' });
  assert.notEqual(call(joined, 'state').players.find(p => p.id === joined.room.you).cards.job, before);
  call(created, 'reveal', { key: 'job' });
  call(joined, 'reveal', { key: 'job' });
  call(created, 'voteStart');
  const result = call(created, 'hostFinishVote');
  assert.equal(result.phase, 'result');
  const eliminated = result.players.find(p => !p.alive);
  assert.equal(call(created, 'hostRevive', { target: eliminated.id }).players.find(p => p.id === eliminated.id).alive, true);
  assert.equal(call(created, 'hostTransfer', { target: joined.room.you }).host, joined.room.you);
  assert.throws(() => call(created, 'hostRestart'), /ведущему/);
  assert.equal(call(joined, 'hostRestart').round, 1);
  assert.equal(act({ action: 'hostClose', code, token: joined.token }).closed, true);
  assert.throws(() => call(created, 'state'), /не найдена/);
});
