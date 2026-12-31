const { randomInt } = require('node:crypto');
const { fields } = require('./content');
const { jobDetail, hobbyDetail, healthDetail, severityOptions, ageDetail, bodyDetail, traitDetail, fearDetail, bagDetail } = require('./card-details');
const { traits } = require('./character-content');

// Эти веса описывают игровые условия, а не объективную ценность людей.
const tiers = [
  { id: 'awful', label: 'Ужасная', chance: 2, positive: [0, 1], weak: [4, 5] },
  { id: 'bad', label: 'Плохая', chance: 18, positive: [1, 2], weak: [3, 4] },
  { id: 'average', label: 'Средняя', chance: 60, positive: [2, 3], weak: [2, 2] },
  { id: 'good', label: 'Хорошая', chance: 18, positive: [3, 4], weak: [1, 1] },
  { id: 'excellent', label: 'Очень удачная', chance: 2, positive: [4, 5], weak: [0, 1] }
];

const domainPatterns = {
  food: /агроном|фермер|пчеловод|садов|растени|овощ|полевод|грибовод|ботани|зоотехник|ветеринар|птицевод|коневод|виноградар|рыбак|рыбалк|ихтиолог|семена|семенн|грунт|гидропони|рассад|посев|урожа|огород|пекар|пек[ая]|хлеб|кулинари|повар|сыровар|пищев|продукт|ед[аы]|консерв|сушк[ау] фрукт|дрожж|круп|рис[а ]|греч|масл[ао]|м[её]д|шоколад|термос|котелок|сковород|корм|молок|ферментац|соль|специ|сухар|кухн|банок|бобов|питомник/iu,
  water: /гидролог|океанолог|водоснабж|водопровод|сантехник|очистн|насос|фильтр|канистр|[её]мкост.*вод|вод[аыуе]|рыб|плаван|водо[лёе]з|аквариум|шланг|воду|ополаскив/iu,
  medicine: /врач|фельдшер|хирург|терапевт|педиатр|кардиолог|невролог|пульмонолог|дерматолог|офтальмолог|стоматолог|ортопед|травматолог|психиатр|психолог|психотерапевт|эпидемиолог|инфекционист|анестезиолог|медицин|акушер|фармацевт|ветеринар|реабилитолог|физиотерапевт|диетолог|санитар|сурдолог|парамедик|медик|аптечк|перевяз|бинт|антисеп|термометр медицин|первой помощ|анатоми|гигиен|мыло|зубн|респиратор|маск[ау] для личн|ухаживал|ухаживать за пожил/iu,
  engineering: /инженер|энергетик|электр|электрон|механик|механическ|техник|энерг|генератор|аккумулятор|батаре|пайк|паяльник|радиомеханик|мультиметр|предохранител|дрел|тиск|станк|токар|фрезеровщ|сварщ|слесар|технолог|металлург|кузнец|ремонт|станц|инструмент|отв[её]рт|пассатиж|ключей|разводной ключ|кабел|изолент|молоток|ножовк|шиномонтаж|холодильн|лифт|робот|3d-печать|черт[её]ж|схем|точилк|ручной насос|пауэрбанк|солнечн.*панел/iu,
  shelter: /строител|архитектор|проектировщ|плотник|столяр|каменщик|бетонщик|кровельщ|маляр|штукатур|облицовщ|шахт[её]р|горняк|бурильщ|вентиляц|тепло|котельн|электр|сантехник|спальн|термопокры|плед|одежд|сапог|перчатк|брезент|вер[её]вк|сетк|фонар|ламп|вентилятор|огнетуш|над[её]жн|гигиен|перепл[её]т|шить|швея|портной|вязани|ткач|кожев|столяр|мебел|дачу|строй|подвод|тесном помещении|ремонт одежд|ремонт помещ|ремонт мебели|ремонт сооруж|крепеж|уровень|рулетк|лопатк|кошени/iu,
  mobility: /водител|таксист|машинист|тракторист|комбайн|пилот|диспетчер|моряк|судн|штурман|лоцман|портов|водолаз|спасател|спортивн|плавани|туризм|поход|бег|атлетик|альпинизм|скалолаз|спелеологи|лыж|велосипед|велотуризм|маршрут|переход|пеш|компас|бинокл|карта|картограф|атлас|ориентир|рюкзак|тёпл|сапог|защитн.*очк|перчатк|фонар|спальн меш|вер[её]вк|узлов/iu,
  communication: /связ|радио|диспетчер|логист|картограф|перевод|лингвист|язык|азбук.*морзе|жестов|инженер связи|оператор дрона|раци|радиопри[её]мник|радиостанц|сервер|сетев|системный админ|программист|баз данных|тестировщ|информац|блокнот|карандаш|бумаг|словар|журнал|карта|компас|записк|дневник|журналист|техническ.*поддерж|подкаст|письменн|копии записей|уч[её]т|сортировать|маркировать/iu,
  research: /генетик|микробиолог|биохимик|ботаник|зоолог|энтомолог|орнитолог|ихтиолог|миколог|эколог|гидролог|океанолог|геолог|геодезист|сейсмолог|метеоролог|климатолог|астроном|физик|химик|математик|статистик|антрополог|археолог|биологи|лаборант|аналитик|исследован|научн|астро|минерал|палеонтологи|наблюдени|метеостанц|микроскоп|лупа|термометр|атлас|учебник|измер|метролог|весы|журнал наблюдени|анатоми|анализ|черт[её]ж|распозна[её]|различает/iu,
  community: /учител|преподавател|воспитател|няня|социальный работник|психолог|психотерапевт|социолог|менеджер|логист|экономист|бухгалтер|кладовщик|товаровед|юрист|дипломат|администратор|делопроизводител|секретарь|организац|волонт[её]р|режисс[её]р|аниматор|библиотекар|архивист|коллектив|спор[ыа]|настроени|общени|досуг|игр[ыа]|книга сказок|карты$|шахмат|кроссворд|музык|гитар|фортепиан|гармоник|театр|пени|танц|фокус|социальн|команд|групп|обуча|детей|распределять|бюджет|уч[её]т|планир|память|запасами дома|складской|распределять продукты/iu,
  defense: /спасател|пожарн|полицей|следовател|криминалист|охранник|пограничник|военн|кинолог|инкассатор|безопасност|ориентир|бокс|самб[оа]|дзюдо|карате|фехтован|айкидо|тренер|единоборств|выживани|сигнал|раци|бинокл|фонар|огнетуш|датчик|защитн|перчатк|поисков|спокойств|сдерживать эмоц|координац|опыт работы в тесном/iu,
  environment: /эколог|ботаник|зоолог|энтомолог|орнитолог|ихтиолог|миколог|гидролог|океанолог|геолог|метеоролог|климатолог|агроном|лесник|лесничий|садовник|рыбак|пчеловод|ветеринар|геодезист|растени|гриб|минерал|насеком|птиц|животн|погоды|метеостанц|почв|грунт|компас|атлас|семен|термометр|гербари|природн|ориентир|поход|выживани|герметичн|защитн|воздух|фильтр|респиратор/iu
};

