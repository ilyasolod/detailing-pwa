const fs = require('fs');

const code = fs.readFileSync('google-script/Code.gs', 'utf-8');

const Utilities = {
  formatDate: (d, tz, fmt) => {
    const pad = n => String(n).padStart(2, '0');
    const y = d.getFullYear();
    const m = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const h = pad(d.getHours());
    const min = pad(d.getMinutes());
    const s = pad(d.getSeconds());
    if (fmt === 'yyyy-MM-dd') return y + '-' + m + '-' + day;
    if (fmt === 'HH:mm') return h + ':' + min;
    if (fmt === 'yyyy-MM-dd HH:mm:ss') return y + '-' + m + '-' + day + ' ' + h + ':' + min + ':' + s;
    if (fmt === 'HH') return String(h);
    if (fmt === 'mm') return String(min);
    return d.toISOString();
  }
};

// Evaluate the functions in node vm
const vm = require('vm');
const context = {
  Utilities,
  parseInt,
  parseFloat,
  Math,
  String,
  Array,
  Date,
  isNaN,
  console
};
vm.createContext(context);

// Load the helper functions from Code.gs
vm.runInContext(code, context);

console.log('--- 1. Testing Key Normalization ---');
console.log('время открытия ->', context.normalizeKey('Время открытия (чч:мм)'));
console.log('шаг слота ->', context.normalizeKey('Шаг слота (мин)'));
console.log('число боксов ->', context.normalizeKey('Число боксов (постов)'));
console.log('макс дней вперед ->', context.normalizeKey('Макс дней вперед'));

console.log('\n--- 2. Testing Date Normalization ---');
console.log('JS Date ->', context.normalizeDateValue(new Date(2026, 10, 8)));
console.log('String YYYY-MM-DD ->', context.normalizeDateValue('2026-11-08'));
console.log('String with quote ->', context.normalizeDateValue("'2026-11-08"));
console.log('Russian DD.MM.YYYY ->', context.normalizeDateValue('08.11.2026'));

console.log('\n--- 3. Testing Time Normalization ---');
console.log('JS Date Time ->', context.normalizeTimeValue(new Date(1899, 11, 30, 9, 30)));
console.log('HH:mm ->', context.normalizeTimeValue('09:30'));
console.log('Single digit H:mm ->', context.normalizeTimeValue('9:30'));
console.log('With seconds ->', context.normalizeTimeValue('09:30:00'));
console.log('Dash/empty ->', JSON.stringify(context.normalizeTimeValue('-')), JSON.stringify(context.normalizeTimeValue('')));

console.log('\n--- 4. Testing Phone Normalization ---');
console.log('Phone +7 777 777-77-77 ->', context.normalizePhone('+7 777 777-77-77'));

console.log('\n--- 5. Testing Settings Resolution with various Russian headers ---');
const mockSs = {
  getSpreadsheetTimeZone: () => 'Asia/Almaty',
  getSheets: () => [
    {
      getName: () => '  Настройки студии  ',
      getDataRange: () => ({
        getValues: () => [
          ['Параметр', 'Значение'],
          ['Время открытия (чч:мм)', '10:00'],
          ['Время закрытия (чч:мм)', '21:00'],
          ['Шаг слота, минут', '60'],
          ['Количество боксов (постов)', '3'],
          ['Телефон WhatsApp', '+7 777 777 77 77'],
          ['Email для уведомлений', 'owner@detail.kz'],
          ['Название студии', 'Detail Lab Pro'],
          ['Макс дней вперед', '45']
        ]
      })
    }
  ]
};

const resolved = context.resolveSettings(mockSs);
console.log('Resolved Settings:', resolved);

// Verify expectations
if (resolved.studioName !== 'Detail Lab Pro') throw new Error('studioName mismatch');
if (resolved.openTime !== '10:00') throw new Error('openTime mismatch');
if (resolved.closeTime !== '21:00') throw new Error('closeTime mismatch');
if (resolved.slotStepMin !== 60) throw new Error('slotStepMin mismatch');
if (resolved.boxesCount !== 3) throw new Error('boxesCount mismatch');
if (resolved.whatsapp !== '77777777777') throw new Error('whatsapp mismatch');
if (resolved.maxDaysAhead !== 45) throw new Error('maxDaysAhead mismatch');
if (resolved.ownerEmail !== 'owner@detail.kz') throw new Error('ownerEmail mismatch');

