// ParallelAPI.js - Модуль для работы с Parallel Task API (поиск мероприятий)

const DEFAULT_THEME_TEXT = `sustainable finance, green finance, sustainable reporting, sustainability reporting standards, ESG-ratings, carbon trading, carbon markets, transition finance, innovations in sustainable finance, sustainability taxonomies, digitalization and automation of sustainability reporting, AI in the analysis of sustainability reporting, sustainable banking`;

const DEFAULT_SCOPE_TEXT = `Международные организаторы: International Capital Market Association (ICMA), International Sustainability Standards Board (ISSB), Global Reporting Initiative (GRI), Task Force on Climate-related Financial Disclosures (TCFD), Sustainability Accounting Standards Board (SASB), United Nations Principles for Responsible Investment (UN PRI).
Национальные регуляторы: центральные банки, министерства финансов, министерства экономики, регуляторы бирж и ценных бумаг Бразилии, Индии, Китая (включая Гонконг и Шанхай), Армении, Казахстана, ОАЭ.
Приоритет: мероприятия в дружественных странах (Азия, Латинская Америка, Ближний Восток, СНГ).
Исключить: США и страны ЕС, научные конференции, выставки.
Отдавать приоритет бесплатным мероприятиям или без указания стоимости.`;

const MAX_THEME_LENGTH = DEFAULT_THEME_TEXT.length;
const MAX_SCOPE_LENGTH = DEFAULT_SCOPE_TEXT.length;

// Схема результата для мероприятий
const OUTPUT_SCHEMA = {
  "json_schema": {
    "type": "object",
    "properties": {
      "events": {
        "type": "array",
        "description": "Список релевантных мероприятий по заданной тематике",
        "items": {
          "type": "object",
          "properties": {
            "organizer": {
              "type": "string",
              "description": "Организатор мероприятия (полное название организации)"
            },
            "event_name": {
              "type": "string",
              "description": "Название мероприятия"
            },
            "date": {
              "type": "string",
              "description": "Дата проведения (или период, если несколько дней)"
            },
            "location": {
              "type": "string",
              "description": "Место проведения (город, страна)"
            },
            "url": {
              "type": "string",
              "description": "Ссылка на страницу мероприятия"
            },
            "cost": {
              "type": "string",
              "description": "Стоимость участия (или 'Бесплатно' / 'Не указана')"
            },
            "contacts": {
              "type": "string",
              "description": "Контакты организаторов (email, если доступен)"
            },
            "agenda_summary": {
              "type": "string",
              "description": "Краткое описание повестки мероприятия (5-7 предложений)"
            }
          },
          "required": ["organizer", "event_name", "date", "location", "url"]
        }
      }
    },
    "required": ["events"]
  },
  "type": "json"
};

/**
 * Создает задачу поиска мероприятий в Parallel Task API
 * @param {Object} params
 * @param {string} params.startDate - Дата начала периода поиска
 * @param {string} params.endDate - Дата окончания периода поиска
 * @param {string} params.processor - Тип процессора (base, core, core2x, pro, ultra, ultra2x, ultra4x, ultra8x)
 * @param {string} params.theme - Описание тематики поиска
 * @param {string} params.scope - Описание организаторов, географии и фильтров
 */
