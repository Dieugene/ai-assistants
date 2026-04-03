// Code.gs - Основной файл Apps Script

function doGet() {
  return HtmlService.createHtmlOutputFromFile('form')
    .setTitle('Поиск новостей по устойчивому развитию')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  // Инициализация настроек при первом открытии
  initializeSettings();
}

function initializeSettings() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  
  // Проверяем, есть ли лист настроек
  let settingsSheet = spreadsheet.getSheetByName('Настройки');
  if (!settingsSheet) {
    settingsSheet = spreadsheet.insertSheet('Настройки');
  }
  
  // Проверяем, заполнены ли настройки
  if (settingsSheet.getRange('A1').getValue() === '') {
    // Заполняем заголовки
    settingsSheet.getRange('A1:C1').setValues([['ID', 'Название раздела', 'Активен']]);
    
    // Разделы
    const sections = [
      'Регулирование раскрытия информации (ПАО, крупные непубличные компании)',
      'Регулирование раскрытия информации финансовыми организациями',
      'Макропруденциальная политика, сценарный анализ, пруденциальное регулирование, стресс-тестирование',
      'Вопросы денежно-кредитной политики',
      'Таксономии финансовых инструментов устойчивого развития',
      'Системы верификации инструментов',
      'Деятельность бирж',
      'Собственная политика центральных банков',
      'Углеродное регулирование',
      'Стимулирование развития рынка финансирования устойчивого развития',
      'Рейтинги в области устойчивого развития'
    ];
    
    // Заполняем разделы
    for (let i = 0; i < sections.length; i++) {
      settingsSheet.getRange(i + 2, 1).setValue(i + 1); // ID
      settingsSheet.getRange(i + 2, 2).setValue(sections[i]); // Название
      settingsSheet.getRange(i + 2, 3).setValue(true); // Активен
    }
    
    // Форматирование
    settingsSheet.getRange('A1:C1').setFontWeight('bold');
    settingsSheet.autoResizeColumns(1, 3);
  }
  
  // Проверяем лист поисков
  let searchSheet = spreadsheet.getSheetByName('Поиски');
  if (!searchSheet) {
    searchSheet = spreadsheet.insertSheet('Поиски');
    searchSheet.getRange('A1:H1').setValues([
      ['Дата запуска', 'Пользователь', 'Дата начала', 'Дата окончания', 'Статус', 'Лист результатов', 'Время выполнения', 'Task ID']
    ]);
    searchSheet.getRange('A1:H1').setFontWeight('bold');
    searchSheet.autoResizeColumns(1, 8);
  }
}

function getSections() {
  const settingsSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Настройки');
  const data = settingsSheet.getRange('A2:C12').getValues(); // 11 разделов
  
  return data
    .filter(row => row[2] === true) // Только активные
    .map(row => ({
      id: row[0],
      name: row[1]
    }));
}

function getCurrentUser() {
  try {
    const email = Session.getActiveUser().getEmail();
    return email || 'Не авторизован';
  } catch (e) {
    return 'Не авторизован';
  }
}

function checkActiveSearch() {
  const searchSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Поиски');
  const data = searchSheet.getDataRange().getValues();
  
  // Проверяем, есть ли активные поиски (статус "Выполняется")
  for (let i = 1; i < data.length; i++) {
    if (data[i][4] === 'Выполняется') { // Колонка E - Статус
      return {
        hasActive: true,
        startTime: data[i][0],
        user: data[i][1]
      };
    }
  }
  
  return { hasActive: false };
}

function resetActiveSearches() {
  const searchSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Поиски');
  const data = searchSheet.getDataRange().getValues();
  
  // Находим все строки со статусом "Выполняется" и меняем на "Прерван"
  for (let i = 1; i < data.length; i++) {
    if (data[i][4] === 'Выполняется') { // Колонка E - Статус
      searchSheet.getRange(i + 1, 5).setValue('Прерван (тестирование)');
    }
  }
  
  return 'Все активные поиски сброшены';
}

