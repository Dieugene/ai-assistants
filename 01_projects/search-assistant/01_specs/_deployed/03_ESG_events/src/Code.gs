// Code.js - Основной файл Apps Script для поиска мероприятий

function doGet() {
  return HtmlService.createHtmlOutputFromFile('form')
    .setTitle('Поиск мероприятий по устойчивому развитию')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  // Инициализация настроек при первом открытии
  initializeSettings();
}

function initializeSettings() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  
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

function startSearch(searchData) {
  const { startDate, endDate, processor } = searchData;
  
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const searchSheet = spreadsheet.getSheetByName('Поиски');
  const user = getCurrentUser();
  const timestamp = new Date();
  
  // Создаем уникальное имя листа для результатов
  const resultSheetName = `Мероприятия_${Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss')}`;
  
  try {
    // Создаем задачу в Parallel API
    console.log('Создание задачи в Parallel API...');
    const parallelTask = createParallelTask(startDate, endDate, processor);
    
    console.log(`Задача создана: ${parallelTask.task_id}, статус: ${parallelTask.status}`);
    
    // Создаем лист результатов
    const resultSheet = spreadsheet.insertSheet(resultSheetName);
    
    // Получаем ID листа для ссылки
    const spreadsheetUrl = spreadsheet.getUrl();
    const sheetId = resultSheet.getSheetId();
    const linkFormula = `=HYPERLINK("${spreadsheetUrl}#gid=${sheetId}";"${resultSheetName}")`;
    
    // Записываем в лог поисков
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
    resultSheet.getRange('A1:H1').setValues([
      ['Организатор', 'Мероприятие', 'Дата', 'Место', 'Ссылка', 'Стоимость', 'Контакты', 'Описание повестки']
    ]);
    resultSheet.getRange('A1:H1').setFontWeight('bold');
    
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
    
    // Если не удалось создать задачу, все равно создаем запись с ошибкой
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
    resultSheet.getRange('A1:H1').setValues([
      ['Организатор', 'Мероприятие', 'Дата', 'Место', 'Ссылка', 'Стоимость', 'Контакты', 'Описание повестки']
    ]);
    resultSheet.getRange('A1:H1').setFontWeight('bold');
    
    // Добавляем строку с ошибкой
    resultSheet.getRange('A2:H2').setValues([
      ['Ошибка', 'Не удалось создать задачу в Parallel API', '', '', '', '', '', error.message]
    ]);
    
    throw new Error(`Ошибка создания задачи: ${error.message}`);
  }
}
