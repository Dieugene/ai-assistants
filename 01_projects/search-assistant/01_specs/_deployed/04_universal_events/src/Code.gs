// Code.js - Основной файл Apps Script для поиска мероприятий

const RESULTS_HEADER_ROW = 6;
const RESULTS_DATA_START_ROW = RESULTS_HEADER_ROW + 1;

function doGet() {
  return HtmlService.createHtmlOutputFromFile('form')
    .setTitle('Универсальный поиск мероприятий')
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
  const {
    startDate,
    endDate,
    processor,
    theme: providedTheme,
    scope: providedScope
  } = searchData;
  
  const fallbackTheme = typeof DEFAULT_THEME_TEXT !== 'undefined' ? DEFAULT_THEME_TEXT : '';
  const fallbackScope = typeof DEFAULT_SCOPE_TEXT !== 'undefined' ? DEFAULT_SCOPE_TEXT : '';
  const searchTheme = (providedTheme || '').trim() || fallbackTheme;
  const searchScope = (providedScope || '').trim() || fallbackScope;
  
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const searchSheet = spreadsheet.getSheetByName('Поиски');
  const user = getCurrentUser();
  const timestamp = new Date();
  
  // Создаем уникальное имя листа для результатов
  const resultSheetName = `Мероприятия_${Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss')}`;
  
  try {
    // Создаем задачу в Parallel API
    console.log('Создание задачи в Parallel API...');
    const parallelTask = createParallelTask({
      startDate,
      endDate,
      processor,
      theme: searchTheme,
      scope: searchScope
    });
    
    console.log(`Задача создана: ${parallelTask.task_id}, статус: ${parallelTask.status}`);
    
    // Создаем лист результатов
    const resultSheet = spreadsheet.insertSheet(resultSheetName);
    prepareResultSheet(resultSheet, {
      theme: searchTheme,
      scope: searchScope,
      startDate,
      endDate
    });
    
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
    prepareResultSheet(resultSheet, {
      theme: searchTheme,
      scope: searchScope,
      startDate,
      endDate
    });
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
    
    // Добавляем строку с ошибкой
    resultSheet.getRange(RESULTS_DATA_START_ROW, 1, 1, 8).setValues([
      ['Ошибка', 'Не удалось создать задачу в Parallel API', '', '', '', '', '', error.message]
    ]);
    
    throw new Error(`Ошибка создания задачи: ${error.message}`);
  }
}

function prepareResultSheet(resultSheet, { theme, scope, startDate, endDate }) {
  const timezone = Session.getScriptTimeZone();
  const periodText = formatPeriodText(startDate, endDate, timezone);
  
  const headerRange = resultSheet.getRange('A1:B1');
  headerRange.merge();
  headerRange.setValue('Параметры поиска');
  headerRange.setFontWeight('bold');
  headerRange.setHorizontalAlignment('center');
  headerRange.setBackground('#e8f0fe');
  
  resultSheet.getRange('A2:B4').setValues([
    ['Тематика поиска', theme],
    ['Организаторы и область', scope],
    ['Период', periodText]
  ]);
  resultSheet.getRange('A2:A4').setFontWeight('bold');
  resultSheet.getRange('A1:B4').setWrap(true);
  
  resultSheet.getRange('A5:H5').clearContent();
  
  resultSheet.getRange(RESULTS_HEADER_ROW, 1, 1, 8).setValues([
    ['Организатор', 'Мероприятие', 'Дата', 'Место', 'Ссылка', 'Стоимость', 'Контакты', 'Описание повестки']
  ]);
  resultSheet.getRange(RESULTS_HEADER_ROW, 1, 1, 8).setFontWeight('bold');
  resultSheet.getRange(RESULTS_HEADER_ROW, 1, 1, 8).setBackground('#f0f0f0');
}

function formatPeriodText(startDate, endDate, timezone) {
  if (!startDate && !endDate) {
    return 'Период не указан';
  }
  
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;
  const format = date => Utilities.formatDate(date, timezone, 'dd.MM.yyyy');
  const isValidDate = date => date instanceof Date && !isNaN(date.getTime());
  
  const hasStart = isValidDate(start);
  const hasEnd = isValidDate(end);
  
  if (hasStart && hasEnd) {
    const startFormatted = format(start);
    const endFormatted = format(end);
    return startFormatted === endFormatted
      ? startFormatted
      : `${startFormatted} — ${endFormatted}`;
  }
  
  if (hasStart) {
    return `С ${format(start)}`;
  }
  
  if (hasEnd) {
    return `По ${format(end)}`;
  }
  
  return 'Период не удалось распознать';
}
