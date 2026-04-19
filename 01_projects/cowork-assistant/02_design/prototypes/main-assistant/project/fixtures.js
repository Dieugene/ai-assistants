// Fixture data v2 — projects-as-domains, no dashboard panels.
// Continuity notes are what the project's assistant remembers, not metadata like "idle 12 days".

// ---- Sub-projects for ai-assistants (domain-group) ----
window.AI_ASSISTANTS_CHILDREN = [
  {
    id: 'cowork-assistant',
    name: 'cowork-assistant',
    continuity: 'Прототип в Claude Design — пересобираем по spec v2. Fixture готов, осталось связать домены.',
    session: 'cowork-design',
    branch: 'main',
    paths: ['01_projects/cowork-assistant'],
    github: 'ai-assistants/01_projects/cowork-assistant',
  },
  {
    id: 'search-assistant',
    name: 'search-assistant',
    continuity: 'Backend + frontend разложены по плану, deploy-конфиг лежит. Висит релиз Docker-образа в ghcr.io.',
    session: null,
    branch: 'main',
    paths: ['02_src/apps/search-assistant'],
    github: 'ai-assistants/02_src/apps/search-assistant',
  },
  {
    id: 'listing-assistant',
    name: 'listing-assistant',
    continuity: 'Скелет поверх assistant-core. Ждёт пока в deep-research-listing устаканится интерфейс.',
    session: null,
    branch: 'main',
    paths: ['02_src/apps/listing-assistant'],
  },
  {
    id: 'assistant-core',
    name: 'assistant-core',
    continuity: 'Общий пакет. Стабилен, трогаем только когда апстрим ассистентов требует.',
    session: null,
    branch: 'main',
    paths: ['02_src/packages/assistant-core'],
  },
];

// ---- Top-level domains on Home canvas ----
window.DOMAINS = [
  {
    id: 'global-assistant',
    kind: 'global',
    name: 'Global Assistant',
    continuity: 'За тобой три хвоста: fixture для cowork-assistant в фокусе, backlog.txt в economic-magazine не разобран, team-assistant стоит восьмую неделю.',
    chat: [
      { role: 'assistant', text: 'Пока ты был вне системы — в ai-assistants появились два untracked файла (cowork-concept-v1.md и папка cowork-assistant/). Это то, над чем работаем сейчас?' },
      { role: 'user', text: 'да, это оно. пока не коммитить, доделываю fixture' },
      { role: 'assistant', text: 'Ок. Ещё напомню: в economic-magazine двенадцать дней назад был коммит с API spec, дальше ничего. Там болтается backlog.txt — посмотреть, что внутри?' },
    ],
  },

  {
    id: 'ai-assistants',
    kind: 'group',
    name: 'ai-assistants',
    continuity: 'Монорепо ассистентов. Сейчас активен cowork-assistant — собираем прототип. В search-assistant ждёт публикация образа в ghcr.io.',
    paths: [
      { label: 'D:\\_workspace\\ai-assistants', kind: 'code' },
    ],
    github: 'https://github.com/Dieugene/ai-assistants',
    sessionShared: 'cowork-design',
    children: window.AI_ASSISTANTS_CHILDREN,
    chat: [
      { role: 'user', text: 'покажи, где сейчас кровь' },
      { role: 'assistant', text: 'В cowork-assistant — прототип v2, ты прямо сейчас его пересобираешь. В search-assistant — реализация готова, висит только шаг с ghcr.io. Остальные суб-проекты в покое.' },
      { role: 'user', text: 'что с assistant-core? ничего не сломано от последних изменений в cowork?' },
      { role: 'assistant', text: 'Нет. Последние правки в core были до старта cowork-assistant, контракты не трогали. Проверил.' },
    ],
  },

  {
    id: 'economic-magazine',
    kind: 'project',
    name: 'economic-magazine',
    continuity: 'Работали над API spec — убрали lang, Reference.id. Остались правки Reference после merge + разобрать backlog.txt и tmp/.',
    paths: [
      { label: 'D:\\_workspace\\economic-magazine', kind: 'code' },
      { label: 'D:\\_storage\\039_elib', kind: 'docs' },
    ],
    github: 'https://github.com/Dieugene/economic-magazine',
    deploys: [
      { label: 'vtei.ru', url: 'https://vtei.ru' },
    ],
    sessions: ['vte-api-spec'],
  },

  {
    id: 'graph-parsing-714',
    kind: 'project',
    name: 'graph-parsing-714',
    continuity: 'Собрали план, спеки pipeline и конфигуратора. В корне висят .env, egg-info, pandoc installer — просились в .gitignore.',
    paths: [
      { label: 'D:\\_workspace\\graph-parsing-714', kind: 'code' },
    ],
    github: 'https://github.com/Dieugene/graph-parsing-714',
    sessions: ['714-pipeline'],
  },

  {
    id: 'deep-research-listing',
    kind: 'project',
    name: 'deep-research-listing',
    continuity: 'Tasks 006–014 закрыли — интерфейс переделан, pipeline расширен, институциональные метрики добавлены. 47 юрисдикций × 65 бирж.',
    paths: [
      { label: 'D:\\_workspace\\deep-research-listing', kind: 'code' },
    ],
    github: 'https://github.com/Dieugene/deep-research-listing',
    sessions: ['listing-interface'],
  },

  {
    id: 'graph-parsing-706',
    kind: 'project',
    name: 'graph-parsing-706',
    continuity: 'Стадия спек. Черновики formalization / law_crossref / diagnostics разложены по файлам — нужно свести в единый SPEC.md и закоммитить.',
    paths: [
      { label: 'D:\\_workspace\\graph-parsing-706', kind: 'code' },
    ],
    sessions: ['706-specs'],
  },

  {
    id: 'team-assistant',
    kind: 'project',
    name: 'team-assistant',
    stale: true,
    continuity: 'Итерация 2 начата и не закрыта — 10 изменённых файлов в core/, dialogue/, event_bus/. Ждёт решения: добить или откатить.',
    paths: [
      { label: 'D:\\_workspace\\team-assistant', kind: 'code' },
    ],
    sessions: ['team-iter2'],
  },

  // ---- Optional companion domains (sketches) ----
  {
    id: 'infopole',
    kind: 'sketch',
    name: 'Инфополе',
    subtitle: 'домен · 3 сигнала',
    continuity: 'Три вещи, которые могут быть тебе интересны — про container queries, bin-packing и FLIP.',
    items: [
      'CSS Container Queries добрались до всех движков — можно выкинуть window resize observers.',
      'Packery 3.0 — новые эвристики bin-packing для разноразмерных карточек.',
      'Новая статья про FLIP от Paul Lewis: где он ломается и как чинить.',
    ],
  },
  {
    id: 'communications',
    kind: 'sketch',
    name: 'Коммуникации',
    subtitle: 'домен · 2 сообщения',
    continuity: 'Два сообщения релевантны твоим проектам. Остальное — фон.',
    items: [
      { channel: 'Telegram', who: 'Алексей Л.', gist: 'про API economic-magazine — видел changelog?', match: 'economic-magazine' },
      { channel: 'Почта', who: 'ЦБ / Департамент', gist: 'уточнение по 714-П D07', match: 'graph-parsing-714' },
    ],
  },
];
