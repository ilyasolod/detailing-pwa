/**
 * ============================================================================
 * GOOGLE APPS SCRIPT: БЭКЕНД ДЛЯ САЙТА ДЕТЕЙЛИНГА (версия 2)
 * ============================================================================
 * Что умеет скрипт:
 * 1. Отдаёт сайту настройки студии и список услуг (action=config)
 * 2. Считает свободные слоты с учётом длительности и числа боксов (action=slots)
 * 3. Принимает заявку, защищает от двойных записей и шлёт email (action=createBooking)
 *
 * ЧТО ИЗМЕНЕНО В ВЕРСИИ 2:
 * - Боксы считаются правильно: проверяется, сколько записей идут ОДНОВРЕМЕННО,
 *   а не сколько записей просто «задевают» нужное окно времени.
 * - Даты в листах «Записи» и «Блокировки» понимаются в разных написаниях
 *   (2026-11-6, 06.11.2026, 6.11.26, 06/11/2026 — день идёт первым).
 * - Защита от дублей работает 10 минут (раньше было 15 секунд).
 * - Добавлена функция debugDay: помогает увидеть, что скрипт «видит» в таблице.
 * - Даты в таблице и в письме владельцу пишутся по-европейски: 15.11.2026.
 *   (Внутри, между сайтом и скриптом, дата по-прежнему идёт как 2026-11-15:
 *   это технический формат, его менять нельзя, иначе сайт перестанет работать.)
 */

// Имена листов (поиск нечувствителен к регистру и мелким опечаткам)
var SHEET_NAMES_SETTINGS = ['Настройки', 'Настройка', 'Settings'];
var SHEET_NAMES_SERVICES = ['Услуги', 'Услуга', 'Services'];
var SHEET_NAMES_BOOKINGS = ['Записи', 'Запись', 'Брони', 'Bookings'];
var SHEET_NAMES_BLOCKS   = ['Блокировки', 'Блокировка', 'Выходные', 'График', 'Blocks'];

// Параметры защиты
var DUPLICATE_WINDOW_MIN = 10;   // В течение скольки минут повторная такая же заявка считается дублем
var RATE_LIMIT_PER_HOUR = 4;     // Сколько заявок в час можно с одного телефона

/**
 * Обработка GET-запросов (когда сайт читает настройки или свободные слоты)
 */
function doGet(e) {
  try {
    var params = e && e.parameter ? e.parameter : {};
    var action = params.action || 'config';

    if (action === 'config') {
      return handleGetConfig();
    } else if (action === 'slots') {
      return handleGetSlots(params);
    } else {
      return jsonResponse({
        ok: false,
        error: 'INVALID_ACTION',
        message: 'Неизвестное действие: ' + action
      });
    }
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: 'SERVER_ERROR',
      message: 'Ошибка сервера: ' + err.message
    });
  }
}

/**
 * Обработка POST-запросов (когда клиент отправляет новую запись)
 */
function doPost(e) {
  try {
    var rawData = e && e.postData && e.postData.contents ? e.postData.contents : '';
    if (!rawData) {
      return jsonResponse({
        ok: false,
        error: 'EMPTY_BODY',
        message: 'Тело запроса пустое'
      });
    }

    var payload = {};
    try {
      payload = JSON.parse(rawData);
    } catch (parseErr) {
      return jsonResponse({
        ok: false,
        error: 'INVALID_JSON',
        message: 'Неверный формат JSON в запросе'
      });
    }

    var action = payload.action || 'createBooking';
    if (action === 'createBooking') {
      return handleCreateBooking(payload);
    } else {
      return jsonResponse({
        ok: false,
        error: 'INVALID_ACTION',
        message: 'Неизвестное действие: ' + action
      });
    }
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: 'SERVER_ERROR',
      message: 'Ошибка при сохранении заявки: ' + err.message
    });
  }
}

// ============================================================================
// 1. ПОЛУЧЕНИЕ НАСТРОЕК И УСЛУГ (action=config)
// ============================================================================
function handleGetConfig() {
  // Читаем напрямую из таблицы, чтобы любые изменения сразу были видны на сайте
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var settings = resolveSettings(ss);
  var services = readActiveServices(ss);

  return jsonResponse({
    ok: true,
    data: {
      studioName: settings.studioName,
      whatsapp: settings.whatsapp,
      ownerEmail: settings.ownerEmail,
      openTime: settings.openTime,
      closeTime: settings.closeTime,
      slotStepMin: settings.slotStepMin,
      boxesCount: settings.boxesCount,
      maxDaysAhead: settings.maxDaysAhead,
      services: services
    }
  });
}