const fearPatterns = {
  cold: /холода|снега|метели/iu,
  water: /вод[аы]|глубин|утонуть|наводнен|мостов/iu,
  fire: /огон|огня|дыма|пирофоби/iu,
  air: /удушья|плесени|заражения|туман|дыма/iu,
  disease: /заражения|болезни|кров[ьи]|медицинск|укол|игл|рвот|труп|м[её]ртвых тел/iu,
  dark: /темнот|выключенного света|ночных кошмаров|внезапной тишины/iu,
  enclosed: /замкнут|подземел|туннел|лифт|узких проходов|удушья/iu,
  height: /высот|падени|мостов|лестниц/iu,
  animals: /животн|паук|зме|собак|кошек|птиц|насеком|пч[её]л|ос |мыш|крыс|летучих|рыбы|червей|скорпион|лягушек/iu,
  noise: /громк|сирен|хлопк|непредсказуемых звуков|гроз/iu,
  machines: /механизм|поезд|автомоб|полет|пол[её]т|лифтов/iu,
  uncertainty: /одиночест|толп|потер[яи] ориентир|смерти|открытых пространств|незнакомой еды|открытого космоса|незнакомых групп/iu
};

// Указаны ведущие игровые домены и условия, при которых конкретные страхи становятся особенно неудобными.
const profiles = {
  'Великая зима': ['shelter engineering food', 'cold air dark'],
  'Тихая буря': ['engineering communication water', 'machines dark uncertainty'],
  'Зелёная тишина': ['food research environment', 'disease air uncertainty'],
  'День без прилива': ['water mobility shelter', 'water height uncertainty'],
  'Чёрное небо': ['shelter food research', 'dark air fire'],
  'Последний дождь': ['water food engineering', 'fire air uncertainty'],
  'Красный горизонт': ['defense shelter water', 'fire air noise'],
  'Пустые улицы': ['medicine research community', 'disease uncertainty enclosed'],
  'Разлом': ['shelter engineering mobility', 'height enclosed noise'],
  'Нулевая сеть': ['communication engineering community', 'machines uncertainty dark'],
  'Мёртвые реки': ['water medicine research', 'water disease air'],
  'Долгая ночь': ['shelter food engineering', 'dark cold enclosed'],
  'Песчаный век': ['environment food shelter', 'air uncertainty fire'],
  'Разорванный мир': ['community defense medicine', 'noise disease uncertainty'],
  'Затопленный материк': ['water mobility shelter', 'water height cold'],
  'Океан, который замолчал': ['food water environment', 'water disease animals'],
  'День неподвижного ветра': ['shelter engineering medicine', 'air fire enclosed'],
  'Ледяной дождь': ['shelter engineering mobility', 'cold height noise'],
  'Зеркальная пустошь': ['water food environment', 'air water uncertainty'],
  'Седьмой час утра': ['food community mobility', 'uncertainty disease dark'],
  'Пепельный рассвет': ['medicine shelter defense', 'fire air disease'],
  'Наследники пустых ульев': ['food environment research', 'animals uncertainty disease'],
  'Пурпурные сумерки': ['research shelter medicine', 'fire enclosed dark'],
  'Город под землёй': ['shelter mobility research', 'enclosed height water'],
  'Холодный полдень': ['shelter engineering food', 'cold fire uncertainty'],
  'Ниже уровня моря': ['water engineering mobility', 'water enclosed height'],
  'Последний сезон зерна': ['food environment community', 'uncertainty disease animals'],
  'Пять оборванных проводов': ['communication engineering mobility', 'machines dark uncertainty'],
  'Каменная река': ['mobility shelter research', 'height enclosed noise'],
  'Небо из соли': ['engineering water shelter', 'air water machines'],
  'Пропавшие часы': ['communication mobility engineering', 'uncertainty machines height'],
  'Девятый прилив': ['water mobility engineering', 'water noise height'],
  'Сезон ржавчины': ['engineering shelter research', 'machines enclosed fire'],
  'Чёрная вода из крана': ['water medicine engineering', 'water disease air'],
  'Острова без почты': ['food mobility communication', 'water uncertainty enclosed'],
  'Остановившиеся заводы': ['engineering community shelter', 'machines uncertainty dark'],
  'Слепая гавань': ['mobility communication research', 'air water uncertainty'],
  'Спящие сады': ['food environment research', 'cold animals uncertainty'],
  'Гул под ногами': ['shelter engineering research', 'noise enclosed height'],
  'Пустые холодильники': ['engineering food medicine', 'disease uncertainty fire'],
  'Лес на границе города': ['environment food mobility', 'animals enclosed uncertainty'],
  'Снег на полях': ['food shelter mobility', 'cold height noise'],
  'Второй полюс': ['environment research food', 'cold water uncertainty'],
  'Незваные гости': ['research medicine environment', 'animals disease uncertainty'],
  'Потерянная весна': ['food environment research', 'disease animals uncertainty'],
  'Последние живые': ['medicine defense shelter', 'disease noise enclosed'],
  'Город, который слушает': ['defense communication shelter', 'noise enclosed dark'],
  'Орбитальная осада': ['communication defense engineering', 'uncertainty machines noise'],
  'Чужие под кожей': ['medicine research community', 'disease animals uncertainty'],
  'Стальной рассвет': ['engineering shelter communication', 'machines noise enclosed'],
  'Серебряная пыль': ['research shelter engineering', 'air machines disease'],
  'Мир за трещиной': ['research mobility defense', 'animals uncertainty height'],
  'Ночной охотник': ['shelter defense communication', 'dark animals noise'],
  'Покинутый горизонт': ['mobility communication engineering', 'height uncertainty machines'],
  'Зов глубин': ['water mobility research', 'water animals dark'],
  'Тринадцатый час': ['research communication community', 'uncertainty dark noise'],
  'Стеклянный лес': ['environment shelter research', 'height enclosed animals'],
  'Забытые имена': ['medicine community communication', 'uncertainty disease dark'],
  'Небо на расстоянии руки': ['shelter water engineering', 'height water uncertainty'],
  'Последний сон': ['medicine research community', 'dark uncertainty disease'],
  'Тени без хозяев': ['shelter research defense', 'dark enclosed uncertainty'],
  'Город титанов': ['defense mobility shelter', 'animals noise height'],
  'Мир без металла': ['engineering shelter research', 'machines enclosed fire'],
  'Хроника двойников': ['medicine community research', 'disease uncertainty enclosed'],
  'Точка невозврата': ['communication engineering food', 'uncertainty enclosed dark']
};

