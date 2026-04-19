/* global React */

// ----------------------------------------------------------------
// Users (3 predefined, per brief)
// ----------------------------------------------------------------
const USERS = {
  user1: { id: "user1", login: "user1", pass: "demo", name: "Анна Коростелёва", short: "Анна К.",   glyph: "АК", role: "Product Lead · Growth" },
  user2: { id: "user2", login: "user2", pass: "demo", name: "Михаил Дорожкин",  short: "Михаил Д.", glyph: "МД", role: "Head of Operations" },
  user3: { id: "user3", login: "user3", pass: "demo", name: "Екатерина Лисова", short: "Катя Л.",   glyph: "КЛ", role: "Engineering Manager" },
};

// ----------------------------------------------------------------
// Phases of the consultant dialog
// ----------------------------------------------------------------
const PHASES = [
  { id: "context",   label: "Контекст"    },
  { id: "goals",     label: "Цели"        },
  { id: "kr",        label: "KR"          },
  { id: "alignment", label: "Выравнивание"},
  { id: "cadence",   label: "Каденция"    },
  { id: "review",    label: "Ревизия"     },
];

// ----------------------------------------------------------------
// Level & horizon catalogues for "New Contour"
// ----------------------------------------------------------------
const LEVELS = [
  { id: "company", label: "Компания"      },
  { id: "unit",    label: "Бизнес-юнит"   },
  { id: "team",    label: "Команда"       },
  { id: "func",    label: "Функция"       },
  { id: "project", label: "Проект"        },
];
const LEVEL_LABEL = Object.fromEntries(LEVELS.map(l => [l.id, l.label]));

const HORIZONS = [
  { id: "q1-26",   label: "Q1 2026 (тек. квартал)"  },
  { id: "q2-26",   label: "Q2 2026 (след. квартал)" },
  { id: "2026",    label: "2026 (тек. год)"         },
  { id: "custom",  label: "Произвольный период…"    },
];