// ============================================================================
// 2. ВЫЧИСЛЕНИЕ СВОБОДНЫХ СЛОТОВ (action=slots)
// ============================================================================
function handleGetSlots(params) {
  var dateStr = params.date; // Формат: YYYY-MM-DD
  var serviceIdsParam = params.services || ''; // ID через запятую: srv-1,srv-2

  if (!dateStr || !isValidDateString(dateStr)) {
    return jsonResponse({
      ok: false,
      error: 'VALIDATION',
      message: 'Не указана или некорректна дата (ожидается формат YYYY-MM-DD)'
    });
  }

  var selectedServiceIds = serviceIdsParam
    .split(',')
    .map(function(s) { return s.trim(); })
    .filter(Boolean);

  if (selectedServiceIds.length === 0) {
    return jsonResponse({
      ok: false,
      error: 'VALIDATION',
      message: 'Не выбрана ни одна услуга'
    });
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = getTz(ss);
  var settings = resolveSettings(ss);
  var allServices = readAllServices(ss);

  // Считаем сумму и длительность СТРОГО ИЗ ТАБЛИЦЫ
  var totalDuration = 0;
  var totalPrice = 0;
  var validServicesCount = 0;

  for (var i = 0; i < selectedServiceIds.length; i++) {
    var srv = allServices[selectedServiceIds[i]];
    if (srv && srv.active) {
      totalDuration += srv.durationMin;
      totalPrice += srv.price;
      validServicesCount++;
    }
  }

  if (validServicesCount === 0) {
    return jsonResponse({
      ok: false,
      error: 'VALIDATION',
      message: 'Выбранные услуги не найдены или отключены в таблице'
    });
  }

  // Проверяем дату: нельзя выбирать прошедшие дни и дни дальше лимита
  var maxDaysAhead = settings.maxDaysAhead;
  var now = new Date();
  var todayStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  var maxDate = new Date(now.getTime() + maxDaysAhead * 24 * 60 * 60 * 1000);
  var maxDateStr = Utilities.formatDate(maxDate, tz, 'yyyy-MM-dd');

  if (dateStr < todayStr) {
    return jsonResponse({
      ok: true,
      date: dateStr,
      slots: [],
      message: 'Дата уже прошла'
    });
  }

  if (dateStr > maxDateStr) {
    return jsonResponse({
      ok: true,
      date: dateStr,
      slots: [],
      message: 'Запись доступна максимум на ' + maxDaysAhead + ' дней вперёд'
    });
  }

  var stepMin = settings.slotStepMin;
  var boxesCount = settings.boxesCount;
  var openMin = timeStringToMinutes(settings.openTime);
  var closeMin = timeStringToMinutes(settings.closeTime);

  // Читаем блокировки на эту дату
  var blocks = readBlocksForDate(ss, dateStr, openMin, closeMin);

  // Если весь день заблокирован
  for (var b = 0; b < blocks.length; b++) {
    if (blocks[b].fullDay) {
      return jsonResponse({
        ok: true,
        date: dateStr,
        slots: [],
        totalDurationMin: totalDuration,
        totalPrice: totalPrice,
        message: 'День закрыт: ' + (blocks[b].reason || 'Выходной')
      });
    }
  }

  // Читаем существующие активные записи на эту дату
  var bookings = readActiveBookingsForDate(ss, dateStr);

  // Если дата — сегодня, отсекаем прошедшие часы (+ 10 минут запас)
  var currentMinutesToday = -1;
  if (dateStr === todayStr) {
    var currentHour = parseInt(Utilities.formatDate(now, tz, 'HH'), 10);
    var currentMinute = parseInt(Utilities.formatDate(now, tz, 'mm'), 10);
    currentMinutesToday = currentHour * 60 + currentMinute;
  }

  // Генерируем слоты времени с шагом stepMin
  var availableSlots = [];
  var candidateStart = openMin;

  while (candidateStart + totalDuration <= closeMin) {
    var candidateEnd = candidateStart + totalDuration;

    // 1. Если сегодня — слот должен начинаться позже текущего момента
    if (currentMinutesToday >= 0 && candidateStart <= currentMinutesToday + 10) {
      candidateStart += stepMin;
      continue;
    }

    // 2. Проверяем блокировки интервалов
    var isBlocked = false;
    for (var bi = 0; bi < blocks.length; bi++) {
      var blk = blocks[bi];
      if (candidateStart < blk.endMin && candidateEnd > blk.startMin) {
        isBlocked = true;
        break;
      }
    }

    if (isBlocked) {
      candidateStart += stepMin;
      continue;
    }

    // 3. Сколько записей идут ОДНОВРЕМЕННО в самый загруженный момент этого окна?
    var busyBoxes = maxConcurrent(bookings, candidateStart, candidateEnd);

    // Слот свободен, если в любой момент окна есть хотя бы один свободный бокс
    if (busyBoxes < boxesCount) {
      availableSlots.push(minutesToTimeString(candidateStart));
    }

    candidateStart += stepMin;
  }

  return jsonResponse({
    ok: true,
    date: dateStr,
    slots: availableSlots,
    totalDurationMin: totalDuration,
    totalPrice: totalPrice,
    message: availableSlots.length === 0 ? 'Все боксы заняты на выбранную дату' : undefined
  });
}

// ============================================================================
// 3. СОЗДАНИЕ НОВОЙ ЗАПИСИ (action=createBooking)
// ============================================================================
function handleCreateBooking(payload) {
  // 1. Защита-ловушка (Honeypot): скрытое поле website должно быть пустым
  if (payload.website && String(payload.website).trim() !== '') {
    return jsonResponse({
      ok: true,
      data: {
        bookingId: 'DT-SPAM',
        message: 'Заявка принята'
      }
    });
  }

  // 2. Валидация входных данных
  var clientName = (payload.name || '').trim();
  var clientPhone = normalizePhone(payload.phone || '');
  var carMake = (payload.carMake || '').trim();
  var carModel = (payload.carModel || '').trim();
  var dateStr = (payload.date || '').trim();
  var timeStr = (payload.time || '').trim();
  var comment = (payload.comment || '').trim();
  var serviceIds = Array.isArray(payload.serviceIds) ? payload.serviceIds : [];

  if (clientName.length < 2) {
    return jsonResponse({ ok: false, error: 'VALIDATION', message: 'Введите ваше имя (минимум 2 буквы)' });
  }

  if (clientPhone.length < 10) {
    return jsonResponse({ ok: false, error: 'VALIDATION', message: 'Введите корректный номер телефона (не менее 10 цифр)' });
  }

  if (!isValidDateString(dateStr)) {
    return jsonResponse({ ok: false, error: 'VALIDATION', message: 'Некорректная дата бронирования' });
  }

  if (!isValidTimeString(timeStr)) {
    return jsonResponse({ ok: false, error: 'VALIDATION', message: 'Некорректное время бронирования' });
  }

  if (serviceIds.length === 0) {
    return jsonResponse({ ok: false, error: 'VALIDATION', message: 'Выберите хотя бы одну услугу' });
  }

  // 3. Ограничение частоты: не больше RATE_LIMIT_PER_HOUR записей с одного телефона в час
  var cache = CacheService.getScriptCache();
  var rateLimitKey = 'rate_phone_' + clientPhone;
  var currentAttempts = parseInt(cache.get(rateLimitKey) || '0', 10);
  if (currentAttempts >= RATE_LIMIT_PER_HOUR) {
    return jsonResponse({
      ok: false,
      error: 'TOO_MANY_REQUESTS',
      message: 'Слишком много заявок с этого номера. Пожалуйста, подождите или напишите нам в WhatsApp.'
    });
  }

  // 4. Блокировка LockService: пока обрабатывается одна запись, вторая ждёт
  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(15000); // Ждём до 15 секунд

  if (!hasLock) {
    return jsonResponse({
      ok: false,
      error: 'SERVER_BUSY',
      message: 'Сервер сейчас обрабатывает другую запись. Пожалуйста, попробуйте снова через 2-3 секунды.'
    });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tz = getTz(ss);
    var settings = resolveSettings(ss);
    var allServices = readAllServices(ss);

    // Считаем услуги строго из таблицы
    var totalDuration = 0;
    var totalPrice = 0;
    var servicesList = [];

    for (var i = 0; i < serviceIds.length; i++) {
      var srv = allServices[serviceIds[i]];
      if (srv && srv.active) {
        totalDuration += srv.durationMin;
        totalPrice += srv.price;
        servicesList.push(srv.name);
      }
    }

    if (servicesList.length === 0) {
      return jsonResponse({ ok: false, error: 'VALIDATION', message: 'Выбранные услуги не найдены' });
    }

    var startMin = timeStringToMinutes(timeStr);
    var endMin = startMin + totalDuration;
    var endTimeStr = minutesToTimeString(endMin);

    var openMin = timeStringToMinutes(settings.openTime);
    var closeMin = timeStringToMinutes(settings.closeTime);
    var boxesCount = settings.boxesCount;

    // Проверяем рамки рабочего дня
    if (startMin < openMin || endMin > closeMin) {
      return jsonResponse({
        ok: false,
        error: 'OUT_OF_HOURS',
        message: 'Выбранное время выходит за рамки рабочего графика студии (' + settings.openTime + ' – ' + settings.closeTime + ')'
      });
    }

    var bookingsSheet = getSheetByFuzzyName(ss, SHEET_NAMES_BOOKINGS);
    if (!bookingsSheet) {
      throw new Error('Лист «Записи» не найден в таблице');
    }

    // 4.1. Проверяем блокировки на дату
    var blocks = readBlocksForDate(ss, dateStr, openMin, closeMin);
    for (var bi = 0; bi < blocks.length; bi++) {
      var blk = blocks[bi];
      if (blk.fullDay || (startMin < blk.endMin && endMin > blk.startMin)) {
        return jsonResponse({
          ok: false,
          error: 'SLOT_TAKEN',
          message: 'Выбранное время заблокировано владельцем: ' + (blk.reason || 'Выходной')
        });
      }
    }

    // 4.2. Защита от дублей при сетевых сбоях (потерянный ответ):
    // если за последние DUPLICATE_WINDOW_MIN минут уже есть активная запись
    // с тем же телефоном, датой и временем — возвращаем её, а не создаём новую.
    var existingData = bookingsSheet.getDataRange().getValues();
    var windowMs = DUPLICATE_WINDOW_MIN * 60 * 1000;

    for (var ed = existingData.length - 1; ed >= 1; ed--) {
      var row = existingData[ed];
      var rowDate = normalizeDateValue(row[2], ss);
      var rowTime = normalizeTimeValue(row[3], ss);
      var rowPhone = normalizePhone(row[6] || '');
      var rowStatus = String(row[10] || '').trim().toLowerCase();

      if (rowPhone === clientPhone && rowDate === dateStr && rowTime === timeStr && isActiveStatus(rowStatus)) {
        var createdMs = parseCreatedAtMs(row[1], tz);

        if (createdMs > 0 && (Date.now() - createdMs) <= windowMs) {
          return jsonResponse({
            ok: true,
            data: {
              bookingId: String(row[0]).replace(/^'/, ''),
              date: rowDate,
              dateDisplay: isoToDisplayDate(rowDate),
              time: rowTime,
              endTime: normalizeTimeValue(row[4], ss),
              totalPrice: parseFloat(row[9]) || totalPrice,
              totalDurationMin: totalDuration,
              services: servicesList,
              clientName: String(row[5] || clientName),
              clientPhone: rowPhone,
              car: String(row[7] || (carMake + ' ' + carModel).trim())
            }
          });
        }

        return jsonResponse({
          ok: false,
          error: 'SLOT_TAKEN',
          message: 'Вы уже записаны на это время (номер брони ' + String(row[0]) + '). Выберите другое время или свяжитесь с нами в WhatsApp.'
        });
      }
    }

    // 4.3. ПРОВЕРКА ПОД ЗАМКОМ: сколько записей идут одновременно в самый загруженный момент?
    var currentBookings = readActiveBookingsForDate(ss, dateStr);
    var busyBoxes = maxConcurrent(currentBookings, startMin, endMin);

    if (busyBoxes >= boxesCount) {
      return jsonResponse({
        ok: false,
        error: 'SLOT_TAKEN',
        message: 'Все боксы на это время уже заняты (' + busyBoxes + ' из ' + boxesCount + '). Пожалуйста, выберите другое свободное время.'
      });
    }

    // Генерируем номер заявки (DT-1001, DT-1002...)
    var bookingNumber = getNextBookingNumber();
    var nowTimestamp = Utilities.formatDate(new Date(), tz, 'dd.MM.yyyy HH:mm:ss');
    var carFull = (carMake + ' ' + carModel).trim() || 'Не указан';
    var servicesText = servicesList.join(', ');

    // Записываем новую строку в лист «Записи».
    // Сначала колонкам A–E (номер, создано, дата, время, конец) ставим формат
    // «Обычный текст», чтобы Google Таблица не переделала 15.11.2026 в свою дату.
    var newRowIndex = bookingsSheet.getLastRow() + 1;
    bookingsSheet.getRange(newRowIndex, 1, 1, 5).setNumberFormat('@');
    bookingsSheet.getRange(newRowIndex, 1, 1, 12).setValues([[
      bookingNumber,
      nowTimestamp,
      isoToDisplayDate(dateStr),
      timeStr,
      endTimeStr,
      clientName,
      clientPhone,
      carFull,
      servicesText,
      totalPrice,
      'Новая',
      comment
    ]]);

    // Обновляем счётчик попыток для телефона в кэше
    cache.put(rateLimitKey, String(currentAttempts + 1), 3600); // 1 час

    // 5. Отправка email владельцу студии (если письмо не ушло — запись всё равно сохранена)
    var ownerEmail = settings.ownerEmail;
    var studioName = settings.studioName;

    if (ownerEmail && ownerEmail.indexOf('@') > 0) {
      try {
        var emailSubject = 'Новая заявка на детейлинг: ' + bookingNumber + ' (' + clientName + ')';
        var emailBody =
          'Здравствуйте!\n\n' +
          'На вашем сайте «' + studioName + '» оформлена новая заявка:\n\n' +
          '• Номер брони: ' + bookingNumber + '\n' +
          '• Дата: ' + isoToDisplayDate(dateStr) + '\n' +
          '• Время: с ' + timeStr + ' до ' + endTimeStr + '\n' +
          '• Клиент: ' + clientName + '\n' +
          '• Телефон: +' + clientPhone + '\n' +
          '• Автомобиль: ' + carFull + '\n' +
          '• Услуги: ' + servicesText + '\n' +
          '• Сумма: от ' + formatNumber(totalPrice) + ' ₸\n' +
          '• Комментарий: ' + (comment || 'Нет') + '\n\n' +
          'Клиент переходит к вам в WhatsApp для подтверждения.\n' +
          'Все записи хранятся в вашей Google Таблице.';

        MailApp.sendEmail({
          to: ownerEmail,
          subject: emailSubject,
          body: emailBody
        });
      } catch (mailErr) {
        console.warn('Не удалось отправить email уведомление: ' + mailErr.message);
      }
    }

    // Возвращаем сайту подтверждение
    return jsonResponse({
      ok: true,
      data: {
        bookingId: bookingNumber,
        date: dateStr,
        dateDisplay: isoToDisplayDate(dateStr),
        time: timeStr,
        endTime: endTimeStr,
        totalPrice: totalPrice,
        totalDurationMin: totalDuration,
        services: servicesList,
        clientName: clientName,
        clientPhone: clientPhone,
        car: carFull
      }
    });

  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// ПОДСЧЁТ ЗАНЯТЫХ БОКСОВ
// ============================================================================

/**
 * Возвращает, сколько записей идут ОДНОВРЕМЕННО в самый загруженный момент
 * окна [startMin, endMin).
 *
 * Пример: боксов 2. Есть записи 10:00–11:00 и 11:00–12:00. Новая запись
 * 10:00–12:00 заденет обе, но они идут не одновременно, значит одновременно
 * занят только 1 бокс и новая запись допустима.
 *
 * Число одновременных записей меняется только в моменты начала записей,
 * поэтому проверяем начало окна и начала записей внутри окна.
 */
function maxConcurrent(bookings, startMin, endMin) {
  var points = [startMin];
  for (var i = 0; i < bookings.length; i++) {
    var s = bookings[i].startMin;
    if (s > startMin && s < endMin) {
      points.push(s);
    }
  }

  var maxCount = 0;
  for (var p = 0; p < points.length; p++) {
    var point = points[p];
    var count = 0;
    for (var j = 0; j < bookings.length; j++) {
      if (bookings[j].startMin <= point && bookings[j].endMin > point) {
        count++;
      }
    }
    if (count > maxCount) {
      maxCount = count;
    }
  }
  return maxCount;
}

// ============================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================================================

/**
 * Часовой пояс таблицы (если не задан — Алматы)
 */
function getTz(ss) {
  var tz = '';
  try {
    tz = ss && typeof ss.getSpreadsheetTimeZone === 'function' ? ss.getSpreadsheetTimeZone() : '';
  } catch (e) {
    tz = '';
  }
  return tz || 'Asia/Almaty';
}

/**
 * Запись считается активной (занимает бокс), если статус «Новая», «Подтверждена» или пустой
 */
function isActiveStatus(statusLower) {
  return statusLower === 'новая' || statusLower === 'подтверждена' || statusLower === '';
}

/**
 * Время создания записи (колонка «Создано») в миллисекундах
 */
function parseCreatedAtMs(raw, tz) {
  if (raw instanceof Date) {
    return raw.getTime();
  }
  var str = String(raw || '').trim().replace(/^'/, '');
  if (!str) return 0;
  // Новые записи: 15.11.2026 14:30:00, старые: 2026-11-15 14:30:00
  var formats = ['dd.MM.yyyy HH:mm:ss', 'yyyy-MM-dd HH:mm:ss'];
  for (var f = 0; f < formats.length; f++) {
    try {
      return Utilities.parseDate(str, tz, formats[f]).getTime();
    } catch (e) {
      // пробуем следующий формат
    }
  }
  return 0;
}

/**
 * Нормализует название ключа: нижний регистр, замена ё на е, пробелы и знаки в "_"
 */
function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[ё]/g, 'е')
    .replace(/[^a-zа-я0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Универсальный поиск листа таблицы без чувствительности к регистру
 */
function getSheetByFuzzyName(ss, possibleNames) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var name = sheets[i].getName().trim().toLowerCase();
    for (var j = 0; j < possibleNames.length; j++) {
      if (name === possibleNames[j].toLowerCase()) {
        return sheets[i];
      }
    }
  }
  for (var k = 0; k < sheets.length; k++) {
    var name2 = sheets[k].getName().trim().toLowerCase();
    for (var m = 0; m < possibleNames.length; m++) {
      if (name2.indexOf(possibleNames[m].toLowerCase()) !== -1) {
        return sheets[k];
      }
    }
  }
  return null;
}

/**
 * Читает настройки студии из листа «Настройки» с поддержкой любых формулировок
 */
function resolveSettings(ss) {
  var sheet = getSheetByFuzzyName(ss, SHEET_NAMES_SETTINGS);
  var norm = {};

  if (sheet) {
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      var rawKey = data[i][0];
      if (!rawKey) continue;
      var k = normalizeKey(rawKey);
      var rawVal = data[i][1];
      var val = '';
      if (rawVal instanceof Date) {
        val = Utilities.formatDate(rawVal, getTz(ss), 'HH:mm');
      } else {
        val = String(rawVal === null || rawVal === undefined ? '' : rawVal).trim();
      }
      norm[k] = val;
    }
  }

  function getByMatch(patterns, def) {
    for (var key in norm) {
      for (var p = 0; p < patterns.length; p++) {
        if (key.indexOf(patterns[p]) !== -1) {
          var v = norm[key];
          if (v !== undefined && v !== null && String(v).trim() !== '') {
            return String(v).trim();
          }
        }
      }
    }
    return def;
  }

  var boxesParsed = parseInt(getByMatch(['бокс', 'пост', 'box'], '1'), 10);
  var stepParsed = parseInt(getByMatch(['шаг', 'step'], '30'), 10);
  var maxDaysParsed = parseInt(getByMatch(['дней', 'вперед', 'days'], '60'), 10);

  return {
    studioName: getByMatch(['назван', 'студи', 'name'], 'Детейлинг Центр'),
    whatsapp: String(getByMatch(['whatsapp', 'ватсап', 'телефон', 'phone'], '')).replace(/\D/g, ''),
    ownerEmail: getByMatch(['email', 'почт', 'mail'], ''),
    openTime: normalizeTimeValue(getByMatch(['открыт', 'open'], '09:00'), ss) || '09:00',
    closeTime: normalizeTimeValue(getByMatch(['закрыт', 'close'], '20:00'), ss) || '20:00',
    slotStepMin: (stepParsed > 0 && stepParsed <= 240) ? stepParsed : 30,
    boxesCount: (boxesParsed > 0 && boxesParsed <= 20) ? boxesParsed : 1,
    maxDaysAhead: (maxDaysParsed > 0 && maxDaysParsed <= 180) ? maxDaysParsed : 60
  };
}

/**
 * Читает все услуги из листа «Услуги» в объект по ID
 */
function readAllServices(ss) {
  var sheet = getSheetByFuzzyName(ss, SHEET_NAMES_SERVICES);
  var services = {};
  if (!sheet) return services;

  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var id = String(data[i][0] || '').trim();
    if (!id) continue;

    var name = String(data[i][1] || '').trim();
    var price = parseFloat(data[i][2]) || 0;
    var duration = parseInt(data[i][3], 10) || 60;
    var desc = String(data[i][4] || '').trim();
    var activeStr = String(data[i][5] || '').trim().toLowerCase();
    var active = (activeStr === 'да' || activeStr === 'yes' || activeStr === 'true' || activeStr === '1' || activeStr === '');

    services[id] = {
      id: id,
      name: name,
      price: price,
      durationMin: duration,
      description: desc,
      active: active
    };
  }
  return services;
}

/**
 * Возвращает массив только активных услуг для передачи на сайт
 */
function readActiveServices(ss) {
  var all = readAllServices(ss);
  var list = [];
  for (var key in all) {
    if (all.hasOwnProperty(key) && all[key].active) {
      list.push(all[key]);
    }
  }
  return list;
}

/**
 * Читает активные записи на указанную дату (статусы «Новая» и «Подтверждена»)
 */
function readActiveBookingsForDate(ss, targetDateStr) {
  var sheet = getSheetByFuzzyName(ss, SHEET_NAMES_BOOKINGS);
  var bookings = [];
  if (!sheet) return bookings;

  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var rowDate = normalizeDateValue(data[i][2], ss);
    var status = String(data[i][10] || '').trim().toLowerCase();

    if (rowDate === targetDateStr && isActiveStatus(status)) {
      var startTime = normalizeTimeValue(data[i][3], ss);
      var endTime = normalizeTimeValue(data[i][4], ss);

      if (isValidTimeString(startTime)) {
        var sMin = timeStringToMinutes(startTime);
        var eMin = isValidTimeString(endTime) ? timeStringToMinutes(endTime) : sMin + 60;
        // Защита: если конец пустой или раньше начала, считаем запись часовой,
        // чтобы бокс не остался «свободным» по ошибке
        if (eMin <= sMin) {
          eMin = sMin + 60;
        }
        bookings.push({
          bookingId: String(data[i][0]),
          startMin: sMin,
          endMin: eMin
        });
      }
    }
  }
  return bookings;
}

/**
 * Читает блокировки времени на указанную дату из листа «Блокировки»
 */
function readBlocksForDate(ss, targetDateStr, openMin, closeMin) {
  var sheet = getSheetByFuzzyName(ss, SHEET_NAMES_BLOCKS);
  var blocks = [];
  if (!sheet) return blocks;

  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var rawDate = data[i][0];
    if (!rawDate && rawDate !== 0) continue;

    var bDate = normalizeDateValue(rawDate, ss);
    if (bDate === targetDateStr) {
      var bStart = normalizeTimeValue(data[i][1], ss);
      var bEnd = normalizeTimeValue(data[i][2], ss);
      var reason = String(data[i][3] || '').trim();

      // Если часы не указаны — заблокирован весь день
      if (!bStart && !bEnd) {
        blocks.push({ fullDay: true, reason: reason || 'Выходной' });
      } else if (bStart && !bEnd) {
        blocks.push({ fullDay: false, startMin: timeStringToMinutes(bStart), endMin: closeMin, reason: reason });
      } else if (!bStart && bEnd) {
        blocks.push({ fullDay: false, startMin: openMin, endMin: timeStringToMinutes(bEnd), reason: reason });
      } else if (isValidTimeString(bStart) && isValidTimeString(bEnd)) {
        blocks.push({
          fullDay: false,
          startMin: timeStringToMinutes(bStart),
          endMin: timeStringToMinutes(bEnd),
          reason: reason
        });
      }
    }
  }
  return blocks;
}

