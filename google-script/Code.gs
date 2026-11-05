/**
 * ============================================================================
 * GOOGLE APPS SCRIPT: БЭКЕНД ДЛЯ САЙТА ДЕТЕЙЛИНГА
 * ============================================================================
 * Этот скрипт превращает вашу Google Таблицу в полноценную базу данных и сервер.
 * Он умеет:
 * 1. Отдавать сайту настройки студии и список услуг (action=config)
 * 2. Вычислять свободные слоты времени с учётом длительности и боксов (action=slots)
 * 3. Принимать заявку от клиента, защищать от двойных записей и слать email (action=createBooking)
 *
 * ВСЕ НАСТРОЙКИ МЕНЯЮТСЯ В ВАШЕЙ ТАБЛИЦЕ И ПРИМЕНЯЮТСЯ МГНОВЕННО:
 * - Время открытия / закрытия
 * - Шаг слота (30, 60 мин и т.д.)
 * - Число боксов (1, 2, 3... одновременных записей)
 * - Макс дней вперёд
 * - Номер WhatsApp и Email
 * - Блокировки дней и интервалов
 */

// Имена листов (поиск нечувствителен к регистру и мелким опечаткам)
var SHEET_NAMES_SETTINGS = ['Настройки', 'Настройка', 'Settings'];
var SHEET_NAMES_SERVICES = ['Услуги', 'Услуга', 'Services'];
var SHEET_NAMES_BOOKINGS = ['Записи', 'Запись', 'Брони', 'Bookings'];
var SHEET_NAMES_BLOCKS   = ['Блокировки', 'Блокировка', 'Выходные', 'График', 'Blocks'];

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
  // Читаем напрямую из таблицы без кэша, чтобы любые изменения в таблице
  // сразу же отображались на сайте при обновлении страницы!
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var settings = resolveSettings(ss);
  var services = readActiveServices(ss);

  var responseData = {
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
  };

  return jsonResponse(responseData);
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
  var settings = resolveSettings(ss);
  var allServices = readAllServices(ss);

  // Считаем сумму и длительность СТРОГО ИЗ ТАБЛИЦЫ
  var totalDuration = 0;
  var totalPrice = 0;
  var validServices = [];

  for (var i = 0; i < selectedServiceIds.length; i++) {
    var id = selectedServiceIds[i];
    var srv = allServices[id];
    if (srv && srv.active) {
      totalDuration += srv.durationMin;
      totalPrice += srv.price;
      validServices.push(srv);
    }
  }

  if (validServices.length === 0) {
    return jsonResponse({
      ok: false,
      error: 'VALIDATION',
      message: 'Выбранные услуги не найдены или отключены в таблице'
    });
  }

  // Проверяем дату: нельзя выбирать прошедшие дни и дни дальше лимита
  var maxDaysAhead = settings.maxDaysAhead;
  var now = new Date();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Almaty';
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

  // Расписание дня из настроек
  var openTimeStr = settings.openTime;
  var closeTimeStr = settings.closeTime;
  var stepMin = settings.slotStepMin;
  var boxesCount = settings.boxesCount;

  var openMin = timeStringToMinutes(openTimeStr);
  var closeMin = timeStringToMinutes(closeTimeStr);

  // Читаем блокировки на эту дату
  var blocks = readBlocksForDate(ss, dateStr, openMin, closeMin);

  // Если весь день заблокирован (пустые часы начала/конца или причина)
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

    // 3. Считаем число пересекающихся активных записей в это время
    var busyBoxes = 0;
    for (var bk = 0; bk < bookings.length; bk++) {
      var bkg = bookings[bk];
      if (candidateStart < bkg.endMin && candidateEnd > bkg.startMin) {
        busyBoxes++;
      }
    }

    // Если занято МЕНЬШЕ боксов, чем указано в настройках — слот свободен!
    // (При числе боксов = 1: busyBoxes должен быть 0. При числе боксов = 2: допустим 1 занятый)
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

  // 3. Ограничение частоты (Rate Limit): не больше 4 записей с одного телефона в час
  var cache = CacheService.getScriptCache();
  var rateLimitKey = 'rate_phone_' + clientPhone;
  var currentAttempts = parseInt(cache.get(rateLimitKey) || '0', 10);
  if (currentAttempts >= 4) {
    return jsonResponse({
      ok: false,
      error: 'TOO_MANY_REQUESTS',
      message: 'Слишком много заявок с этого номера. Пожалуйста, подождите или напишите нам в WhatsApp.'
    });
  }

  // 4. Блокировка LockService для предотвращения одновременных записей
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
    var settings = resolveSettings(ss);
    var allServices = readAllServices(ss);

    // Считаем услуги строго из базы
    var totalDuration = 0;
    var totalPrice = 0;
    var servicesList = [];

    for (var i = 0; i < serviceIds.length; i++) {
      var sId = serviceIds[i];
      var srv = allServices[sId];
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

    // 4.2. Защита от дублей при сетевых сбоях (Lost Response):
    var existingData = bookingsSheet.getDataRange().getValues();
    var fifteenSecondsAgoMs = Date.now() - 15 * 1000;

    for (var ed = existingData.length - 1; ed >= 1; ed--) {
      var row = existingData[ed];
      var rowCreatedAtRaw = row[1];
      var rowDate = normalizeDateValue(row[2], ss);
      var rowTime = normalizeTimeValue(row[3], ss);
      var rowPhone = normalizePhone(row[6] || '');
      var rowStatus = String(row[10] || '').trim().toLowerCase();

      var isRowActive = (rowStatus === 'новая' || rowStatus === 'подтверждена' || rowStatus === '');

      if (rowPhone === clientPhone && rowDate === dateStr && rowTime === timeStr && isRowActive) {
        var rowCreatedTimeMs = 0;
        if (rowCreatedAtRaw instanceof Date) {
          rowCreatedTimeMs = rowCreatedAtRaw.getTime();
        } else {
          var str = String(rowCreatedAtRaw || '').trim().replace(/^'/, '');
          var parsed = new Date(str.replace(' ', 'T') + '+05:00');
          rowCreatedTimeMs = isNaN(parsed.getTime()) ? 0 : parsed.getTime();
        }

        // Если это повторный клик или сбой сети прямо во время отправки (до 15 секунд) - возвращаем созданную бронь
        if (rowCreatedTimeMs >= fifteenSecondsAgoMs) {
          return jsonResponse({
            ok: true,
            data: {
              bookingId: String(row[0]).replace(/^'/, ''),
              date: rowDate,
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

        // Если же прошло больше 15 секунд — отклоняем повторную запись
        return jsonResponse({
          ok: false,
          error: 'SLOT_TAKEN',
          message: 'Вы уже записаны на это время (номер брони ' + String(row[0]) + '). Выберите другое время или свяжитесь с нами в WhatsApp.'
        });
      }
    }

    // 4.3. ПРОВЕРКА ПОД ЗАМКОМ: сколько боксов занято в этот интервал времени?
    var currentBookings = readActiveBookingsForDate(ss, dateStr);
    var busyBoxes = 0;
    for (var cb = 0; cb < currentBookings.length; cb++) {
      var bkg = currentBookings[cb];
      if (startMin < bkg.endMin && endMin > bkg.startMin) {
        busyBoxes++;
      }
    }

    // ЕСЛИ ВСЕ БОКСЫ УЖЕ ЗАНЯТЫ — СТРОГО ОТКЛОНЯЕМ ЗАПИСЬ!
    if (busyBoxes >= boxesCount) {
      return jsonResponse({
        ok: false,
        error: 'SLOT_TAKEN',
        message: 'Все боксы на это время уже заняты (' + busyBoxes + ' из ' + boxesCount + '). Пожалуйста, выберите другое свободное время.'
      });
    }

    // Генерируем номер заявки (DT-1001, DT-1002...)
    var bookingNumber = getNextBookingNumber();
    var tz = ss.getSpreadsheetTimeZone() || 'Asia/Almaty';
    var nowTimestamp = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
    var carFull = (carMake + ' ' + carModel).trim() || 'Не указан';
    var servicesText = servicesList.join(', ');

    // Записываем новую строку в лист «Записи»
    bookingsSheet.appendRow([
      bookingNumber,
      nowTimestamp,
      dateStr,
      timeStr,
      endTimeStr,
      clientName,
      clientPhone,
      carFull,
      servicesText,
      totalPrice,
      'Новая',
      comment
    ]);

    // Обновляем счётчик попыток для телефона в кэше
    cache.put(rateLimitKey, String(currentAttempts + 1), 3600); // 1 час

    // 5. Отправка email владельцу студии
    var ownerEmail = settings.ownerEmail;
    var studioName = settings.studioName;

    if (ownerEmail && ownerEmail.indexOf('@') > 0) {
      try {
        var emailSubject = '🔥 Новая заявка на детейлинг: ' + bookingNumber + ' (' + clientName + ')';
        var emailBody =
          'Здравствуйте!\n\n' +
          'На вашем сайте «' + studioName + '» оформлена новая заявка:\n\n' +
          '• Номер брони: ' + bookingNumber + '\n' +
          '• Дата: ' + dateStr + '\n' +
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
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================================================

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
  for (var i = 0; i < sheets.length; i++) {
    var name = sheets[i].getName().trim().toLowerCase();
    for (var j = 0; j < possibleNames.length; j++) {
      if (name.indexOf(possibleNames[j].toLowerCase()) !== -1) {
        return sheets[i];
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
        val = Utilities.formatDate(rawVal, ss.getSpreadsheetTimeZone() || 'Asia/Almaty', 'HH:mm');
      } else {
        val = String(rawVal === null || rawVal === undefined ? '' : rawVal).trim();
      }
      norm[k] = val;
    }
  }

  function getByMatch(patterns, def) {
    for (var k in norm) {
      for (var p = 0; p < patterns.length; p++) {
        if (k.indexOf(patterns[p]) !== -1) {
          var v = norm[k];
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
    openTime: getByMatch(['открыт', 'open'], '09:00'),
    closeTime: getByMatch(['закрыт', 'close'], '20:00'),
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

    // Запись активна, если статус «Новая», «Подтверждена» или пустой
    var isActiveStatus = (status === 'новая' || status === 'подтверждена' || status === '');

    if (rowDate === targetDateStr && isActiveStatus) {
      var startTime = normalizeTimeValue(data[i][3], ss);
      var endTime = normalizeTimeValue(data[i][4], ss);

      if (isValidTimeString(startTime) && isValidTimeString(endTime)) {
        bookings.push({
          bookingId: String(data[i][0]),
          startMin: timeStringToMinutes(startTime),
          endMin: timeStringToMinutes(endTime)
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

      // Если часы не указаны (или прочерк) — заблокирован весь день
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
  var hh = (h < 10 ? '0' : '') + h;
  var mm = (m < 10 ? '0' : '') + m;
  return hh + ':' + mm;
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
 * Универсальное извлечение даты в формате YYYY-MM-DD
 * Корректно работает, если в ячейке:
 * 1) Date-объект JavaScript (когда Google Sheets автоматически распознал дату)
 * 2) Строка "YYYY-MM-DD" (с апострофом или без)
 * 3) Строка "DD.MM.YYYY" (русский формат даты при ручном вводе)
 * 4) Строка "MM/DD/YYYY" (американский формат)
 */
function normalizeDateValue(val, ss) {
  if (!val && val !== 0) return '';
  if (val instanceof Date) {
    try {
      var tz = (ss && typeof ss.getSpreadsheetTimeZone === 'function')
        ? ss.getSpreadsheetTimeZone()
        : 'Asia/Almaty';
      return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
    } catch (e) {
      var y = val.getFullYear();
      var m = val.getMonth() + 1;
      var d = val.getDate();
      return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);
    }
  }
  var str = String(val).trim().replace(/^'/, '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  var ruMatch = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (ruMatch) {
    var d = ruMatch[1].length === 1 ? '0' + ruMatch[1] : ruMatch[1];
    var m = ruMatch[2].length === 1 ? '0' + ruMatch[2] : ruMatch[2];
    var y = ruMatch[3];
    return y + '-' + m + '-' + d;
  }
  var usMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (usMatch) {
    var um = usMatch[1].length === 1 ? '0' + usMatch[1] : usMatch[1];
    var ud = usMatch[2].length === 1 ? '0' + usMatch[2] : usMatch[2];
    var uy = usMatch[3];
    return uy + '-' + um + '-' + ud;
  }
  return str;
}

/**
 * Универсальное извлечение времени в формате HH:mm
 * Корректно работает, если в ячейке:
 * 1) Date-объект JavaScript (когда Google Sheets автоматически распознал время)
 * 2) Строка "HH:mm" (с апострофом или без)
 * 3) Строка "HH:mm:ss"
 */
function normalizeTimeValue(val, ss) {
  if (!val && val !== 0) return '';
  if (val instanceof Date) {
    try {
      var tz = (ss && typeof ss.getSpreadsheetTimeZone === 'function')
        ? ss.getSpreadsheetTimeZone()
        : 'Asia/Almaty';
      return Utilities.formatDate(val, tz, 'HH:mm');
    } catch (e) {
      var h = val.getHours();
      var min = val.getMinutes();
      return (h < 10 ? '0' + h : h) + ':' + (min < 10 ? '0' + min : min);
    }
  }
  var str = String(val).trim().replace(/^'/, '');
  var match = str.match(/^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  if (match) {
    var hh = match[1].length === 1 ? '0' + match[1] : match[1];
    var mm = match[2];
    return hh + ':' + mm;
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
