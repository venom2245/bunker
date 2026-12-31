const { domainsFor } = require('./balance');

const skills = {
  medicine: { id: 'profession-care', title: 'Профессиональная помощь', type: 'active', target: 'player', effect: 'health', description: 'Один раз уменьшите игровую степень тяжести подходящего состояния здоровья выбранного участника.' },
  food: { id: 'profession-food', title: 'Дополнительный продовольственный резерв', type: 'active', target: 'none', effect: 'food', description: 'Один раз добавьте к запасам бункера ящик сухих продовольственных пайков.' },
  engineering: { id: 'profession-engineering', title: 'Техническая наладка', type: 'active', target: 'none', effect: 'equipment', description: 'Один раз добавьте набор ремонтных инструментов и запасных деталей к оборудованию убежища.' },
  research: { id: 'profession-research', title: 'Внимательное наблюдение', type: 'active', target: 'player', effect: 'disclose', description: 'Один раз раскройте случайную скрытую характеристику выбранного участника.' },
  defense: { id: 'profession-defense', title: 'Поддержка группы', type: 'active', target: 'player', effect: 'shield', description: 'Один раз защитите выбранного участника от исключения при ближайшем голосовании.' },
  communication: { id: 'profession-communication', title: 'Профессиональное оснащение', type: 'passive', target: 'none', item: 'Карманная рация', description: 'При раскрытии профессии в ваш рюкзак автоматически добавляется карманная рация.' },
  water: { id: 'profession-water', title: 'Запас водного хозяйства', type: 'passive', target: 'none', item: 'Фильтр для воды', description: 'При раскрытии профессии в ваш рюкзак автоматически добавляется фильтр для воды.' },
  environment: { id: 'profession-environment', title: 'Полевой набор', type: 'passive', target: 'none', item: 'Компас', description: 'При раскрытии профессии в ваш рюкзак автоматически добавляется компас.' },
  mobility: { id: 'profession-mobility', title: 'Маршрутный комплект', type: 'passive', target: 'none', item: 'Атлас местности', description: 'При раскрытии профессии в ваш рюкзак автоматически добавляется атлас местности.' },
  community: { id: 'profession-community', title: 'Материалы для группы', type: 'passive', target: 'none', item: 'Колода карт', description: 'При раскрытии профессии в ваш рюкзак автоматически добавляется колода карт для досуга.' },
  shelter: { id: 'profession-shelter', title: 'Ремонтный комплект', type: 'passive', target: 'none', item: 'Мультитул', description: 'При раскрытии профессии в ваш рюкзак автоматически добавляется мультитул.' },
  default: { id: 'profession-default', title: 'Рабочие принадлежности', type: 'passive', target: 'none', item: 'Карманный блокнот', description: 'При раскрытии профессии в ваш рюкзак автоматически добавляется блокнот.' }
};

function professionSkill(job, detail) {
  if (['Дилетант', 'Стажёр'].includes(detail.level)) return null;
  const domains = domainsFor(job);
  const key = Object.keys(skills).find(domain => domains.includes(domain)) || 'default';
  return skills[key];
}

module.exports = { professionSkill };
