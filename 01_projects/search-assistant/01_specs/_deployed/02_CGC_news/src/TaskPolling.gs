// TaskPolling.gs - Триггер для проверки статуса задач

/**
 * Устанавливает триггер для периодической проверки задач (если еще не установлен)
 */
function setupTaskPollingTrigger() {
  // Проверяем, есть ли уже триггер
  const triggers = ScriptApp.getProjectTriggers();
  const existingTrigger = triggers.find(trigger => 
    trigger.getHandlerFunction() === 'checkTasksStatus'
  );
  
  if (!existingTrigger) {
    // Создаем триггер каждые 3 минуты
    ScriptApp.newTrigger('checkTasksStatus')
      .timeBased()
      .everyMinutes(1)
      .create();
    
    console.log('Триггер поллинга задач установлен');
  } else {
    console.log('Триггер поллинга задач уже существует');
  }
}

/**
 * Основная функция триггера - проверяет статус всех активных задач
 * Вызывается автоматически каждые 3 минуты
 */
function checkTasksStatus() {
  console.log('Запуск проверки статуса задач...');
  
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const searchSheet = spreadsheet.getSheetByName('Поиски');
    
    if (!searchSheet) {
      console.log('Лист "Поиски" не найден');
      return;
    }
    
    const data = searchSheet.getDataRange().getValues();
    let activeTasks = 0;
    let completedTasks = 0;
    
    // Проходим по всем строкам (пропускаем заголовок)
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const status = row[4]; // Колонка E - Статус
      const taskCell = row[7]; // Колонка H - JSON состояния задач
      
      // Проверяем только задачи со статусом "Выполняется"
      if (status === 'Выполняется' && taskCell) {
        activeTasks++;
        
        try {
          const state = parseTaskState(taskCell);
          if (!state || !Array.isArray(state.runs) || state.runs.length === 0) {
            console.log('Пустое или некорректное состояние задач в колонке H');
            continue;
          }

          let allCompletedOrFailed = true;
          let anyCompletedThisTick = false;
          let errorsCount = 0;
          
          for (let r = 0; r < state.runs.length; r++) {
            const run = state.runs[r];
            if (run.processed) continue; // уже обработан
            
            const taskStatus = checkParallelTaskStatus(run.id);
            console.log(`Задача ${run.id}: статус ${taskStatus.status}`);
            
            if (taskStatus.status === 'completed') {
              processCompletedTask(run.id, i + 1, searchSheet, /*appendMode*/ true);
              run.processed = true;
              anyCompletedThisTick = true;
            } else if (taskStatus.status === 'failed') {
              errorsCount++;
              run.processed = true; // считаем закрытой с ошибкой, чтобы не зациклиться
            } else if (taskStatus.is_active) {
              allCompletedOrFailed = false;
            } else if (!taskStatus.is_active) {
              // неактивна по другой причине — считаем завершённой
              run.processed = true;
            }
            
            Utilities.sleep(400); // пауза между запросами
          }

          // Сохраняем обновлённое состояние в колонку H
          searchSheet.getRange(i + 1, 8).setValue(JSON.stringify(state));

          // Если все run закрыты (processed=true)
          const allProcessed = state.runs.every(rn => rn.processed === true);
          if (allProcessed) {
            // Если ещё не добавляли Basis — агрегируем basis со всех run'ов и пишем единожды
            if (!state.basisAppended) {
              try {
                const aggregatedBasis = [];
                state.runs.forEach(rn => {
                  try {
                    const res = getParallelTaskResult(rn.id);
                    const b = res && res.output ? res.output.basis : null;
                    if (b && Array.isArray(b) && b.length > 0) {
                      b.forEach(item => aggregatedBasis.push(item));
                    }
                  } catch (e) {
                    console.error(`Ошибка получения Basis для ${rn.id}:`, e.message);
                  }
                });
                if (aggregatedBasis.length > 0) {
                  appendBasisList(aggregatedBasis, i + 1, searchSheet);
                }
                state.basisAppended = true;
                searchSheet.getRange(i + 1, 8).setValue(JSON.stringify(state));
              } catch (e) {
                console.error('Ошибка агрегирования Basis:', e.message);
              }
            }

            // Финализируем строку
            const endTime = new Date();
            const startTime = searchSheet.getRange(i + 1, 1).getValue();
            const duration = Math.round((endTime - startTime) / 1000);
            searchSheet.getRange(i + 1, 5).setValue(errorsCount > 0 ? 'Завершен (частично)' : 'Завершен');
            searchSheet.getRange(i + 1, 7).setValue(`${Math.floor(duration / 60)} мин ${duration % 60} сек`);
            completedTasks++;
          }
          
          // Иначе остаёмся в статусе Выполняется
          
        } catch (error) {
          console.error(`Ошибка проверки задачи ${taskId}:`, error.message);
          
          // Если API недоступен, оставляем статус как есть
          // Если это ошибка задачи, помечаем как ошибку
          if (error.message.includes('Ошибка проверки статуса')) {
            searchSheet.getRange(i + 1, 5).setValue('Ошибка');
            searchSheet.getRange(i + 1, 7).setValue(`API ошибка: ${error.message}`);
          }
        }
        
        // Небольшая пауза между запросами к API
        Utilities.sleep(1000);
      }
    }
    
    console.log(`Проверка завершена. Активных задач: ${activeTasks}, завершено: ${completedTasks}`);
    
    // Если нет активных задач, можно удалить триггер (опционально)
    if (activeTasks === 0) {
      console.log('Активных задач нет');
      removeTaskPollingTrigger();
    }
    
  } catch (error) {
    console.error('Ошибка в checkTasksStatus:', error.message);
  }
}

