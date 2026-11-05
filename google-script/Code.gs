/**
 * ============================================================================
 * GOOGLE APPS SCRIPT: БЭКЕНД ДЛЯ САЙТА ДЕТЕЙЛИНГА
 * ============================================================================
 * Этот скрипт превращает вашу Google Таблицу в полноценную базу данных и сервер.
 * Он умеет:
 * 1. Отдавать сайту настройки студии и список услуг (action=config)
 * 2. Вычислять свободные слоты времени с учётом длительности и боксов (action=slots)
 * 3. Принимать заявку от клиента, защищать от двойных записей и слать email (action=createBooking)
 */

// Имена листов в таблице (должны в точности совпадать с вкладками)
var SHEET_SETTINGS = 'Настройки';
var SHEET_SERVICES = 'Услуги';
var SHEET_BOOKINGS = 'Записи';
var SHEET_BLOCKS   = 'Блокировки';

/**
 * Обработка GET-запросов (когда сайт просто читает данные)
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
 * Обработка POST-запросов (когда сайт отправляет новую запись)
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
  // Проверяем кэш на 60 секунд, чтобы таблица не тормозила при частых запросах
  var cache = CacheService.getScriptCache();
  var cached = cache.get('config_response');
  if (cached) {
    return textToOutput(cached);
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var settings = readSettings(ss);
  var services = readActiveServices(ss);

  var responseData = {
    ok: true,
    data: {
      studioName: settings['название_студии'] || 'Детейлинг Центр',
      whatsapp: settings['телефон_whatsapp'] || '',
      openTime: settings['время_открытия'] || '09:00',
      closeTime: settings['время_закрытия'] || '20:00',
      slotStepMin: parseInt(settings['шаг_слота_мин'] || '30', 10),
      boxesCount: parseInt(settings['число_боксов'] || '1', 10),
      maxDaysAhead: parseInt(settings['макс_дней_вперёд'] || '60', 10),
      services: services
    }
  };

  var jsonString = JSON.stringify(responseData);
  cache.put('config_response', jsonString, 60); // Кэш на 1 минуту
  return textToOutput(jsonString);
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
  var settings = readSettings(ss);
  var allServices = readAllServices(ss);

  // Считаем сумму и длительность СТРОГО ИЗ ТАБЛИЦЫ (не доверяем клиенту)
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
      message: 'Выбранные услуги не найдены или отключены'
    });
  }

  // Проверяем дату: нельзя выбирать прошедшие дни и дни дальше лимита
  var maxDaysAhead = parseInt(settings['макс_дней_вперёд'] || '60', 10);
  var now = new Date();
  var todayStr = Utilities.formatDate(now, 'Asia/Almaty', 'yyyy-MM-dd');
  var maxDate = new Date(now.getTime() + maxDaysAhead * 24 * 60 * 60 * 1000);
  var maxDateStr = Utilities.formatDate(maxDate, 'Asia/Almaty', 'yyyy-MM-dd');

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

  // Расписание дня
  var openTimeStr = settings['время_открытия'] || '09:00';
  var closeTimeStr = settings['время_закрытия'] || '20:00';
  var stepMin = parseInt(settings['шаг_слота_мин'] || '30', 10);
  var boxesCount = parseInt(settings['число_боксов'] || '1', 10);

  var openMin = timeStringToMinutes(openTimeStr);
  var closeMin = timeStringToMinutes(closeTimeStr);

  // Читаем блокировки на эту дату
  var blocks = readBlocksForDate(ss, dateStr);

  // Если весь день заблокирован (пустые часы начала/конца)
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

  // Читаем существующие активные записи на эту дату («Новая», «Подтверждена»)
  var bookings = readActiveBookingsForDate(ss, dateStr);

  // Если дата — сегодня, определяем текущее время, чтобы отсечь прошедшие часы
  var currentMinutesToday = -1;
  if (dateStr === todayStr) {
    var currentHour = parseInt(Utilities.formatDate(now, 'Asia/Almaty', 'HH'), 10);
    var currentMinute = parseInt(Utilities.formatDate(now, 'Asia/Almaty', 'mm'), 10);
    currentMinutesToday = currentHour * 60 + currentMinute;
  }

  // Генерируем слоты
  var availableSlots = [];
  var candidateStart = openMin;

  while (candidateStart + totalDuration <= closeMin) {
    var candidateEnd = candidateStart + totalDuration;

    // 1. Если сегодня — слот должен начинаться позже текущего момента (+ 10 минут запас)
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

    // 3. Считаем число пересекающихся активных записей
    var busyBoxes = 0;
    for (var bk = 0; bk < bookings.length; bk++) {
      var bkg = bookings[bk];
      if (candidateStart < bkg.endMin && candidateEnd > bkg.startMin) {
        busyBoxes++;
      }
    }

    // Если занято меньше боксов, чем есть в студии — слот свободен!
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
    totalPrice: totalPrice
  });
}

// ============================================================================
// 3. СОЗДАНИЕ НОВОЙ ЗАПИСИ (action=createBooking)
// ============================================================================
function handleCreateBooking(payload) {
  // 1. Защита-ловушка (Honeypot): скрытое поле website должно быть пустым
  if (payload.website && String(payload.website).trim() !== '') {
    // Робот заполнил скрытое поле. Делаем вид, что всё успешно, но ничего не пишем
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

  // 3. Ограничение частоты (Rate Limit): не больше 3 записей с одного телефона в час
  var cache = CacheService.getScriptCache();
  var rateLimitKey = 'rate_phone_' + clientPhone;
  var currentAttempts = parseInt(cache.get(rateLimitKey) || '0', 10);
  if (currentAttempts >= 3) {
    return jsonResponse({
      ok: false,
      error: 'TOO_MANY_REQUESTS',
      message: 'Слишком много заявок с этого номера. Пожалуйста, подождите или напишите нам в WhatsApp.'
    });
  }

  // 4. Блокировка LockService для предотвращения одновременных записей на один слот
  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(15000); // Ждём до 15 секунд освобождения очереди

  if (!hasLock) {
    return jsonResponse({
      ok: false,
      error: 'SERVER_BUSY',
      message: 'Сервер сейчас обрабатывает другую запись. Пожалуйста, попробуйте снова через пару секунд.'
    });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var settings = readSettings(ss);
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

    var openMin = timeStringToMinutes(settings['время_открытия'] || '09:00');
    var closeMin = timeStringToMinutes(settings['время_закрытия'] || '20:00');
    var boxesCount = parseInt(settings['число_боксов'] || '1', 10);

    // Проверяем рамки рабочего дня
    if (startMin < openMin || endMin > closeMin) {
      return jsonResponse({
        ok: false,
        error: 'OUT_OF_HOURS',
        message: 'Выбранное время выходит за рамки рабочего графика студии'
      });
    }

    // 4.1. Защита от дублей при повторных запросах (Lost Response):
    var bookingsSheet = ss.getSheetByName(SHEET_BOOKINGS);
    if (!bookingsSheet) {
      throw new Error('Лист «' + SHEET_BOOKINGS + '» не найден в таблице');
    }

    var existingData = bookingsSheet.getDataRange().getValues();
    var fifteenSecondsAgoMs = Date.now() - 15 * 1000;

    for (var ed = existingData.length - 1; ed >= 1; ed--) {
      var row = existingData[ed];
      var rowCreatedAtRaw = row[1];
      var rowDate = normalizeDateValue(row[2], ss);
      var rowTime = normalizeTimeValue(row[3], ss);
      var rowPhone = normalizePhone(row[6] || '');
      var rowStatus = String(row[10] || '').trim();

      if (rowPhone === clientPhone && rowDate === dateStr && rowTime === timeStr && (rowStatus === 'Новая' || rowStatus === 'Подтверждена')) {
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
              car: String(row[7] || carFull)
            }
          });
        }

        // Если же прошло больше 15 секунд (пользователь сознательно пробует записаться повторно на то же время) -
        // отклоняем заявку и выводим понятное сообщение
        return jsonResponse({
          ok: false,
          error: 'SLOT_TAKEN',
          message: 'Вы уже записаны на это время (номер брони ' + String(row[0]) + '). Выберите другое время или напишите нам в WhatsApp.'
        });
      }
    }

    // 4.2. Проверяем блокировки на дату
    var blocks = readBlocksForDate(ss, dateStr);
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

    // ПОВТОРНАЯ ПРОВЕРКА ПОД ЗАМКОМ: свободен ли слот прямо сейчас?
    var currentBookings = readActiveBookingsForDate(ss, dateStr);
    var busyBoxes = 0;
    for (var cb = 0; cb < currentBookings.length; cb++) {
      var bkg = currentBookings[cb];
      if (startMin < bkg.endMin && endMin > bkg.startMin) {
        busyBoxes++;
      }
    }

    if (busyBoxes >= boxesCount) {
      return jsonResponse({
        ok: false,
        error: 'SLOT_TAKEN',
        message: 'Выбранное время только что занял другой клиент. Пожалуйста, выберите другое свободное время.'
      });
    }

    // Генерируем уникальный номер заявки (например, DT-1001)
    var bookingNumber = getNextBookingNumber();
    var nowTimestamp = Utilities.formatDate(new Date(), 'Asia/Almaty', 'yyyy-MM-dd HH:mm:ss');
    var carFull = (carMake + ' ' + carModel).trim() || 'Не указан';
    var servicesText = servicesList.join(', ');

    // Записываем новую строку в лист «Записи» без лишних кавычек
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

    // Сбрасываем кэш конфигурации на случай изменений
    cache.remove('config_response');

    // 5. Отправка email владельцу (в try/catch: сбой почты не отменяет запись)
    var ownerEmail = settings['email_владельца'];
    var studioName = settings['название_студии'] || 'Детейлинг Центр';

    if (ownerEmail && ownerEmail.indexOf('@') > 0) {
      try {
        var emailSubject = '🔥 Новая заявка на детейлинг: ' + bookingNumber + ' (' + clientName + ')';
        var emailBody =
          'Здравствуйте!\n\n' +
          'На вашем сайте оформлена новая заявка:\n\n' +
          '• Номер брони: ' + bookingNumber + '\n' +
          '• Дата: ' + dateStr + '\n' +
          '• Время: с ' + timeStr + ' до ' + endTimeStr + '\n' +
          '• Клиент: ' + clientName + '\n' +
          '• Телефон: +' + clientPhone + '\n' +
          '• Автомобиль: ' + carFull + '\n' +
          '• Услуги: ' + servicesText + '\n' +
          '• Сумма: от ' + formatNumber(totalPrice) + ' ₸\n' +
          '• Комментарий: ' + (comment || 'Нет') + '\n\n' +
          'Клиент сейчас переходит к вам в WhatsApp для подтверждения.\n' +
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
    // Всегда освобождаем блокировку очереди
    lock.releaseLock();
  }
}

// ============================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================================================

/**
 * Читает лист «Настройки» в удобный объект ключ-значение
 */
