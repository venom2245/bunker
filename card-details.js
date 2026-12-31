const { randomInt } = require('node:crypto');
const { fields } = require('./content');
const { bodies, traits, relations } = require('./character-content');

const professionLevels = [
  { name: 'Дилетант', minMonths: 1, maxMonths: 2, description: 'Только знакомится с профессией и её основными задачами.' },
  { name: 'Стажёр', minMonths: 3, maxMonths: 11, description: 'Осваивает практические задачи под руководством более опытных коллег.' },
  { name: 'Любитель', minMonths: 12, maxMonths: 23, description: 'Накопил начальный практический опыт и способен справляться с простыми задачами.' },
  { name: 'Специалист', minMonths: 24, maxMonths: 59, description: 'Самостоятельно выполняет обычные профессиональные задачи.' },
  { name: 'Профессионал', minMonths: 60, maxMonths: 119, description: 'Обладает устойчивым опытом и способен решать сложные рабочие задачи.' },
  { name: 'Эксперт', minMonths: 120, maxMonths: 420, description: 'Многолетний опыт, глубокое понимание профессии и способность передавать знания.' },
];

const hobbyLevels = [
  { name: 'Новичок', minMonths: 1, maxMonths: 2 },
  { name: 'Любитель', minMonths: 3, maxMonths: 11 },
  { name: 'Опытный', minMonths: 12, maxMonths: 23 },
  { name: 'Продвинутый', minMonths: 24, maxMonths: 59 },
  { name: 'Мастер', minMonths: 60, maxMonths: 420 },
];

const healthSeverities = [
  { name: 'Лёгкая', code: 'mild', description: 'Состояние оказывает небольшое влияние на повседневную жизнь персонажа.' },
  { name: 'Средняя', code: 'moderate', description: 'Состояние заметно влияет на самочувствие и часть привычных занятий.' },
  { name: 'Тяжёлая', code: 'severe', description: 'Состояние существенно влияет на самочувствие и требует повышенного внимания.' },
  { name: 'Критическая', code: 'critical', description: 'По сюжету персонаж находится в крайне тяжёлом состоянии и нуждается в срочной медицинской помощи.' },
];

const maxExperience = (age, beginning = 16) => Math.max(1, (parseInt(age, 10) - beginning) * 12);
const availableLevels = age => professionLevels.filter(level => level.minMonths <= maxExperience(age));
const pick = values => values[randomInt(values.length)];
const integer = ([min, max]) => randomInt(min, max + 1);
const makeExperience = (level, age, beginning = 16) => {
  const months = randomInt(level.minMonths, Math.min(level.maxMonths, maxExperience(age, beginning)) + 1);
  return { level: level.name, months, years: Math.floor(months / 12), description: level.description || 'Опыт практики в выбранном увлечении.' };
};

function jobDetail(age, levelName = null) {
  const choices = availableLevels(age);
  const level = levelName ? choices.find(item => item.name === levelName) : pick(choices);
  if (!level) return null;
  return makeExperience(level, age);
}

function keepJobDetail(detail, age) {
  return detail.months <= maxExperience(age) ? detail : jobDetail(age);
}

function hobbyDetail(age, levelName = null) {
  const choices = hobbyLevels.filter(level => level.minMonths <= maxExperience(age, 10));
  const level = levelName ? choices.find(item => item.name === levelName) : pick(choices);
  return level ? makeExperience(level, age, 10) : null;
}

function keepHobbyDetail(detail, age) {
  return detail.months <= maxExperience(age, 10) ? detail : hobbyDetail(age);
}

function ageDetail(age, gender = pick(['Мужской', 'Женский'])) {
  const years = parseInt(age, 10);
  return { gender, group: years < 35 ? 'Молодой' : years < 60 ? 'Взрослый' : 'Пожилой', familyChoice: pick(['Готов обсуждать родительство в будущем', 'Не планирует иметь детей (чайлдфри)', 'Пока не определился с планами на детей']) };
}

function bodyDetail(value) {
  const body = bodies[value];
  const height = randomInt(150, 196);
  const weight = Math.round(integer(body.build) * (height / 100) ** 2);
  return { height, weight, strength: integer(body.strength), endurance: integer(body.endurance), agility: integer(body.agility), supplies: integer(body.supplies) };
}

function traitDetail(value) {
  const trait = traits.find(t => t.name === value);
  return { group: trait.group };
}

function fearDetail(value) {
  if (value === 'Нет выраженных фобий') return { intensity: 'Не выражена', code: 'none' };
  return pick([{ intensity: 'Умеренная', code: 'moderate' }, { intensity: 'Выраженная', code: 'marked' }, { intensity: 'Сильная', code: 'strong' }]);
}

function bagDetail(value, additional = null) {
  const other = additional || pick(fields.bag.filter(item => item !== value));
  return { items: [value, other] };
}

