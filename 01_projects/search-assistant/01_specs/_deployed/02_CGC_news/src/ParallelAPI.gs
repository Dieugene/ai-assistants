// ParallelAPI.gs - ПОЛНЫЙ модуль для работы с Parallel Task API

// Мэппинг между полями схемы и названиями разделов (СТАТИЧНЫЙ)
const SECTION_MAPPING = [
  { id: 1, schemaField: 'corporate_relations_regulation', name: 'Регулирование корпоративных отношений' },
  { id: 2, schemaField: 'financial_org_corporate_governance', name: 'Корпоративное управление в финансовых организациях' },
  { id: 3, schemaField: 'exchanges_and_listing', name: 'Биржи и листинг' },
  { id: 4, schemaField: 'reviews_and_research', name: 'Обзоры и исследования' }
];

// Схема результата для Task API (СТАТИЧНАЯ)
const OUTPUT_SCHEMA = {
  "json_schema": {
    "type": "object",
    "properties": {
      "corporate_relations_regulation": {
        "type": "array",
        "description": "Регулирование корпоративных отношений",
        "items": {
          "type": "object",
          "properties": {
            "title": {"type": "string"},
            "summary": {"type": "string"},
            "url": {"type": "string"},
            "date": {"type": "string"},
            "source": {"type": "string"}
          },
          "required": ["title", "summary", "url"]
        }
      },
      "financial_org_corporate_governance": {
        "type": "array",
        "description": "Корпоративное управление в финансовых организациях",
        "items": {
          "type": "object",
          "properties": {
            "title": {"type": "string"},
            "summary": {"type": "string"},
            "url": {"type": "string"},
            "date": {"type": "string"},
            "source": {"type": "string"}
          },
          "required": ["title", "summary", "url"]
        }
      },
      "exchanges_and_listing": {
        "type": "array",
        "description": "Биржи и листинг",
        "items": {
          "type": "object",
          "properties": {
            "title": {"type": "string"},
            "summary": {"type": "string"},
            "url": {"type": "string"},
            "date": {"type": "string"},
            "source": {"type": "string"}
          },
          "required": ["title", "summary", "url"]
        }
      },
      "reviews_and_research": {
        "type": "array",
        "description": "Обзоры и исследования",
        "items": {
          "type": "object",
          "properties": {
            "title": {"type": "string"},
            "summary": {"type": "string"},
            "url": {"type": "string"},
            "date": {"type": "string"},
            "source": {"type": "string"}
          },
          "required": ["title", "summary", "url"]
        }
      }
    },
    "required": [
      "corporate_relations_regulation",
      "financial_org_corporate_governance",
      "exchanges_and_listing",
      "reviews_and_research"
    ]
  },
  "type": "json"
};

/**
 * Читает активные домены из листа 'Источники'
 * Ожидаемые колонки: A URL, B Domain, C Регион_1, D Регион_2, E Тематика, F Активен
 */
function readActiveDomainsWithMeta() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sourcesSheet = spreadsheet.getSheetByName('Источники');
  if (!sourcesSheet) {
    throw new Error("Лист 'Источники' не найден");
  }
  const lastRow = sourcesSheet.getLastRow();
  if (lastRow < 2) return { includeDomains: [], domainToMeta: {} };
  const data = sourcesSheet.getRange(2, 1, lastRow - 2 + 1, 6).getValues();
  const includeSet = new Set();
  const domainToMeta = {};
  for (let i = 0; i < data.length; i++) {
    const url = data[i][0];
    const domainCell = data[i][1];
    const region1 = data[i][2];
    const region2 = data[i][3];
    const topic = data[i][4];
    const active = data[i][5] === true;
    if (!active) continue;
    const domain = String(domainCell || '').trim().toLowerCase();
    if (!domain) continue;
    includeSet.add(domain);
    if (!domainToMeta[domain]) {
      domainToMeta[domain] = { region1: region1 || '', region2: region2 || '', topic: topic || '' };
    }
  }
  return { includeDomains: Array.from(includeSet), domainToMeta };
}