function startSearch(searchData) {
  const { selectedSections, startDate, endDate } = searchData;
  
  // ВРЕМЕННО ОТКЛЮЧЕНО ДЛЯ ТЕСТИРОВАНИЯ
  // Проверяем, нет ли активного поиска
  // const activeCheck = checkActiveSearch();
  // if (activeCheck.hasActive) {
  //   throw new Error(`Поиск уже выполняется! Запущен пользователем ${activeCheck.user} в ${activeCheck.startTime}`);
  // }
  
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const searchSheet = spreadsheet.getSheetByName('Поиски');
  const user = getCurrentUser();
  const timestamp = new Date();
  
  // Создаем уникальное имя листа для результатов
  const resultSheetName = `Поиск_${Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss')}`;
  
  try {
    // Создаем задачу в Parallel API
    console.log('Создание задачи в Parallel API...');
    const parallelTask = createParallelTask(selectedSections, startDate, endDate);
    
    console.log(`Задача создана: ${parallelTask.task_id}, статус: ${parallelTask.status}`);
    
    // Создаем лист результатов
    const resultSheet = spreadsheet.insertSheet(resultSheetName);
    
    // Теперь можем получить его ID для ссылки
    const spreadsheetUrl = spreadsheet.getUrl();
    const sheetId = resultSheet.getSheetId();
    // Исправляем формулу ссылки - используем точку с запятой для русской локали
    const linkFormula = `=HYPERLINK("${spreadsheetUrl}#gid=${sheetId}";"${resultSheetName}")`;
    
    // Записываем в лог поисков (обновленная структура с task_id)
    const newRow = searchSheet.getLastRow() + 1;
    searchSheet.getRange(newRow, 1, 1, 8).setValues([[
      timestamp,                    // A: Дата запуска
      user,                        // B: Пользователь
      new Date(startDate),         // C: Дата начала
      new Date(endDate),           // D: Дата окончания
      'Выполняется',               // E: Статус
      '',                          // F: Лист результатов (заполним ссылкой)
      '',                          // G: Время выполнения (заполним потом)
      parallelTask.task_id         // H: task_id от Parallel API
    ]]);
    
    // Устанавливаем ссылку формулой
    searchSheet.getRange(newRow, 6).setFormula(linkFormula);
    
    // Настраиваем заголовки листа результатов
    resultSheet.getRange('A1:G1').setValues([
      ['Раздел', 'Заголовок', 'Источник', 'Дата публикации', 'Релевантность', 'URL', 'Примечания']
    ]);
    resultSheet.getRange('A1:G1').setFontWeight('bold');
    
    // Устанавливаем триггер поллинга (если еще не установлен)
    setupTaskPollingTrigger();
    
    return {
      success: true,
      message: `Поиск запущен! Задача создана в Parallel API (ID: ${parallelTask.task_id}). Результаты появятся через 5-15 минут.`,
      resultSheet: resultSheetName,
      resultSheetUrl: `${spreadsheetUrl}#gid=${sheetId}`,
      taskId: parallelTask.task_id
    };
    
  } catch (error) {
    console.error('Ошибка создания задачи в Parallel API:', error.message);
    
    // Если не удалось создать задачу в Parallel API, все равно создаем запись с ошибкой
    const resultSheet = spreadsheet.insertSheet(resultSheetName);
    const spreadsheetUrl = spreadsheet.getUrl();
    const sheetId = resultSheet.getSheetId();
    const linkFormula = `=HYPERLINK("${spreadsheetUrl}#gid=${sheetId}";"${resultSheetName}")`;
    
    const newRow = searchSheet.getLastRow() + 1;
    searchSheet.getRange(newRow, 1, 1, 8).setValues([[
      timestamp,
      user,
      new Date(startDate),
      new Date(endDate),
      'Ошибка создания',
      '',
      `Ошибка API: ${error.message}`,
      ''
    ]]);
    
    searchSheet.getRange(newRow, 6).setFormula(linkFormula);
    
    // Настраиваем заголовки листа результатов
    resultSheet.getRange('A1:G1').setValues([
      ['Раздел', 'Заголовок', 'Источник', 'Дата публикации', 'Релевантность', 'URL', 'Примечания']
    ]);
    resultSheet.getRange('A1:G1').setFontWeight('bold');
    
    // Добавляем строку с ошибкой
    resultSheet.getRange('A2:G2').setValues([
      ['Ошибка', 'Не удалось создать задачу в Parallel API', 'Система', new Date(), 'Н/Д', '', error.message]
    ]);
    
    throw new Error(`Ошибка создания задачи: ${error.message}`);
  }
}