const scoredKeys = ['body', 'trait', 'job', 'health', 'fear', 'hobby', 'inventory', 'bag', 'fact'];
const pick = array => array[randomInt(array.length)];
const random = () => randomInt(1_000_000) / 1_000_000;
const clamp = value => Math.max(-2, Math.min(2, value));

function profileFor(scenario) {
  const pair = profiles[scenario.title];
  if (!pair) throw new Error(`Missing balance profile: ${scenario.title}`);
  return { domains: pair[0].split(' '), fears: pair[1].split(' ') };
}

function matches(patterns, value, keys) {
  return keys.some(key => patterns[key].test(value));
}

function scoreCard(key, value, detail, profile) {
  if (key === 'age') return 0;
  if (key === 'body') {
    if (profile.domains.includes('food') && detail.supplies >= 4) return -1;
    if (profile.domains.some(domain => ['defense', 'mobility', 'shelter'].includes(domain))) {
      const sum = detail.strength + detail.endurance + detail.agility;
      return sum >= 11 ? 2 : sum <= 7 ? -1 : 0;
    }
    return detail.supplies <= 2 && profile.domains.includes('food') ? 1 : detail.endurance >= 4 ? 1 : detail.endurance <= 2 ? -1 : 0;
  }
  if (key === 'trait') {
    const trait = traits.find(item => item.name === value);
    const tags = [...profile.domains, ...profile.fears];
    const positive = trait.useful.some(domain => tags.includes(domain));
    const weak = trait.difficult.some(domain => tags.includes(domain));
    return positive === weak ? 0 : positive ? 2 : -1;
  }
  if (key === 'health') {
    if (/^(Здоров|Хорошая физическая форма|Нет известных)/iu.test(value)) return 1;
    const severity = { none: 0, mild: 0, moderate: -1, severe: -2, critical: -2 }[detail.code];
    const relevant = (profile.fears.includes('air') && /астм|бронх|ринит|синусит|пыль|пыльц|дых/iu.test(value)) ||
      (profile.fears.includes('cold') && /холода|сухость глаз/iu.test(value)) ||
      (profile.fears.includes('noise') && /слух|громким звукам|шум в ушах/iu.test(value)) ||
      (profile.domains.includes('mobility') && /боли в спине|боли в коленях|растяжени|спазм|травма колена|головокружени/iu.test(value)) ||
      (profile.domains.includes('food') && /целиакия|диабет|непереносимость|аллергия на орехи/iu.test(value));
    return clamp(severity - (relevant && detail.code !== 'none' ? 1 : 0));
  }
  if (key === 'fear') {
    if (value === 'Нет выраженных фобий') return 1;
    return matches(fearPatterns, value, [...profile.fears, 'enclosed']) ? detail?.code === 'moderate' ? -1 : -2 : 0;
  }
  if (key === 'bag' && detail?.items) return Math.max(...detail.items.map(item => scoreCard('bag', item, null, profile)));
  const relevant = matches(domainPatterns, value, profile.domains);
  const general = matches(domainPatterns, value, Object.keys(domainPatterns));
  if (key === 'job') {
    if (relevant) return ['Дилетант', 'Стажёр'].includes(detail.level) ? 0 : detail.years >= 2 ? 2 : 1;
    return general && detail.years >= 2 ? 0 : -1;
  }
  if (key === 'hobby' && relevant) return detail?.level === 'Новичок' ? 0 : (detail?.years || 0) >= 2 ? 2 : 1;
  if (key === 'fact' && /плохо|теряется|часто опаздывает|с трудом|трудно переносит|быстро уста[её]т|не любит неопредел[её]нность|нуждается в привычном/iu.test(value)) return -1;
  return relevant ? 2 : general ? 0 : -1;
}