/**
 * Обрабатывает завершенную задачу
 * @param {string} taskId - ID задачи
 * @param {number} rowIndex - Индекс строки в листе "Поиски"
 * @param {GoogleAppsScript.Spreadsheet.Sheet} searchSheet - Лист "Поиски"
 */
function processCompletedTask(taskId, rowIndex, searchSheet, appendMode) {
  try {
    console.log(`Обработка завершенной задачи ${taskId}...`);
    
    // Получаем результат задачи
    const taskResult = getParallelTaskResult(taskId);
    
    // Получаем название листа результатов из строки
    const resultSheetName = searchSheet.getRange(rowIndex, 6).getDisplayValue();
    
    if (!resultSheetName) {
      throw new Error('Не найдено название листа результатов');
    }
    
    // Записываем результаты в лист (appendMode=true добавляет без очистки и без Basis)
    processAndWriteResults(taskResult, resultSheetName, appendMode === true);
    
    // Статус/время не финализируем здесь при appendMode; общий финал делается в checkTasksStatus
    if (appendMode !== true) {
      const endTime = new Date();
      const startTime = searchSheet.getRange(rowIndex, 1).getValue();
      const duration = Math.round((endTime - startTime) / 1000);
      searchSheet.getRange(rowIndex, 5).setValue('Завершен');
      searchSheet.getRange(rowIndex, 7).setValue(`${Math.floor(duration / 60)} мин ${duration % 60} сек`);
    }
    console.log(`Задача ${taskId} успешно обработана`);
    
  } catch (error) {
    console.error(`Ошибка обработки завершенной задачи ${taskId}:`, error.message);
    
    // Помечаем как ошибку
    searchSheet.getRange(rowIndex, 5).setValue('Ошибка обработки');
    searchSheet.getRange(rowIndex, 7).setValue(`Ошибка: ${error.message}`);
  }
}

/**
 * Удаляет триггер поллинга (если нужно остановить автоматическую проверку)
 */
function removeTaskPollingTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  
  triggers.forEach(trigger => {
    if (trigger.getHandlerFunction() === 'checkTasksStatus') {
      ScriptApp.deleteTrigger(trigger);
      console.log('Триггер поллинга задач удален');
    }
  });
}

/**
 * Вспомогательная функция для ручного запуска проверки статуса
 */
function manualCheckTasksStatus() {
  console.log('Ручной запуск проверки статуса задач');
  checkTasksStatus();
}

// Парсинг JSON из ячейки H (терпим строку с одиночным ID на случай ручного ввода)
function parseTaskState(taskCell) {
  try {
    if (!taskCell) return null;
    if (typeof taskCell === 'string') {
      const trimmed = taskCell.trim();
      if (!trimmed) return null;
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return { runs: parsed.map(id => ({ id, processed: false })) };
        }
        return parsed;
      }
      // Просто ID без JSON
      return { runs: [{ id: trimmed, processed: false }] };
    }
    // Если пришёл нестроковый тип (редко), пробуем напрямую
    return JSON.parse(String(taskCell));
  } catch (e) {
    console.error('parseTaskState error:', e.message);
    return null;
  }
}

