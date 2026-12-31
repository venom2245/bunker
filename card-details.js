const { randomInt } = require('node:crypto');

const professionLevels = [
  { name: 'Дилетант', min: 1, max: 1, description: 'Начальные сведения, почти без самостоятельной практики.' },
  { name: 'Любитель', min: 1, max: 3, description: 'Практиковал в качестве увлечения или эпизодически.' },
  { name: 'Стажёр', min: 1, max: 3, description: 'Освоил базовые задачи и приобретает опыт под руководством.' },
  { name: 'Специалист', min: 3, max: 6, description: 'Самостоятельно выполняет обычные профессиональные задачи.' },
  { name: 'Профессионал', min: 7, max: 12, description: 'Обладает устойчивым опытом и способен решать сложные рабочие задачи.' },
  { name: 'Эксперт', min: 13, max: 35, description: 'Многолетний опыт, глубокое понимание профессии и способность передавать знания.' },
];

const healthSeverities = [
  { name: 'Лёгкая', code: 'mild', description: 'Состояние оказывает небольшое влияние на повседневную жизнь персонажа.' },
  { name: 'Средняя', code: 'moderate', description: 'Состояние заметно влияет на самочувствие и часть привычных занятий.' },
  { name: 'Тяжёлая', code: 'severe', description: 'Состояние существенно влияет на самочувствие и требует повышенного внимания.' },
  { name: 'Критическая', code: 'critical', description: 'По сюжету персонаж находится в крайне тяжёлом состоянии и нуждается в срочной медицинской помощи.' },
];

const maxExperience = age => Math.max(1, parseInt(age, 10) - 16);
const availableLevels = age => professionLevels.filter(level => level.min <= maxExperience(age));
const pick = values => values[randomInt(values.length)];

function jobDetail(age, levelName = null) {
  const choices = availableLevels(age);
  const level = levelName ? choices.find(item => item.name === levelName) : pick(choices);
  if (!level) return null;
  return { level: level.name, years: randomInt(level.min, Math.min(level.max, maxExperience(age)) + 1), description: level.description };
}

function keepJobDetail(detail, age) {
  return detail.years <= maxExperience(age) ? detail : jobDetail(age);
}

// Это игровые степени тяжести конкретной вымышленной ситуации, не медицинская шкала.
// Выздоровление, ремиссия и особенности, не являющиеся болезнями, не получают случайное обострение.
const noSeverity = /^(Здоров|Хорошая физическая форма|Нет известных|Носит слуховой аппарат|Протез |Пользуется |Ампутация |Зубной протез|Посттравматические рубцы|СДВГ$|Дислексия$|Аутизм$|Заикание$|Перенесённ|Нуждается в регулярной замене очков|Сросшийся|Контузия в прошлом)|в ремиссии|под наблюдением|под контролем|в анамнезе|без остаточных нарушений|полностью восстановился/iu;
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
  if (severityCode) {
    const selected = choices.find(item => item.code === severityCode);
    return selected ? { severity: selected.name, code: selected.code, description: selected.description } : null;
  }
  if (!choices.length) return { severity: null, code: 'none', description: 'Для указанного состояния степень тяжести не назначается.' };
  // Критические состояния редки: лёгкие и средние встречаются чаще.
  const weights = { mild: 6, moderate: 4, severe: 2, critical: 1 };
  const selected = pick(choices.flatMap(item => Array.from({ length: weights[item.code] }, () => item)));
  return { severity: selected.name, code: selected.code, description: selected.description };
}

function cardDetails(cards) {
  return { job: jobDetail(cards.age), health: healthDetail(cards.health) };
}

module.exports = { professionLevels, healthSeverities, jobDetail, keepJobDetail, healthDetail, cardDetails, severityOptions, availableLevels };