/**
 * Генерация следующего номера брони через PropertiesService (DT-1001, DT-1002...)
 */
function getNextBookingNumber() {
  var props = PropertiesService.getScriptProperties();
  var currentNum = parseInt(props.getProperty('LAST_BOOKING_NUMBER') || '1000', 10);
  var nextNum = currentNum + 1;
  props.setProperty('LAST_BOOKING_NUMBER', String(nextNum));
  return 'DT-' + nextNum;
}

/**
 * Перевод строки времени "HH:mm" в количество минут с начала суток
 */
function timeStringToMinutes(str) {
  var parts = String(str || '00:00').split(':');
  var h = parseInt(parts[0], 10) || 0;
  var m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

/**
 * Перевод минут с начала суток в строку "HH:mm"
 */
function minutesToTimeString(minutes) {
  var h = Math.floor(minutes / 60);
  var m = minutes % 60;
  return pad2(h) + ':' + pad2(m);
}

/**
 * Добавляет ведущий ноль: 6 -> "06"
 */
function pad2(n) {
  var s = String(n);
  return s.length < 2 ? '0' + s : s;
}

/**
 * Переводит техническую дату 2026-11-15 в европейский вид 15.11.2026
 */
function isoToDisplayDate(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3] + '.' + m[2] + '.' + m[1] : String(iso || '');
}