function readSettings(ss) {
  var sheet = ss.getSheetByName(SHEET_SETTINGS);
  var settings = {};
  if (!sheet) return settings;

  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) { // Пропускаем строку заголовков
    var key = String(data[i][0] || '').trim().toLowerCase();
    var rawVal = data[i][1];
    var val = '';
    if (rawVal instanceof Date) {
      val = Utilities.formatDate(rawVal, ss.getSpreadsheetTimeZone() || 'Asia/Almaty', 'HH:mm');
    } else {
      val = String(rawVal === null || rawVal === undefined ? '' : rawVal).trim();
    }
    if (key) {
      settings[key] = val;
    }
  }
  return settings;
}

/**
 * Читает все услуги из листа «Услуги» в объект по ID
 */
function readAllServices(ss) {
  var sheet = ss.getSheetByName(SHEET_SERVICES);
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
    var active = (activeStr === 'да' || activeStr === 'yes' || activeStr === 'true' || activeStr === '1');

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
  var sheet = ss.getSheetByName(SHEET_BOOKINGS);
  var bookings = [];
  if (!sheet) return bookings;

  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var rowDate = normalizeDateValue(data[i][2], ss);
    var status = String(data[i][10] || '').trim();

    // Запись активна, только если статус «Новая» или «Подтверждена»
    var isActiveStatus = (status === 'Новая' || status === 'Подтверждена');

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
 * Читает блокировки времени на указанную дату
 */
function readBlocksForDate(ss, targetDateStr) {
  var sheet = ss.getSheetByName(SHEET_BLOCKS);
  var blocks = [];
  if (!sheet) return blocks;

  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var bDate = normalizeDateValue(data[i][0], ss);
    if (bDate === targetDateStr) {
      var bStart = normalizeTimeValue(data[i][1], ss);
      var bEnd = normalizeTimeValue(data[i][2], ss);
      var reason = String(data[i][3] || '').trim();

      if (!bStart || !bEnd) {
        // Если время не указано — заблокирован весь день
        blocks.push({ fullDay: true, reason: reason });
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
  var parts = str.split(':');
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
  return /^\d{4}-\d{2}-\d{2}$/.test(str);
}

/**
 * Проверка формата времени (HH:mm)
 */
function isValidTimeString(str) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(str);
}

/**
 * Очистка номера телефона от пробелов, скобок и плюсов
 */
function normalizePhone(str) {
  return String(str).replace(/\D/g, '');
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
    var day = ruMatch[1].length === 1 ? '0' + ruMatch[1] : ruMatch[1];
    var month = ruMatch[2].length === 1 ? '0' + ruMatch[2] : ruMatch[2];
    return ruMatch[3] + '-' + month + '-' + day;
  }
  var usMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (usMatch) {
    var um = usMatch[1].length === 1 ? '0' + usMatch[1] : usMatch[1];
    var ud = usMatch[2].length === 1 ? '0' + usMatch[2] : usMatch[2];
    return usMatch[3] + '-' + um + '-' + ud;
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
  return str;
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
