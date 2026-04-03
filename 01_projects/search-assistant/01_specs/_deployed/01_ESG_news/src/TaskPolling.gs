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
      const taskId = row[7]; // Колонка H - task_id (добавим в основной код)
      
      // Проверяем только задачи со статусом "Выполняется"
      if (status === 'Выполняется' && taskId) {
        activeTasks++;
        
        try {
          // Проверяем статус задачи в Parallel API
          const taskStatus = checkParallelTaskStatus(taskId);
          
          console.log(`Задача ${taskId}: статус ${taskStatus.status}`);
          
          if (taskStatus.status === 'completed') {
            // Задача выполнена - получаем результат
            processCompletedTask(taskId, i + 1, searchSheet);
            completedTasks++;
            
          } else if (taskStatus.status === 'failed') {
            // Задача провалилась
            const endTime = new Date();
            searchSheet.getRange(i + 1, 5).setValue('Ошибка'); // Статус
            searchSheet.getRange(i + 1, 7).setValue(`Ошибка: ${taskStatus.warnings?.join(', ') || 'Неизвестная ошибка'}`); // Время выполнения
            
          } else if (!taskStatus.is_active) {
            // Задача неактивна по другим причинам
            searchSheet.getRange(i + 1, 5).setValue('Прервана'); // Статус
          }
          
          // Если есть предупреждения, логируем их
          if (taskStatus.warnings && taskStatus.warnings.length > 0) {
            console.log(`Предупреждения для задачи ${taskId}:`, taskStatus.warnings);
          }
          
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
function processCompletedTask(taskId, rowIndex, searchSheet) {
  try {
    console.log(`Обработка завершенной задачи ${taskId}...`);
    
    // Получаем результат задачи
    const taskResult = getParallelTaskResult(taskId);
    
    // Получаем название листа результатов из строки
    const resultSheetName = searchSheet.getRange(rowIndex, 6).getDisplayValue();
    
    if (!resultSheetName) {
      throw new Error('Не найдено название листа результатов');
    }
    
    // Записываем результаты в лист
    processAndWriteResults(taskResult, resultSheetName);
    
    // Обновляем статус в мастер-листе
    const endTime = new Date();
    const startTime = searchSheet.getRange(rowIndex, 1).getValue(); // Дата запуска
    const duration = Math.round((endTime - startTime) / 1000); // в секундах
    
    searchSheet.getRange(rowIndex, 5).setValue('Завершен'); // Статус
    searchSheet.getRange(rowIndex, 7).setValue(`${Math.floor(duration / 60)} мин ${duration % 60} сек`); // Время выполнения
    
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