function createParallelTask(params) {
  const {
    startDate,
    endDate,
    processor,
    theme,
    scope
  } = params;
  
  const apiKey = PropertiesService.getScriptProperties().getProperty('PARALLEL_API_KEY');
  
  if (!apiKey) {
    throw new Error('PARALLEL_API_KEY не настроен в свойствах скрипта');
  }
  
  // Валидируем процессор
  const validProcessors = ['base', 'core', 'core2x', 'pro', 'ultra', 'ultra2x', 'ultra4x', 'ultra8x'];
  let selectedProcessor = processor || 'ultra'; // Дефолт ultra
  
  if (!validProcessors.includes(selectedProcessor)) {
    console.warn(`Неизвестный процессор "${selectedProcessor}", используется ultra`);
    selectedProcessor = 'ultra';
  }

  const searchTheme = normalizePromptInput(theme, DEFAULT_THEME_TEXT, MAX_THEME_LENGTH);
  const searchScope = normalizePromptInput(scope, DEFAULT_SCOPE_TEXT, MAX_SCOPE_LENGTH);
  
  const requirements = [
    'Следуй указанной тематике и фильтрам максимально точно.',
    'Для каждого мероприятия укажи организатора, название, дату, место проведения, ссылку, стоимость (если указана) и контакты организаторов (email).',
    'В поле agenda_summary дай краткий пересказ повестки мероприятия с сайта (5-7 предложений с ключевыми темами).',
    'Все описания формируй на русском языке.'
  ];
  
  // Формируем промпт для поиска мероприятий
  const taskInput = [
    `Найди предстоящие мероприятия на период с ${startDate} по ${endDate}.`,
    '',
    'ТЕМАТИКА ПОИСКА:',
    searchTheme,
    '',
    'ОРГАНИЗАТОРЫ, РЕГИОНЫ И ФИЛЬТРЫ:',
    searchScope,
    '',
    'ТРЕБОВАНИЯ К РЕЗУЛЬТАТАМ:',
    ...requirements.map(item => `- ${item}`)
  ].join('\n');

  // Подготавливаем данные для API
  const payload = {
    "task_spec": {
      "output_schema": OUTPUT_SCHEMA
    },
    "input": taskInput,
    "processor": selectedProcessor
  };
  
  console.log('Создание задачи поиска мероприятий в Parallel API...');
  console.log('Процессор:', selectedProcessor);
  console.log('Период:', startDate, '-', endDate);
  console.log('Тематика (символов):', searchTheme.length);
  console.log('Область (символов):', searchScope.length);
  
  // Делаем запрос к Parallel API
  const response = UrlFetchApp.fetch('https://api.parallel.ai/v1/tasks/runs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  
  const responseCode = response.getResponseCode();
  const responseData = JSON.parse(response.getContentText());
  
  if (responseCode !== 202) { // 202 = Accepted для асинхронных задач
    console.error('Ошибка API Parallel:', responseData);
    throw new Error(`Ошибка создания задачи: ${responseData.message || 'Неизвестная ошибка'}`);
  }
  
  return {
    task_id: responseData.run_id,
    status: responseData.status,
    is_active: responseData.is_active
  };
}

/**
 * Проверяет статус задачи в Parallel API
 */
function checkParallelTaskStatus(taskId) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('PARALLEL_API_KEY');
  
  if (!apiKey) {
    throw new Error('PARALLEL_API_KEY не настроен в свойствах скрипта');
  }
  
  const response = UrlFetchApp.fetch(`https://api.parallel.ai/v1/tasks/runs/${taskId}`, {
    method: 'GET',
    headers: {
      'x-api-key': apiKey
    },
    muteHttpExceptions: true
  });
  
  const responseCode = response.getResponseCode();
  const responseData = JSON.parse(response.getContentText());
  
  if (responseCode !== 200) {
    console.error('Ошибка проверки статуса:', responseData);
    throw new Error(`Ошибка проверки статуса: ${responseData.message || 'Неизвестная ошибка'}`);
  }
  
  return {
    status: responseData.status,
    is_active: responseData.is_active,
    warnings: responseData.warnings || []
  };
}

/**
 * Получает результат выполненной задачи
 */
function getParallelTaskResult(taskId) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('PARALLEL_API_KEY');
  
  if (!apiKey) {
    throw new Error('PARALLEL_API_KEY не настроен в свойствах скрипта');
  }
  
  const response = UrlFetchApp.fetch(`https://api.parallel.ai/v1/tasks/runs/${taskId}/result`, {
    method: 'GET',
    headers: {
      'x-api-key': apiKey
    },
    muteHttpExceptions: true
  });
  
  const responseCode = response.getResponseCode();
  const responseData = JSON.parse(response.getContentText());
  
  if (responseCode !== 200) {
    console.error('Ошибка получения результата:', responseData);
    throw new Error(`Ошибка получения результата: ${responseData.message || 'Неизвестная ошибка'}`);
  }
  
  return responseData;
}

/**
 * Обрабатывает результат API и записывает в Google Sheets
 */