function factDetail(value, participants, ownerId) {
  if (!Object.hasOwn(relations, value)) return null;
  const others = participants.filter(p => p.id !== ownerId);
  if (!others.length) return null;
  const target = pick(others);
  return { targetId: target.id, targetName: target.name, description: 'Связь действует как повод для отыгрыша и обсуждения.' };
}

// Это игровые степени тяжести конкретной вымышленной ситуации, не медицинская шкала.
// Выздоровление, ремиссия и особенности, не являющиеся болезнями, не получают случайное обострение.
const noSeverity = /^(Здоров|Хорошая физическая форма|Нет известных|Носит слуховой аппарат|Протез |Пользуется |Ампутация |Зубной протез|Посттравматические рубцы|СДВГ$|Дислексия$|Аутизм$|Заикание$|Перенесённ|Нуждается в регулярной замене очков|Сросшийся|Контузия в прошлом)|в ремиссии|под наблюдением|под контролем|в анамнезе|без остаточных нарушений|полностью восстановился|на назначенной терапии/iu;
const criticalEligible = /^(Артериальная гипертензия|Сахарный диабет|Гипотиреоз|Гипертиреоз|Аллергия на орехи|Железодефицитная анемия|Мочекаменная болезнь)/iu;
const mildOnly = /^(Незначительное снижение зрения|Небольшое ограничение подвижности шеи|Дальтонизм|Катаракта на ранней стадии|Бронхиальная астма лёгкой степени|Синусовая аритмия)/iu;
const moderateOnly = /^(Бронхиальная астма средней тяжести)/iu;
const mildModerate = /^(Близорукость|Дальнозоркость|Астигматизм|Сухость глаз|Снижение слуха|Шум в ушах|Плоскостопие|Гипергидроз|Кинетоз|Старая травма|Старая спортивная травма|Снижена подвижность|Повышенная чувствительность к солнцу|Чувствительность к громким звукам|Лёгк|Непереносимость лактозы|Сезонная аллергия|Аллергия на пыль|Аллергия на шерсть|Головная боль напряжения|Синдром беспокойных ног|Кариес|Воспаление дёсен|Экзема кистей|Восстанавливается после растяжения|Хроническое воспаление сухожилий|Частые мышечные спазмы|Снижена чувствительность)/iu;

function severityOptions(value) {
  if (noSeverity.test(value)) return [];
  if (mildOnly.test(value)) return [healthSeverities[0]];
  if (moderateOnly.test(value)) return [healthSeverities[1]];
  if (mildModerate.test(value)) return healthSeverities.slice(0, 2);
  return criticalEligible.test(value) ? healthSeverities : healthSeverities.slice(0, 3);
}

function healthDetail(value, severityCode = null) {
  const choices = severityOptions(value);
  const category = healthCategory(value);
  if (severityCode) {
    const selected = choices.find(item => item.code === severityCode);
    return selected ? { severity: selected.name, code: selected.code, description: selected.description, category } : null;
  }
  if (!choices.length) return { severity: null, code: 'none', description: 'Для указанного состояния степень тяжести не назначается.', category };
  // Критические состояния редки: лёгкие и средние встречаются чаще.
  const weights = { mild: 6, moderate: 4, severe: 2, critical: 1 };
  const selected = pick(choices.flatMap(item => Array.from({ length: weights[item.code] }, () => item)));
  return { severity: selected.name, code: selected.code, description: selected.description, category };
}

function healthCategory(value) {
  if (/^(Здоров|Хорошая физическая форма|Нет известных)/iu.test(value)) return 'Здоров';
  if (/грипп|вирусн|COVID|гепатит|ВИЧ|герпес|бактериальн|инфекци|пневмони/iu.test(value)) return 'Инфекционное состояние';
  if (/тревожн|паническ|компульсивн|депрессивн|ПТСР/iu.test(value)) return 'Психическое здоровье';
  if (/СДВГ|Дислексия|Аутизм|Заикание/iu.test(value)) return 'Особенность нейроразвития или речи';
  if (/зрени|зоркость|астигматизм|дальтонизм|катаракт|глауком|слух|травм|перелом|протез|ампутац|тростью|коляской|сросш|подвижност|сколиоз|плоскостоп|рубц|запяст|чувствительност/iu.test(value)) return 'Физическое состояние или ограничение';
  return 'Неинфекционное состояние';
}

function cardDetails(cards) {
  return { job: jobDetail(cards.age), health: healthDetail(cards.health), age: ageDetail(cards.age), hobby: hobbyDetail(cards.age), body: bodyDetail(cards.body), trait: traitDetail(cards.trait), fear: fearDetail(cards.fear), bag: bagDetail(cards.bag) };
}

module.exports = { professionLevels, hobbyLevels, healthSeverities, jobDetail, keepJobDetail, hobbyDetail, keepHobbyDetail, healthDetail, ageDetail, bodyDetail, traitDetail, fearDetail, bagDetail, factDetail, cardDetails, severityOptions, availableLevels };
