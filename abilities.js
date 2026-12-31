const abilities = [
  { id: 'repair-health', title: 'Медицинский резерв', description: 'Замените состояние здоровья выбранного участника на новое случайное.', action: 'reroll', key: 'health', target: 'player' },
  { id: 'new-job', title: 'Переобучение', description: 'Выбранный участник получает новую случайную профессию.', action: 'reroll', key: 'job', target: 'player' },
  { id: 'new-hobby', title: 'Новый интерес', description: 'Замените увлечение одного участника случайным.', action: 'reroll', key: 'hobby', target: 'player' },
  { id: 'new-fear', title: 'Переломный момент', description: 'Выбранный участник получает новый случайный страх.', action: 'reroll', key: 'fear', target: 'player' },
  { id: 'new-bag', title: 'Найденный тайник', description: 'Перегенерируйте содержимое рюкзака выбранного участника.', action: 'reroll', key: 'bag', target: 'player' },
  { id: 'new-fact', title: 'Неизвестное прошлое', description: 'Замените особый факт одного участника.', action: 'reroll', key: 'fact', target: 'player' },
  { id: 'trade-job', title: 'Смена ролей', description: 'Поменяйтесь профессиями с другим участником.', action: 'swap', key: 'job', target: 'other' },
  { id: 'trade-bag', title: 'Обмен припасами', description: 'Поменяйтесь рюкзаками со всеми их предметами с другим участником.', action: 'swap', key: 'bag', target: 'other' },
  { id: 'trade-hobby', title: 'Обмен опытом', description: 'Поменяйтесь увлечениями с другим участником.', action: 'swap', key: 'hobby', target: 'other' },
  { id: 'all-jobs', title: 'Перераспределение навыков', description: 'Все оставшиеся участники получают новые случайные профессии.', action: 'all', key: 'job', target: 'none' },
  { id: 'all-bags', title: 'Общий склад', description: 'Все оставшиеся участники получают новое содержимое рюкзаков.', action: 'all', key: 'bag', target: 'none' },
  { id: 'new-scenario', title: 'Новые данные', description: 'Поступает другое сообщение о происходящей катастрофе.', action: 'scenario', target: 'none' },
  { id: 'new-shelter', title: 'Запасной объект', description: 'Найдено альтернативное убежище с другими запасами и оборудованием.', action: 'shelter', target: 'none' },
  { id: 'extra-place', title: 'Запасная койка', description: 'Вместимость убежища увеличивается на одно место. Если мест уже хватает, партия заканчивается.', action: 'capacity', target: 'none' },
  { id: 'guard', title: 'Гарантия безопасности', description: 'Защитите одного участника от исключения в ближайшем голосовании. Одновременно действует одна защита.', action: 'shield', target: 'player' },
  { id: 'return', title: 'Второй шанс', description: 'Верните одного исключённого участника в группу до начала следующего раунда или во время обсуждения.', action: 'revive', target: 'eliminated' },
  { id: 'disclose', title: 'Открытые сведения', description: 'Откройте одну случайную скрытую характеристику выбранного участника.', action: 'disclose', target: 'player' },
  { id: 'new-body', title: 'Новый физический потенциал', description: 'Перегенерируйте телосложение и игровые физические показатели одного участника.', action: 'reroll', key: 'body', target: 'player' },
  { id: 'new-trait', title: 'Переосмысление', description: 'Выбранный участник получает новую черту характера.', action: 'reroll', key: 'trait', target: 'player' },
  { id: 'new-inventory', title: 'Последний эвакуационный груз', description: 'Выбранный участник получает новый крупный предмет.', action: 'reroll', key: 'inventory', target: 'player' },
  { id: 'trade-inventory', title: 'Обмен оборудованием', description: 'Поменяйтесь крупными предметами с другим участником.', action: 'swap', key: 'inventory', target: 'other' },
  { id: 'trade-trait', title: 'Перемена привычек', description: 'Поменяйтесь чертами характера с другим участником.', action: 'swap', key: 'trait', target: 'other' }
];

module.exports = { abilities };