/**
 * Проверка формата даты (YYYY-MM-DD)
 */
function isValidDateString(str) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(str || ''));
}

/**
 * Проверка формата времени (HH:mm)
 */
function isValidTimeString(str) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(str || ''));
}

/**
 * Очистка номера телефона от пробелов, скобок и плюсов
 */
function normalizePhone(str) {
  return String(str || '').replace(/\D/g, '');
}

/**
 * Универсальное извлечение даты в формате YYYY-MM-DD.
 * Понимает:
 * 1) Date-объект (когда Google Таблица сама распознала дату)
 * 2) 2026-11-06, 2026-11-6, 2026/11/6, 2026.11.06 (с временем или без)
 * 3) 06.11.2026, 6.11.2026, 06.11.26, 06/11/2026, 06-11-2026 (день идёт первым)
 */
function normalizeDateValue(val, ss) {
  if (!val && val !== 0) return '';
  if (val instanceof Date) {
    try {
      return Utilities.formatDate(val, getTz(ss), 'yyyy-MM-dd');
    } catch (e) {
      return val.getFullYear() + '-' + pad2(val.getMonth() + 1) + '-' + pad2(val.getDate());
    }
  }

  var str = String(val).trim().replace(/^'/, '');

  var iso = str.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T].*)?$/);
  if (iso) {
    return iso[1] + '-' + pad2(iso[2]) + '-' + pad2(iso[3]);
  }

  var dmy = str.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2}|\d{4})(?:[ T].*)?$/);
  if (dmy) {
    var year = dmy[3].length === 2 ? '20' + dmy[3] : dmy[3];
    return year + '-' + pad2(dmy[2]) + '-' + pad2(dmy[1]);
  }

  return str;
}