// ----------------------------------------------------------------
// A rich seed contour — for the main demo workspace
// ----------------------------------------------------------------
const seedGrowthContour = () => ({
  id: "c-q1-growth",
  name: "Продуктовая команда, Q1 2026",
  level: "team",
  horizon: "Q1 2026",
  ownerId: "user1",
  stage: "progress", // draft | progress | done | exported
  updatedAt: "2 часа назад",
  phase: "kr", // current dialog phase

  context: {
    mission: "Увеличить долю активных клиентов и стабилизировать unit-экономику основного продукта к концу Q1.",
    priorities: [
      "Выйти в break-even по основному продукту",
      "Снизить отток на ранних когортах",
      "Упростить онбординг до первого ценного действия",
    ],
    constraints: [
      "Команда — 6 человек, дополнительного найма в Q1 не планируем",
      "Маркетинговый бюджет зафиксирован, ±10% относительно Q4",
    ],
    stakeholders: [
      "Анна К. — владелец контура",
      "Михаил Д. — операционные расходы",
      "Катя Л. — инженерная каденция",
    ],
  },

  objectives: [
    {
      id: "o-1", code: "O-1", team: "Growth",
      title: "Выйти в break-even по основному продукту до конца Q1",
      desc: "Закрыть разрыв между MRR и операционными расходами, сохранив churn в пределах текущего уровня.",
      status: "progress", krCount: 3, progress: 62, daysLeft: 48,
      krs: [
        { id: "kr-1-1", code: "KR-1.1", title: "MRR по основному продукту",
          baseline: 8420000, target: 12000000, current: 9118332, unit: "₽\u00A0",
          metricType: "growth", owner: "Анна К.", source: "Stripe / BI",
          progress: 62, status: "progress" },
        { id: "kr-1-2", code: "KR-1.2", title: "Месячный churn выручки",
          baseline: 4.8, target: 3.5, current: 5.2, unit: "",
          metricType: "growth", owner: "Михаил Д.", source: "BI / когорты",
          progress: 18, status: "risk" },
        { id: "kr-1-3", code: "KR-1.3", title: "Операционные расходы в месяц",
          baseline: 11200000, target: 10500000, current: 10480000, unit: "₽\u00A0",
          metricType: "growth", owner: "Михаил Д.", source: "1C / Finance",
          progress: 100, status: "done" },
      ],
    },
    {
      id: "o-2", code: "O-2", team: "Growth",
      title: "Выстроить повторяемый онбординг до первого ценного действия",
      desc: "От первого касания до активации — предсказуемый путь без ручных вмешательств.",
      status: "progress", krCount: 3, progress: 38, daysLeft: 48,
      krs: [
        { id: "kr-2-1", code: "KR-2.1", title: "Conversion trial → paid",
          baseline: 8.2, target: 14.0, current: 10.1, unit: "%",
          metricType: "share", owner: "Анна К.", source: "Amplitude",
          progress: 38, status: "progress" },
        { id: "kr-2-2", code: "KR-2.2", title: "Time-to-first-value",
          baseline: 6.4, target: 3.0, current: 5.8, unit: "",
          metricType: "growth", owner: "Катя Л.", source: "Продуктовая аналитика",
          progress: 18, status: "progress" },
        { id: "kr-2-3", code: "KR-2.3", title: "NPS новых клиентов на 30 день",
          baseline: 22, target: 40, current: 22, unit: "",
          metricType: "achievement", owner: "Анна К.", source: "In-app опрос",
          progress: 0, status: "draft" },
      ],
    },
  ],

  cadenceRules: {
    checkinFreq: "weekly",
    reviewFreq: "quarterly",
    format: "mixed",
    escalation: "Эскалация — если KR в статусе «Риск» две недели подряд или target уходит более чем на 20%.",
  },
  checkpoints: [
    { id: "cp-1", when: "Пн. 12 янв, 10:00", what: "Стартовый ревью контура", who: "Анна К., Михаил Д., Катя Л.", format: "Синхронно, 45 мин" },
    { id: "cp-2", when: "Пт. 23 янв, 17:30", what: "Еженедельный чекин по KR", who: "Владельцы KR", format: "Асинхронно, дашборд + комментарии" },
    { id: "cp-3", when: "Чт. 12 фев, 15:00", what: "Месячный пульс",       who: "Вся команда",       format: "Синхронно, 60 мин"   },
    { id: "cp-4", when: "Пн. 23 мар, 11:00", what: "Финальный ревью Q1",   who: "Анна К. + стейкхолдеры", format: "Синхронно + отчёт" },
  ],
  initiatives: [
    { id: "i-1", krId: "kr-1-1", title: "Пакет апсейла Pro → Enterprise", owner: "Анна К.",   due: "Февраль" },
    { id: "i-2", krId: "kr-1-2", title: "Save-flow для отменяющих",       owner: "Михаил Д.", due: "Январь"  },
    { id: "i-3", krId: "kr-2-1", title: "Редизайн первого экрана trial",  owner: "Катя Л.",   due: "Январь"  },
    { id: "i-4", krId: "kr-2-2", title: "Автоматизация setup-чеклиста",   owner: "Катя Л.",   due: "Февраль" },
  ],

  // Dialog transcript — keyed to phases
  messages: [
    { role: "assistant", phase: "context",
      text: "Доброе утро. Давайте соберём OKR для вашей команды на Q1. Начнём с контекста: какая у команды ключевая задача на этот квартал и какие три приоритета вы бы выделили в первую очередь?" },
    { role: "user", phase: "context",
      text: "Команда Growth, 6 человек. Главная задача — выйти в break-even по основному продукту. Параллельно нужно снизить отток и упростить онбординг, но без найма." },
    { role: "assistant", phase: "context",
      text: "Хорошо. Зафиксировал миссию и три приоритета в карточке «Контекст». Ограничение по найму добавил отдельно — это повлияет на формулировки KR. Теперь цели: предлагаю два Objective — break-even и онбординг. Отток — это метрика внутри break-even, отдельной целью делать не буду. Согласны?" },
    { role: "user", phase: "goals",
      text: "Согласна. Давайте так." },
    { role: "assistant", phase: "goals",
      text: "Создал Objectives O-1 и O-2 — вы видите их справа на вкладке «Дерево OKR». Перейдём к Key Results. По O-1 у меня есть черновик трёх KR: MRR, churn и операционные расходы. KR-1.2 про churn сейчас в риске — фактический churn выше baseline, с него и стоит начать разговор." },
    { role: "user", phase: "kr",
      text: "Давай разберёмся с churn. Baseline 4.8%, но в декабре выскочили на 5.2% — это сезонное или мы сломали что-то в онбординге?" },
    { role: "assistant", phase: "kr",
      text: "По данным, которые вы дали ранее, пиковый churn приходится на когорты ноября — это совпадает с релизом нового тарифа. Сезонности в таком размере ранее не было. Target 3.5% реалистичен только при устранении причины; поставил KR-1.2 в статус «Риск» и связал с инициативой «Save-flow для отменяющих»." },
  ],
});

// ----------------------------------------------------------------
// Additional contours for list view
// ----------------------------------------------------------------
const seedList = () => ([
  {
    id: "c-q1-growth", name: "Продуктовая команда, Q1 2026",
    level: "team", horizon: "Q1 2026", stage: "progress",
    ownerId: "user1", objectives: 2, krs: 6, updatedAt: "2 часа назад",
  },
  {
    id: "c-q1-ops", name: "Операционная функция, Q1 2026",
    level: "func", horizon: "Q1 2026", stage: "draft",
    ownerId: "user2", objectives: 1, krs: 2, updatedAt: "вчера, 18:14",
  },
  {
    id: "c-2026-company", name: "Компания — годовые OKR, 2026",
    level: "company", horizon: "2026", stage: "progress",
    ownerId: "user1", objectives: 4, krs: 11, updatedAt: "3 дня назад",
  },
  {
    id: "c-q4-growth", name: "Продуктовая команда, Q4 2025",
    level: "team", horizon: "Q4 2025", stage: "exported",
    ownerId: "user1", objectives: 3, krs: 9, updatedAt: "27 декабря 2025",
  },
  {
    id: "c-q1-platform", name: "Платформенный проект «Billing v2»",
    level: "project", horizon: "Q1 2026", stage: "progress",
    ownerId: "user3", objectives: 2, krs: 5, updatedAt: "вчера, 09:02",
  },
]);

Object.assign(window, {
  USERS, PHASES, LEVELS, LEVEL_LABEL, HORIZONS,
  seedGrowthContour, seedList,
});