console.log('\n--- 6. Testing Blocks Sheet Resolution ---');
const mockBlocksSs = {
  getSpreadsheetTimeZone: () => 'Asia/Almaty',
  getSheets: () => [
    {
      getName: () => 'Блокировки',
      getDataRange: () => ({
        getValues: () => [
          ['Дата', 'Начало', 'Конец', 'Причина'],
          ['2026-11-09', '', '', 'Санитарный день'],
          ['10.11.2026', '14:00', '16:00', 'Обед'],
          ['2026-11-11', '15:00', '', 'Закрыто раньше'],
          ['2026-11-12', '-', '-', 'Ремонт']
        ]
      })
    }
  ]
};

const blocksDay9 = context.readBlocksForDate(mockBlocksSs, '2026-11-09', 540, 1200);
console.log('Blocks 2026-11-09 (Full day empty times):', blocksDay9);
if (!blocksDay9[0].fullDay || blocksDay9[0].reason !== 'Санитарный день') throw new Error('Full day block failed');

const blocksDay10 = context.readBlocksForDate(mockBlocksSs, '2026-11-10', 540, 1200);
console.log('Blocks 2026-11-10 (Interval 14:00-16:00):', blocksDay10);
if (blocksDay10[0].fullDay || blocksDay10[0].startMin !== 840 || blocksDay10[0].endMin !== 960) throw new Error('Interval block failed');

const blocksDay11 = context.readBlocksForDate(mockBlocksSs, '2026-11-11', 540, 1200);
console.log('Blocks 2026-11-11 (From 15:00 to close):', blocksDay11);
if (blocksDay11[0].fullDay || blocksDay11[0].startMin !== 900 || blocksDay11[0].endMin !== 1200) throw new Error('From-time block failed');

const blocksDay12 = context.readBlocksForDate(mockBlocksSs, '2026-11-12', 540, 1200);
console.log('Blocks 2026-11-12 (Full day dashes):', blocksDay12);
if (!blocksDay12[0].fullDay || blocksDay12[0].reason !== 'Ремонт') throw new Error('Dashes full day block failed');

console.log('\n--- 7. Testing Active Bookings & Boxes Logic ---');
const mockBookingsSs = {
  getSpreadsheetTimeZone: () => 'Asia/Almaty',
  getSheets: () => [
    {
      getName: () => 'Записи',
      getDataRange: () => ({
        getValues: () => [
          ['Номер', 'Создано', 'Дата', 'Время', 'Конец', 'Клиент', 'Телефон', 'Авто', 'Услуги', 'Сумма', 'Статус', 'Коммент'],
          ['DT-1001', '2026-11-05 10:00:00', '2026-11-08', '10:00', '11:30', 'Клиент 1', '77011112233', 'BMW', 'Мойка', 12500, 'Новая', ''],
          ['DT-1002', '2026-11-05 10:05:00', '2026-11-08', '10:00', '11:30', 'Клиент 2', '77022223344', 'Audi', 'Мойка', 12500, 'Подтверждена', '']
        ]
      })
    }
  ]
};

const activeBookings = context.readActiveBookingsForDate(mockBookingsSs, '2026-11-08');
console.log('Active Bookings on 2026-11-08:', activeBookings);
if (activeBookings.length !== 2) throw new Error('Expected 2 active bookings on 2026-11-08');

// Check box availability at 10:00 (candidate: 600 to 690)
const checkAt1000 = (boxesCount) => {
  let busyBoxes = 0;
  for (const b of activeBookings) {
    if (600 < b.endMin && 690 > b.startMin) {
      busyBoxes++;
    }
  }
  return { busyBoxes, isAvailable: busyBoxes < boxesCount };
};

console.log('With 1 box:', checkAt1000(1));
if (checkAt1000(1).isAvailable !== false) throw new Error('Should NOT be available with 1 box when 2 bookings exist');

console.log('With 2 boxes:', checkAt1000(2));
if (checkAt1000(2).isAvailable !== false) throw new Error('Should NOT be available with 2 boxes when 2 bookings exist');

console.log('With 3 boxes:', checkAt1000(3));
if (checkAt1000(3).isAvailable !== true) throw new Error('SHOULD be available with 3 boxes when 2 bookings exist');

console.log('\n ALL 7 TEST SUITES PASSED PERFECTLY!');