/**
 * Универсальное извлечение времени в формате HH:mm.
 * Понимает:
 * 1) Date-объект (когда Google Таблица сама распознала время)
 * 2) "9:30", "09:30", "09:30:00" (с апострофом или без)
 */
function normalizeTimeValue(val, ss) {
  if (!val && val !== 0) return '';
  if (val instanceof Date) {
    try {
      return Utilities.formatDate(val, getTz(ss), 'HH:mm');
    } catch (e) {
      return pad2(val.getHours()) + ':' + pad2(val.getMinutes());
    }
  }
  var str = String(val).trim().replace(/^'/, '');
  var match = str.match(/^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  if (match) {
    return pad2(match[1]) + ':' + match[2];
  }
  return '';
}

/**
 * Форматирование числа с разделителями тысяч
 */
function formatNumber(num) {
  return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Ответ в формате JSON
 */
function jsonResponse(obj) {
  return textToOutput(JSON.stringify(obj));
}

function textToOutput(text) {
  return ContentService.createTextOutput(text)
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================================
// ДИАГНОСТИКА (запускается вручную из редактора, на сайт не влияет)
// ============================================================================

/**
 * Показывает, что скрипт «видит» в таблице на выбранную дату:
 * настройки, блокировки и записи, которые занимают боксы.
 *
 * Как запустить: в редакторе Apps Script выберите сверху функцию debugDay,
 * нажмите «Выполнить», затем откройте «Журнал выполнения» внизу.
 * Дату поменяйте в строке DEBUG_DATE ниже.
 */
function debugDay() {
  var DEBUG_DATE = '2026-11-06'; // <-- поменяйте на нужную дату (ГГГГ-ММ-ДД)

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var settings = resolveSettings(ss);
  var openMin = timeStringToMinutes(settings.openTime);
  var closeMin = timeStringToMinutes(settings.closeTime);

  Logger.log('Часовой пояс таблицы: ' + getTz(ss));
  Logger.log('Настройки: боксов=' + settings.boxesCount + ', работа ' + settings.openTime + '–' + settings.closeTime +
             ', шаг=' + settings.slotStepMin + ' мин, дней вперёд=' + settings.maxDaysAhead);

  var blocks = readBlocksForDate(ss, DEBUG_DATE, openMin, closeMin);
  if (blocks.length === 0) {
    Logger.log('Блокировки на ' + DEBUG_DATE + ': нет');
  }
  for (var b = 0; b < blocks.length; b++) {
    Logger.log('Блокировка: ' + (blocks[b].fullDay ? 'весь день' :
      minutesToTimeString(blocks[b].startMin) + '–' + minutesToTimeString(blocks[b].endMin)) +
      ' (' + (blocks[b].reason || 'без причины') + ')');
  }

  var bookings = readActiveBookingsForDate(ss, DEBUG_DATE);
  if (bookings.length === 0) {
    Logger.log('Активных записей на ' + DEBUG_DATE + ': нет');
  }
  for (var i = 0; i < bookings.length; i++) {
    Logger.log('Запись ' + bookings[i].bookingId + ': ' +
      minutesToTimeString(bookings[i].startMin) + '–' + minutesToTimeString(bookings[i].endMin));
  }

  Logger.log('Больше всего записей одновременно в течение дня: ' + maxConcurrent(bookings, openMin, closeMin));
}