/**
 * Возвращает римскую запись квартала по месяцу
 */
function getQuarterRomanFromDate(dateStr) {
  try {
    const d = new Date(dateStr);
    const month = d.getMonth(); // 0..11
    const q = Math.floor(month / 3) + 1; // 1..4
    return ['I', 'II', 'III', 'IV'][q - 1] || '';
  } catch (e) {
    return '';
  }
}
  
  /**
   * Создает задачу поиска новостей в Parallel Task API
   */
function createParallelTask(selectedSectionIds, startDate, endDate, processor) {
    const apiKey = PropertiesService.getScriptProperties().getProperty('PARALLEL_API_KEY');
    
    if (!apiKey) {
      throw new Error('PARALLEL_API_KEY не настроен в свойствах скрипта');
    }
    
    // Получаем названия выбранных разделов из статического мэппинга
    const selectedSections = SECTION_MAPPING.filter(section => 
      (selectedSectionIds || []).includes(section.id)
    );
    const sectionNames = selectedSections.map(section => section.name);
    
    // Читаем источники (домены) и мэппинг домен -> метаданные
    const { includeDomains } = readActiveDomainsWithMeta();
    
    // Подпись квартала
    const quarterRoman = getQuarterRomanFromDate(startDate);
    const year = new Date(startDate).getFullYear();
    const quarterLabel = quarterRoman ? `${quarterRoman} квартал ${year}` : '';
    
    // Формируем промпт для поиска (обновленный с требованиями к summary)
    const taskInput = `Найди новости по тематике корпоративного управления за период с ${startDate} по ${endDate} (${quarterLabel}).
Обязательно раздели результаты по следующим категориям: ${sectionNames.join('; ')}.

ВАЖНЫЕ ТРЕБОВАНИЯ:
- ВСЕ РЕЗУЛЬТАТЫ ДОЛЖНЫ БЫТЬ НА РУССКОМ ЯЗЫКЕ
- Для каждой новости укажи заголовок, развернутое описание, ссылку на источник, дату публикации, название источника
- SUMMARY должно быть РАЗВЕРНУТЫМ: 5–7 предложений с ключевыми деталями, цифрами, датами, именами
- Summary должно давать полное представление о сути новости без необходимости переходить по ссылке
- Включай в summary конкретные факты, статистику, решения, если они есть в новости
- Игнорируй нерелевантные новости
- Источники ограничены набором разрешённых доменов (source policy)`;
  
    // Подготавливаем данные для API
    // Разбиваем домены на батчи по 10
    const batches = [];
    for (let i = 0; i < includeDomains.length; i += 10) {
      batches.push(includeDomains.slice(i, i + 10));
    }

    console.log('ParallelTask: sections=', JSON.stringify(sectionNames));
    console.log(`ParallelTask: include_domains total=${includeDomains.length}, batches=${batches.length}`);

    // Dry-run?
    const dryRunProp = PropertiesService.getScriptProperties().getProperty('PARALLEL_DRY_RUN');
    const isDryRun = String(dryRunProp || '').toLowerCase() === 'true';

    const createdRuns = [];
    const errors = [];
    for (let b = 0; b < Math.max(1, batches.length); b++) {
      const domains = batches.length > 0 ? batches[b] : [];
      const payload = {
        task_spec: { output_schema: OUTPUT_SCHEMA },
        input: taskInput,
        processor: (processor === 'pro' ? 'pro' : 'core'),
        source_policy: { include_domains: domains }
      };
      console.log(`ParallelTask: batch ${b + 1}/${Math.max(1, batches.length)} size=${domains.length}`);
      console.log('ParallelTask: payload preview =', JSON.stringify(payload));

      if (isDryRun) {
        createdRuns.push({ run_id: `dry_run_${b + 1}`, status: 'preview', is_active: false });
        continue;
      }

      const response = UrlFetchApp.fetch('https://api.parallel.ai/v1/tasks/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      const responseCode = response.getResponseCode();
      const responseData = JSON.parse(response.getContentText());
      if (responseCode !== 202) {
        console.error('Ошибка API Parallel:', responseData);
        errors.push({ batch: b, code: responseCode, message: (responseData && (responseData.message || responseData.error?.message)) || 'Неизвестная ошибка' });
        // Прерываем дальнейшие попытки, чтобы не усугублять лимиты/баланс
        break;
      } else {
        createdRuns.push({ run_id: responseData.run_id, status: responseData.status, is_active: responseData.is_active });
      }

      // Небольшая пауза между батчами
      Utilities.sleep(300);
    }

    return { 
      task_ids: createdRuns.map(r => r.run_id), 
      runs: createdRuns,
      planned_runs: Math.max(1, batches.length),
      partial: errors.length > 0,
      errors: errors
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
   * Обрабатывает результат API и записывает в Google Sheets в правильном порядке
   * ИСПРАВЛЕННАЯ ВЕРСИЯ с корректной обработкой Basis и доменных метаданных
   */
function processAndWriteResults(apiResult, resultSheetName, appendOnly) {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const resultSheet = spreadsheet.getSheetByName(resultSheetName);
    
    if (!resultSheet) {
      throw new Error(`Лист ${resultSheetName} не найден`);
    }
    
    const results = apiResult.output?.content;
    const basis = apiResult.output?.basis; // Получаем basis
    
    if (!results) {
      console.log('Результаты не найдены в ответе API');
      return;
    }
    
  // В режиме appendOnly не очищаем лист и не трогаем существующие данные
  const lastRow = resultSheet.getLastRow();
  if (!appendOnly) {
    if (lastRow > 1) {
      resultSheet.deleteRows(2, lastRow - 1);
    }
  }
    
    const rowsToWrite = [];
    
    // Загружаем статический мэппинг разделов и доменные метаданные
    const sectionMapping = SECTION_MAPPING;
    const schemaFieldToName = {};
    sectionMapping.forEach(s => { schemaFieldToName[s.schemaField] = s.name; });
    const { domainToMeta } = readActiveDomainsWithMeta();
    
    // Вспомогательная: извлечь hostname
    const extractHostname = function(url) {
      try {
        const u = new URL(url);
        return String(u.hostname || '').toLowerCase().replace(/^www\./, '');
      } catch (e) {
        const m = String(url || '').match(/^(?:https?:\/\/)?([^\/\s?#]+)/i);
        return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
      }
    };
    
    // Обрабатываем разделы в правильном порядке согласно активным разделам
    sectionMapping.forEach(section => {
      const sectionData = results[section.schemaField];
      if (sectionData && Array.isArray(sectionData) && sectionData.length > 0) {
        sectionData.forEach(news => {
          const url = news.url || '';
          const hostname = extractHostname(url);
          const meta = domainToMeta[hostname] || {};
          const region = meta.region2 || meta.region1 || meta.topic || '';
          rowsToWrite.push([
            section.name,              // Раздел
            region || '',              // Регион
            hostname || '',            // Домен
            news.title || '',          // Заголовок
            news.source || '',         // Источник
            news.date || '',           // Дата публикации
            url,                       // URL
            news.summary || ''         // Примечания (краткое изложение)
          ]);
        });
      }
    });
    
  // Записываем основные данные
  if (rowsToWrite.length > 0) {
    const startRow = appendOnly ? (lastRow + 1) : 2;
    const range = resultSheet.getRange(startRow, 1, rowsToWrite.length, 8);
    range.setValues(rowsToWrite);
    console.log(`Записано ${rowsToWrite.length} новостей в лист ${resultSheetName}`);
  }
    
  // Добавляем разделитель и Basis в конец (только если не appendOnly)
  if (!appendOnly && basis && Array.isArray(basis) && basis.length > 0) {
      const currentLastRow = resultSheet.getLastRow();
      const separatorRow = currentLastRow + 2; // Пропускаем одну строку
      
      // Добавляем заголовок раздела ИСТОЧНИКИ И ОБОСНОВАНИЯ
      resultSheet.getRange(separatorRow, 1, 1, 7).setValues([[
        'ИСТОЧНИКИ И ОБОСНОВАНИЯ', '', '', '', '', '', ''
      ]]);
      resultSheet.getRange(separatorRow, 1, 1, 7).setFontWeight('bold').setBackground('#e6f3ff');
      
      // Заголовки для Basis
      const basisHeaderRow = separatorRow + 1;
      resultSheet.getRange(basisHeaderRow, 1, 1, 7).setValues([[
        'Раздел', 'Обоснование', 'Источник', 'Цитата', 'Уверенность', 'URL', 'Примечания'
      ]]);
      resultSheet.getRange(basisHeaderRow, 1, 1, 7).setFontWeight('bold').setBackground('#f0f0f0');
      
      // Данные Basis
      const basisRows = [];
      basis.forEach(basisItem => {
        const fieldName = basisItem.field || '';
        const reasoning = basisItem.reasoning || '';
        const confidence = basisItem.confidence || '';
        
        // Получаем название раздела по field
        const sectionMapping = SECTION_MAPPING.find(s => s.schemaField === fieldName);
        const sectionName = sectionMapping ? sectionMapping.name : fieldName;
        
        // ИСПРАВЛЕННАЯ ЛОГИКА: проверяем наличие цитат и их количество
        if (basisItem.citations && Array.isArray(basisItem.citations) && basisItem.citations.length > 0) {
          // Если есть цитаты, выводим каждую отдельно
          basisItem.citations.forEach(citation => {
            const excerpts = citation.excerpts ? citation.excerpts.join(' | ') : '';
            basisRows.push([
              sectionName,
              reasoning,
              citation.title || '',
              excerpts,
              confidence,
              citation.url || '',
              ''
            ]);
          });
        } else {
          // Если нет цитат, но есть reasoning - выводим его
          if (reasoning) {
            basisRows.push([
              sectionName,
              reasoning,
              'Без конкретных источников',  // Указываем, что источников нет
              '',                           // Цитата пустая
              confidence,
              '',                           // URL пустой
              'Общий анализ периода'        // Примечание
            ]);
          }
        }
      });
      
      // Записываем Basis данные
      if (basisRows.length > 0) {
        const basisDataStartRow = basisHeaderRow + 1;
        resultSheet.getRange(basisDataStartRow, 1, basisRows.length, 7).setValues(basisRows);
        console.log(`Записано ${basisRows.length} записей Basis`);
      } else {
        // Если нет данных Basis, добавляем информационную строку
        resultSheet.getRange(basisHeaderRow + 1, 1, 1, 7).setValues([[
          'Нет данных', 'Обоснования не предоставлены в результатах API', '', '', '', '', ''
        ]]);
      }
    }
    
    // Устанавливаем фиксированную ширину колонок
    resultSheet.setColumnWidth(1, 200);  // Раздел
    resultSheet.setColumnWidth(2, 160);  // Регион
    resultSheet.setColumnWidth(3, 180);  // Домен
    resultSheet.setColumnWidth(4, 300);  // Заголовок  
    resultSheet.setColumnWidth(5, 150);  // Источник
    resultSheet.setColumnWidth(6, 120);  // Дата
    resultSheet.setColumnWidth(7, 220);  // URL
    resultSheet.setColumnWidth(8, 420);  // Примечания
  
    // Включаем перенос текста для удобочитаемости
    const allDataRange = resultSheet.getRange(1, 1, resultSheet.getLastRow(), 8);
    allDataRange.setWrap(true);
  }
  
  /**
   * Вспомогательная функция для получения мэппинга разделов (статический)
   */
  function getSectionMapping() {
    return SECTION_MAPPING;
  }