// ParallelAPI.gs - ПОЛНЫЙ модуль для работы с Parallel Task API

// Мэппинг между полями схемы и названиями разделов (в нужном порядке)
const SECTION_MAPPING = [
  {
    id: 1,
    schemaField: 'regulation_disclosure_pao',
    name: 'Регулирование раскрытия информации (ПАО, крупные непубличные компании)'
  },
  {
    id: 2,
    schemaField: 'regulation_disclosure_financial',
    name: 'Регулирование раскрытия информации финансовыми организациями'
  },
  {
    id: 3,
    schemaField: 'macroprudential_policy',
    name: 'Макропруденциальная политика, сценарный анализ, пруденциальное регулирование, стресс-тестирование'
  },
  {
    id: 4,
    schemaField: 'monetary_policy',
    name: 'Вопросы денежно-кредитной политики'
  },
  {
    id: 5,
    schemaField: 'taxonomy_instruments',
    name: 'Таксономии финансовых инструментов устойчивого развития'
  },
  {
    id: 6,
    schemaField: 'verification_systems',
    name: 'Системы верификации инструментов'
  },
  {
    id: 7,
    schemaField: 'exchange_activities',
    name: 'Деятельность бирж'
  },
  {
    id: 8,
    schemaField: 'central_bank_policy',
    name: 'Собственная политика центральных банков'
  },
  {
    id: 9,
    schemaField: 'carbon_regulation',
    name: 'Углеродное регулирование'
  },
  {
    id: 10,
    schemaField: 'market_stimulation',
    name: 'Стимулирование развития рынка финансирования устойчивого развития'
  },
  {
    id: 11,
    schemaField: 'sustainability_ratings',
    name: 'Рейтинги в области устойчивого развития'
  }
];

// Схема результата для Task API
const OUTPUT_SCHEMA = {
  "json_schema": {
    "type": "object",
    "properties": {
      "regulation_disclosure_pao": {
        "type": "array",
        "description": "Новости о регулировании раскрытия информации ПАО",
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
      "regulation_disclosure_financial": {
        "type": "array", 
        "description": "Новости о регулировании раскрытия информации финансовыми организациями",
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
      "macroprudential_policy": {
        "type": "array",
        "description": "Новости о макропруденциальной политике и стресс-тестировании",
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
      "monetary_policy": {
        "type": "array",
        "description": "Новости о денежно-кредитной политике",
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
      "taxonomy_instruments": {
        "type": "array",
        "description": "Новости о таксономии финансовых инструментов устойчивого развития",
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
      "verification_systems": {
        "type": "array",
        "description": "Новости о системах верификации инструментов",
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
      "exchange_activities": {
        "type": "array",
        "description": "Новости о деятельности бирж",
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
      "central_bank_policy": {
        "type": "array",
        "description": "Новости о собственной политике центральных банков",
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
      "carbon_regulation": {
        "type": "array",
        "description": "Новости об углеродном регулировании",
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
      "market_stimulation": {
        "type": "array",
        "description": "Новости о стимулировании развития рынка финансирования устойчивого развития",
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
      "sustainability_ratings": {
        "type": "array",
        "description": "Новости о рейтингах в области устойчивого развития",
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
    "required": ["regulation_disclosure_pao", "regulation_disclosure_financial", "macroprudential_policy", "monetary_policy", "taxonomy_instruments", "verification_systems", "exchange_activities", "central_bank_policy", "carbon_regulation", "market_stimulation", "sustainability_ratings"]
  },
  "type": "json"
};

/**
 * Создает задачу поиска новостей в Parallel Task API
 */
function createParallelTask(selectedSectionIds, startDate, endDate) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('PARALLEL_API_KEY');
  
  if (!apiKey) {
    throw new Error('PARALLEL_API_KEY не настроен в свойствах скрипта');
  }
  
  // Получаем названия выбранных разделов
  const selectedSections = SECTION_MAPPING.filter(section => 
    selectedSectionIds.includes(section.id)
  );
  
  const sectionNames = selectedSections.map(section => section.name);
  
  // Формируем промпт для поиска (обновленный с требованиями к summary)
  const taskInput = `Найди новости об устойчивом развитии с ${startDate} по ${endDate}.
Обязательно раздели результаты по следующим категориям: ${sectionNames.join('; ')}.

ВАЖНЫЕ ТРЕБОВАНИЯ:
- ВСЕ РЕЗУЛЬТАТЫ ДОЛЖНЫ БЫТЬ НА РУССКОМ ЯЗЫКЕ
- Для каждой новости укажи заголовок, развернутое описание, ссылку на источник, дату публикации, название источника
- SUMMARY должно быть РАЗВЕРНУТЫМ: 5-7 предложений с ключевыми деталями, цифрами, датами, именами
- Summary должно давать полное представление о сути новости без необходимости переходить по ссылке
- Включай в summary конкретные факты, статистику, решения, если они есть в новости
- Игнорируй новости не относящиеся к устойчивому развитию
- Приоритет отдавай качественным источникам: официальные сайты, крупные СМИ, регуляторы, международные организации`;

  // Подготавливаем данные для API
  const payload = {
    "task_spec": {
      "output_schema": OUTPUT_SCHEMA
    },
    "input": taskInput,
    "processor": "ultra" // Используем ultra для максимального качества
  };
  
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
 * Обрабатывает результат API и записывает в Google Sheets в правильном порядке
 * ИСПРАВЛЕННАЯ ВЕРСИЯ с корректной обработкой Basis
 */
function processAndWriteResults(apiResult, resultSheetName) {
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
  
  // Очищаем лист (кроме заголовков)
  const lastRow = resultSheet.getLastRow();
  if (lastRow > 1) {
    resultSheet.deleteRows(2, lastRow - 1);
  }
  
  const rowsToWrite = [];
  
  // Обрабатываем разделы в правильном порядке согласно SECTION_MAPPING
  SECTION_MAPPING.forEach(section => {
    const sectionData = results[section.schemaField];
    
    if (sectionData && Array.isArray(sectionData) && sectionData.length > 0) {
      sectionData.forEach(news => {
        rowsToWrite.push([
          section.name,              // Раздел
          news.title || '',          // Заголовок
          news.source || '',         // Источник
          news.date || '',           // Дата публикации
          'Высокая',                 // Релевантность (заглушка)
          news.url || '',            // URL
          news.summary || ''         // Примечания (краткое изложение)
        ]);
      });
    }
  });
  
  // Записываем основные данные
  if (rowsToWrite.length > 0) {
    const range = resultSheet.getRange(2, 1, rowsToWrite.length, 7);
    range.setValues(rowsToWrite);
    console.log(`Записано ${rowsToWrite.length} новостей в лист ${resultSheetName}`);
  }
  
  // Добавляем разделитель и Basis в конец
  if (basis && Array.isArray(basis) && basis.length > 0) {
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
  resultSheet.setColumnWidth(2, 300);  // Заголовок  
  resultSheet.setColumnWidth(3, 150);  // Источник
  resultSheet.setColumnWidth(4, 120);  // Дата
  resultSheet.setColumnWidth(5, 100);  // Релевантность
  resultSheet.setColumnWidth(6, 200);  // URL
  resultSheet.setColumnWidth(7, 400);  // Примечания

  // Включаем перенос текста для удобочитаемости
  const allDataRange = resultSheet.getRange(1, 1, resultSheet.getLastRow(), 7);
  allDataRange.setWrap(true);
}

/**
 * Вспомогательная функция для получения мэппинга разделов
 */
function getSectionMapping() {
  return SECTION_MAPPING;
}