function shuffled(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawTiers(count) {
  // Стратифицированная раздача: каждый игрок имеет те же предельные шансы,
  // но вся комната не получает случайно один сплошной уровень качества.
  let cumulative = 0;
  const bounds = tiers.map(tier => ({ tier, upper: (cumulative += tier.chance) / 100 }));
  return shuffled(Array.from({ length: count }, (_, i) => {
    const quantile = (i + random()) / count;
    return bounds.find(bound => quantile < bound.upper).tier;
  }));
}

function band(score) { return score > 0 ? 'positive' : score < 0 ? 'weak' : 'neutral'; }

function buildPools(profile, age, occupiedJobs = new Set()) {
  return Object.fromEntries(scoredKeys.map(key => {
    const buckets = { positive: [], neutral: [], weak: [] };
    for (const value of fields[key]) {
      if (key === 'job' && occupiedJobs.has(value)) continue;
      const options = key === 'health' ? severityOptions(value).map(level => healthDetail(value, level.code)) : [];
      const detailsByKey = { job: () => jobDetail(age), hobby: () => hobbyDetail(age), body: () => bodyDetail(value), trait: () => traitDetail(value), fear: () => fearDetail(value) };
      const candidates = key === 'health' ? (options.length ? options : [healthDetail(value)]) : [detailsByKey[key]?.() || null];
      for (const detail of candidates) {
        const score = scoreCard(key, value, detail, profile);
        buckets[band(score)].push({ value, detail, score });
      }
    }
    return [key, buckets];
  }));
}

function weightedPick(items, weight) {
  let total = items.reduce((sum, item) => sum + weight(item), 0);
  let roll = random() * total;
  for (const item of items) { roll -= weight(item); if (roll < 0) return item; }
  return items[items.length - 1];
}

function assignments(pools, tier) {
  const results = [];
  function visit(index, selected, good, bad) {
    if (index === scoredKeys.length) {
      const distinctExtreme = tier.id === 'excellent' ? good === 5 || bad === 0 : tier.id === 'awful' ? good === 0 || bad === 5 : true;
      if (distinctExtreme && good >= tier.positive[0] && good <= tier.positive[1] && bad >= tier.weak[0] && bad <= tier.weak[1]) results.push(selected);
      return;
    }
    if (good > tier.positive[1] || bad > tier.weak[1]) return;
    for (const type of ['positive', 'neutral', 'weak']) {
      if (pools[scoredKeys[index]][type].length) visit(index + 1, [...selected, type], good + Number(type === 'positive'), bad + Number(type === 'weak'));
    }
  }
  visit(0, [], 0, 0);
  return results;
}

function generateCharacter(scenario, tier, used = {}) {
  const profile = profileFor(scenario);
  const age = pick(fields.age);
  const pools = buildPools(profile, age, used.job);
  const variants = assignments(pools, tier);
  if (!variants.length) throw new Error(`No balance assignment for ${scenario.title}: ${tier.id}`);
  const selected = weightedPick(variants, types => {
    // Здоровье и фобии реже становятся преимуществами, чтобы сохранялось разнообразие состояний и страхов.
    return types.reduce((weight, type, i) => weight * (['health', 'fear'].includes(scoredKeys[i]) && type === 'positive' ? 0.3 : 1), 1);
  });
  const cards = { age };
  const details = { age: ageDetail(age) };
  const scores = { age: 0 };
  scoredKeys.forEach((key, index) => {
    const group = pools[key][selected[index]];
    const unused = group.filter(item => !used[key]?.has(item.value));
    const item = weightedPick(key === 'job' || unused.length ? unused : group, candidate => {
      if (key === 'health') return { none: 5, mild: 6, moderate: 4, severe: 2, critical: 0.5 }[candidate.detail.code];
      if (key === 'job' && candidate.score > 0) return tier.id === 'excellent' ? candidate.score * 2 : candidate.score;
      return 1;
    });
    cards[key] = item.value;
    if (item.detail) details[key] = item.detail;
    if (key === 'bag') {
      const second = group.filter(candidate => candidate.value !== item.value);
      const companion = second.length ? pick(second) : item;
      details.bag = bagDetail(item.value, companion.value);
      if (companion.value === item.value) details.bag.items = [item.value];
    }
    scores[key] = item.score;
    (used[key] ||= new Set()).add(item.value);
  });
  return { cards, details, tier: tier.id, scores };
}

function dealBalancedCharacters(scenario, count) {
  const used = {};
  return drawTiers(count).map(tier => generateCharacter(scenario, tier, used));
}

const domainsFor = value => Object.keys(domainPatterns).filter(key => domainPatterns[key].test(value));
module.exports = { tiers, profileFor, scoreCard, drawTiers, generateCharacter, dealBalancedCharacters, domainsFor };