// Добавление только Basis после завершения всех задач
function appendBasisOnly(taskResult, rowIndex, searchSheet) {
  const resultSheetName = searchSheet.getRange(rowIndex, 6).getDisplayValue();
  if (!resultSheetName) return;
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const resultSheet = spreadsheet.getSheetByName(resultSheetName);
  if (!resultSheet) return;
  const apiResult = taskResult;
  const basis = apiResult && apiResult.output ? apiResult.output.basis : null;
  if (!basis || !Array.isArray(basis) || basis.length === 0) return;
  
  // Вставляем секцию Basis в конец, используя уже существующую логику заголовков
  const currentLastRow = resultSheet.getLastRow();
  const separatorRow = currentLastRow + 2;
  resultSheet.getRange(separatorRow, 1, 1, 7).setValues([[
    'ИСТОЧНИКИ И ОБОСНОВАНИЯ', '', '', '', '', '', ''
  ]]);
  resultSheet.getRange(separatorRow, 1, 1, 7).setFontWeight('bold').setBackground('#e6f3ff');

  const basisHeaderRow = separatorRow + 1;
  resultSheet.getRange(basisHeaderRow, 1, 1, 7).setValues([[
    'Раздел', 'Обоснование', 'Источник', 'Цитата', 'Уверенность', 'URL', 'Примечания'
  ]]);
  resultSheet.getRange(basisHeaderRow, 1, 1, 7).setFontWeight('bold').setBackground('#f0f0f0');

  const sectionMapping = getSectionMapping();
  const normalizeFieldName = function(field) {
    try {
      const last = String(field || '').split('.').pop();
      return last.replace(/\[[^\]]*\]/g, '');
    } catch (e) { return String(field || ''); }
  };
  const basisRows = [];
  basis.forEach(basisItem => {
    const fieldName = normalizeFieldName(basisItem.field || '');
    const reasoning = basisItem.reasoning || '';
    const confidence = basisItem.confidence || '';
    let mapping = sectionMapping.find(s => s.schemaField === fieldName);
    if (!mapping) {
      // fallback: частичное совпадение
      mapping = sectionMapping.find(s => fieldName.includes(s.schemaField) || s.schemaField.includes(fieldName));
    }
    const sectionName = mapping ? mapping.name : fieldName;
    if (basisItem.citations && Array.isArray(basisItem.citations) && basisItem.citations.length > 0) {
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
    } else if (reasoning) {
      basisRows.push([
        sectionName,
        reasoning,
        'Без конкретных источников',
        '',
        confidence,
        '',
        'Общий анализ периода'
      ]);
    }
  });

  if (basisRows.length > 0) {
    const basisDataStartRow = basisHeaderRow + 1;
    resultSheet.getRange(basisDataStartRow, 1, basisRows.length, 7).setValues(basisRows);
  }
}

// Агрегированная запись списка Basis (по всем задачам) одним блоком
function appendBasisList(basisList, rowIndex, searchSheet) {
  const resultSheetName = searchSheet.getRange(rowIndex, 6).getDisplayValue();
  if (!resultSheetName) return;
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const resultSheet = spreadsheet.getSheetByName(resultSheetName);
  if (!resultSheet) return;
  if (!basisList || !Array.isArray(basisList) || basisList.length === 0) return;

  const currentLastRow = resultSheet.getLastRow();
  const separatorRow = currentLastRow + 2;
  resultSheet.getRange(separatorRow, 1, 1, 7).setValues([[
    'ИСТОЧНИКИ И ОБОСНОВАНИЯ', '', '', '', '', '', ''
  ]]);
  resultSheet.getRange(separatorRow, 1, 1, 7).setFontWeight('bold').setBackground('#e6f3ff');

  const basisHeaderRow = separatorRow + 1;
  resultSheet.getRange(basisHeaderRow, 1, 1, 7).setValues([[
    'Раздел', 'Обоснование', 'Источник', 'Цитата', 'Уверенность', 'URL', 'Примечания'
  ]]);
  resultSheet.getRange(basisHeaderRow, 1, 1, 7).setFontWeight('bold').setBackground('#f0f0f0');

  const sectionMapping = getSectionMapping();
  const normalizeFieldName = function(field) {
    try {
      const last = String(field || '').split('.').pop();
      return last.replace(/\[[^\]]*\]/g, '');
    } catch (e) { return String(field || ''); }
  };
  const basisRows = [];
  basisList.forEach(basisItem => {
    const fieldName = normalizeFieldName(basisItem.field || '');
    const reasoning = basisItem.reasoning || '';
    const confidence = basisItem.confidence || '';
    let mapping = sectionMapping.find(s => s.schemaField === fieldName);
    if (!mapping) {
      mapping = sectionMapping.find(s => fieldName.includes(s.schemaField) || s.schemaField.includes(fieldName));
    }
    const sectionName = mapping ? mapping.name : fieldName;
    if (basisItem.citations && Array.isArray(basisItem.citations) && basisItem.citations.length > 0) {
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
    } else if (reasoning) {
      basisRows.push([
        sectionName,
        reasoning,
        'Без конкретных источников',
        '',
        confidence,
        '',
        'Общий анализ периода'
      ]);
    }
  });

  if (basisRows.length > 0) {
    const basisDataStartRow = basisHeaderRow + 1;
    resultSheet.getRange(basisDataStartRow, 1, basisRows.length, 7).setValues(basisRows);
    console.log(`Записано ${basisRows.length} записей Basis (агрегировано по всем задачам)`);
  }
}