function processAndWriteResults(apiResult, resultSheetName) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const resultSheet = spreadsheet.getSheetByName(resultSheetName);
  
  if (!resultSheet) {
    throw new Error(`Лист ${resultSheetName} не найден`);
  }
  
  const results = apiResult.output?.content;
  const basis = apiResult.output?.basis;
  
  if (!results || !results.events) {
    console.log('Результаты не найдены в ответе API');
    return;
  }
  
  // Очищаем лист (кроме заголовков)
  const headerRow = typeof RESULTS_HEADER_ROW === 'number' ? RESULTS_HEADER_ROW : 6;
  const dataStartRow = typeof RESULTS_DATA_START_ROW === 'number' ? RESULTS_DATA_START_ROW : headerRow + 1;
  const lastRow = resultSheet.getLastRow();
  if (lastRow >= dataStartRow) {
    const rowsCount = lastRow - dataStartRow + 1;
    if (rowsCount > 0) {
      resultSheet.getRange(dataStartRow, 1, rowsCount, 8).clearContent();
    }
  }
  
  const rowsToWrite = [];
  const events = results.events;
  
  // Формируем данные для записи
  events.forEach(event => {
    rowsToWrite.push([
      event.organizer || '',
      event.event_name || '',
      event.date || '',
      event.location || '',
      event.url || '',
      event.cost || 'Не указана',
      event.contacts || 'Не указаны',
      event.agenda_summary || ''
    ]);
  });
  
  // Записываем данные
  if (rowsToWrite.length > 0) {
    const range = resultSheet.getRange(dataStartRow, 1, rowsToWrite.length, 8);
    range.setValues(rowsToWrite);
    console.log(`Записано ${rowsToWrite.length} мероприятий в лист ${resultSheetName}`);
  }
  
  // Добавляем Basis в конец (если есть)
  if (basis && Array.isArray(basis) && basis.length > 0) {
    const currentLastRow = resultSheet.getLastRow();
    const separatorRow = currentLastRow + 2;
    
    // Заголовок раздела
    resultSheet.getRange(separatorRow, 1, 1, 8).setValues([[
      'ИСТОЧНИКИ И ОБОСНОВАНИЯ', '', '', '', '', '', '', ''
    ]]);
    resultSheet.getRange(separatorRow, 1, 1, 8).setFontWeight('bold').setBackground('#e6f3ff');
    
    // Заголовки для Basis
    const basisHeaderRow = separatorRow + 1;
    resultSheet.getRange(basisHeaderRow, 1, 1, 7).setValues([[
      'Обоснование', 'Источник', 'Цитата', 'Уверенность', 'URL', '', ''
    ]]);
    resultSheet.getRange(basisHeaderRow, 1, 1, 7).setFontWeight('bold').setBackground('#f0f0f0');
    
    // Данные Basis
    const basisRows = [];
    basis.forEach(basisItem => {
      const reasoning = basisItem.reasoning || '';
      const confidence = basisItem.confidence || '';
      
      if (basisItem.citations && Array.isArray(basisItem.citations) && basisItem.citations.length > 0) {
        basisItem.citations.forEach(citation => {
          const excerpts = citation.excerpts ? citation.excerpts.join(' | ') : '';
          basisRows.push([
            reasoning,
            citation.title || '',
            excerpts,
            confidence,
            citation.url || '',
            '',
            ''
          ]);
        });
      } else if (reasoning) {
        basisRows.push([
          reasoning,
          'Без конкретных источников',
          '',
          confidence,
          '',
          '',
          ''
        ]);
      }
    });
    
    if (basisRows.length > 0) {
      const basisDataStartRow = basisHeaderRow + 1;
      resultSheet.getRange(basisDataStartRow, 1, basisRows.length, 7).setValues(basisRows);
      console.log(`Записано ${basisRows.length} записей Basis`);
    }
  }
  
  // Устанавливаем ширину колонок
  resultSheet.setColumnWidth(1, 200);  // Организатор
  resultSheet.setColumnWidth(2, 300);  // Мероприятие
  resultSheet.setColumnWidth(3, 120);  // Дата
  resultSheet.setColumnWidth(4, 150);  // Место
  resultSheet.setColumnWidth(5, 200);  // Ссылка
  resultSheet.setColumnWidth(6, 100);  // Стоимость
  resultSheet.setColumnWidth(7, 150);  // Контакты
  resultSheet.setColumnWidth(8, 400);  // Описание повестки
  
  // Включаем перенос текста
  const allDataRange = resultSheet.getRange(1, 1, resultSheet.getLastRow(), 8);
  allDataRange.setWrap(true);
}

function normalizePromptInput(value, fallback, maxLength) {
  if (!value) {
    return fallback;
  }
  
  const text = String(value).trim();
  if (!text) {
    return fallback;
  }
  
  if (maxLength && text.length > maxLength) {
    return text.slice(0, maxLength);
  }
  
  return text;
}
