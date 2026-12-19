import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const KEY = 'gYu1s9N1wP';

// 18 studios definitions
const STUDIOS = [
  {
    slug: 'ali-pdr-service',
    firmId: '70000001096466053',
    studioName: 'Ali PDR Service',
    tagline: 'Профессиональное удаление вмятин без покраски (PDR) и детейлинг в Алматы',
    address: 'г. Алматы, ул. Жамбыла, 129/1',
    phone: '+7 701 800 99 08',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001096466053',
    initials: 'AP',
    facts: ['Немецкая PDR технология', 'Сохранение заводской краски', 'Гарантия на работы'],
    services: [
      { id: 'srv-1', name: 'Удаление вмятин без покраски (PDR)', price: 10000, durationMin: 60, description: 'Бережное устранение вмятин от града, ударов и парковочных контактов с сохранением заводского ЛКП.', active: true },
      { id: 'srv-2', name: 'Восстановительная полировка кузова', price: 45000, durationMin: 180, description: 'Устранение царапин, паутинки и возвращение зеркального блеска лакокрасочному покрытию.', active: true },
      { id: 'srv-3', name: 'Керамическое покрытие кузова', price: 75000, durationMin: 180, description: 'Надежная защита кузова от дорожных реагентов, выгорания на солнце и агрессивной химии.', active: true },
      { id: 'srv-4', name: 'Химчистка салона с озонацией', price: 40000, durationMin: 240, description: 'Глубокая экстракционная очистка всех поверхностей салона и антибактериальная обработка.', active: true },
      { id: 'srv-5', name: 'Локальная полировка царапин', price: 8000, durationMin: 30, description: 'Быстрое точечное удаление притертостей и поверхностных царапин без перекраски детали.', active: true },
      { id: 'srv-6', name: 'Антидождь на стекла', price: 12000, durationMin: 45, description: 'Нанопокрытие для превосходного гидрофоба и отличной видимости в любую непогоду.', active: true }
    ]
  },
  {
    slug: 'argymaq-detailing',
    firmId: '70000001118088439',
    studioName: 'ARGYMAQ DETAILING',
    tagline: 'Премиальный детейлинг, бронирование кузова и защита керамикой в Алматы',
    address: 'г. Алматы, ул. Брюсова, 4/1',
    phone: '+7 702 744 67 61',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001118088439',
    initials: 'AD',
    facts: ['Премиальные пленки PPF', 'Сертифицированные мастера', 'Контроль качества'],
    services: [
      { id: 'srv-1', name: '3-фазная детейлинг-мойка', price: 12000, durationMin: 60, description: 'Деликатная мойка кузова составами премиум-класса, очистка колесных дисков и бережная сушка.', active: true },
      { id: 'srv-2', name: 'Защитная оклейка пленкой (PPF)', price: 180000, durationMin: 300, description: 'Оклейка ударной части или кузова полиуретановой бронепленкой с эффектом самозатягивания.', active: true },
      { id: 'srv-3', name: 'Восстановительная полировка кузова', price: 50000, durationMin: 180, description: 'Многоэтапная полировка для максимального глянца и удаления голограмм.', active: true },
      { id: 'srv-4', name: 'Нанесение нанокерамики 9H', price: 85000, durationMin: 180, description: 'Сверхстойкий нанокерамический щит с глубоким мокрым блеском и мощным гидрофобом.', active: true },
      { id: 'srv-5', name: 'Комплексная химчистка салона', price: 50000, durationMin: 240, description: 'Полный детейлинг интерьера: разбор, очистка кожи и текстиля, консервация кондиционерами.', active: true },
      { id: 'srv-6', name: 'Антидождь на все стекла', price: 15000, durationMin: 45, description: 'Гидрофобное нанопокрытие всех стекол для безопасной езды на высоких скоростях.', active: true }
    ]
  },
  {
    slug: 'auto-spa',
    firmId: '70000001038031192',
    studioName: 'Auto Spa',
    tagline: 'Премиальный уход за автомобилем, автоспа и восстановительный детейлинг',
    address: 'г. Алматы, пр. Сейфуллина, 483',
    phone: '+7 701 428 74 46',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001038031192',
    initials: 'AS',
    facts: ['Премиум автокосметика', 'Комфортная зона ожидания', 'Внимание к деталям'],
    services: [
      { id: 'srv-1', name: 'Премиальный спа-комплекс мойки', price: 10000, durationMin: 60, description: 'Многоэтапный уход за кузовом, очистка труднодоступных мест кистями и сушка теплым воздухом.', active: true },
      { id: 'srv-2', name: 'Глубокая химчистка салона', price: 45000, durationMin: 240, description: 'Тщательная очистка пола, потолка, сидений и багажного отделения с гипоаллергенной химией.', active: true },
      { id: 'srv-3', name: 'Мягкая и восстановительная полировка', price: 40000, durationMin: 180, description: 'Устранение матовости, паутинки и возвращение заводской глубины цвета кузова.', active: true },
      { id: 'srv-4', name: 'Кварцевое покрытие кузова', price: 60000, durationMin: 150, description: 'Нанесение кварцевого гидрофобного слоя для сияющего блеска и защиты от дорожной грязи.', active: true },
      { id: 'srv-5', name: 'Чистка и консервация кожи', price: 25000, durationMin: 90, description: 'Деликатное очищение кожаных элементов и пропитка питательным кремом от пересыхания.', active: true },
      { id: 'srv-6', name: 'Мойка двигателя с консервацией', price: 18000, durationMin: 60, description: 'Безопасная очистка подкапотного пространства диэлектрическим составом и гидрофобный лак.', active: true }
    ]
  },
  {
    slug: 'bay-detailing-studio',
    firmId: '70000001104415473',
    studioName: 'Bay Detailing Studio',
    tagline: 'Студия эстетики авто, восстановительная полировка и керамическая защита',
    address: 'г. Алматы, ул. Жолдасбекова, 9а',
    phone: '+7 778 147 75 08',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001104415473',
    initials: 'BD',
    facts: ['Премиальные материалы', 'Опыт мастеров 7+ лет', 'Фотоотчет процесса'],
    services: [
      { id: 'srv-1', name: 'Детейлинг-мойка кузова', price: 12000, durationMin: 60, description: '3-фазная мойка с ручной проработкой эмблем и стыков, сушка турбосушкой.', active: true },
      { id: 'srv-2', name: 'Зеркальная полировка кузова', price: 55000, durationMin: 240, description: 'Полировка по технологии RUPES для устранения голограмм и микроцарапин.', active: true },
      { id: 'srv-3', name: 'Защитная керамика 2+1 слой', price: 90000, durationMin: 200, description: 'Многослойная нанокерамика: защита от гравия, соли, УФ и кристальный глянец.', active: true },
      { id: 'srv-4', name: 'Детейлинг химчистка салона', price: 50000, durationMin: 240, description: 'Химчистка интерьера с озонацией и консервацией всех пластиковых и кожаных элементов.', active: true },
      { id: 'srv-5', name: 'Бронирование фар и зон риска', price: 45000, durationMin: 90, description: 'Оклейка оптики и порогов прочным полиуретаном с защитой от сколов.', active: true },
      { id: 'srv-6', name: 'Озонирование и дезинфекция', price: 10000, durationMin: 30, description: 'Полное устранение посторонних запахов, бактерий и аллергенов в салоне авто.', active: true }
    ]
  },
  {
    slug: 'bop-detailing',
    firmId: '70000001089689376',
    studioName: 'Bop Detailing',
    tagline: 'Экспертный детейлинг, полировка кузова и защита премиальными пленками',
    address: 'г. Алматы, ул. Толе би, 301в',
    phone: '+7 747 610 66 52',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001089689376',
    initials: 'BP',
    facts: ['Корейские и США пленки', 'Индивидуальный подход', 'Точные сроки'],
    services: [
      { id: 'srv-1', name: 'Комплексная 3-фазная мойка', price: 10000, durationMin: 60, description: 'Бережная мойка кузова и колес, продувка кузова сжатым воздухом.', active: true },
      { id: 'srv-2', name: 'Абразивная полировка кузова', price: 50000, durationMin: 180, description: 'Устранение царапин, потускнения и придание идеальной гладкости ЛКП.', active: true },
      { id: 'srv-3', name: 'Нанесение жидкого стекла и керамики', price: 70000, durationMin: 150, description: 'Насыщенный цвет, сильный гидрофобный эффект и защита от выгорания.', active: true },
      { id: 'srv-4', name: 'Полная химчистка интерьера', price: 45000, durationMin: 210, description: 'Очистка сидений, ковролина, потолка и багажника с антибактериальной сушкой.', active: true },
      { id: 'srv-5', name: 'Оклейка антигравийной пленкой (PPF)', price: 160000, durationMin: 300, description: 'Надежная защита капота, бампера и зеркал от камней и дорожного пескоструя.', active: true },
      { id: 'srv-6', name: 'Гидрофобное покрытие стекол', price: 14000, durationMin: 45, description: 'Стекла остаются чистыми в дождь и грязь, щетки стеклоочистителя не требуются на трассе.', active: true }
    ]
  },
  {
    slug: 'boston-detailing',
    firmId: '70000001103813592',
    studioName: 'Boston Detailing',
    tagline: 'Американские стандарты детейлинга: безупречный блеск и защита вашего авто',
    address: 'г. Алматы, ул. Айтиева, 5/2',
    phone: '+7 707 149 80 60',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001103813592',
    initials: 'BS',
    facts: ['Американская автохимия', 'Топовое полировочное оборудование', 'Гарантия до 3 лет'],
    services: [
      { id: 'srv-1', name: 'Детейлинг мойка Premium', price: 12000, durationMin: 60, description: 'Трехфазная деликатная мойка кузова шампунями с нейтральным pH, очистка дисков.', active: true },
      { id: 'srv-2', name: 'Глубокая полировка кузова в 3 этапа', price: 60000, durationMin: 240, description: 'Устранение до 95% царапин, восстановление сочности цвета и зеркального отражения.', active: true },
      { id: 'srv-3', name: 'Нанокерамическая защита Boston Shield', price: 85000, durationMin: 180, description: 'Керамическое покрытие твердостью 9H с мощным водо- и грязеотталкивающим слоем.', active: true },
      { id: 'srv-4', name: 'Экстракционная химчистка салона', price: 50000, durationMin: 240, description: 'Глубокая очистка салона экстрактором с удалением въевшихся пятен и запахов.', active: true },
      { id: 'srv-5', name: 'Защитная пленка на ударную часть', price: 190000, durationMin: 300, description: 'Оклейка капота, бампера, крыльев и фар премиальным полиуретаном.', active: true },
      { id: 'srv-6', name: 'Консервация кожаных элементов интерьера', price: 20000, durationMin: 60, description: 'Питание натуральной кожи специальными бальзамами для предотвращения заломов.', active: true }
    ]
  },
  {
    slug: 'byd-rus-detailing',
    firmId: '70000001104886372',
    studioName: 'Byd Rus Detailing',
    tagline: 'Специализированный детейлинг электромобилей и премиальных авто в Алматы',
    address: 'г. Алматы, ул. Анет баба, 51а',
    phone: '+7 747 361 94 86',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001104886372',
    initials: 'BR',
    facts: ['Эксперты по электрокарам BYD', 'Безопасная химия без щелочи', 'Оклейка экранов и салона'],
    services: [
      { id: 'srv-1', name: 'Комплексный детейлинг-уход', price: 14000, durationMin: 60, description: 'Деликатная мойка кузова, безопасная сушка и чернение резины.', active: true },
      { id: 'srv-2', name: 'Полировка и устранение паутины', price: 48000, durationMin: 180, description: 'Мягкая полировка чувствительного лака современных электромобилей.', active: true },
      { id: 'srv-3', name: 'Премиум керамика для электрокаров', price: 80000, durationMin: 180, description: 'Устойчивое нанопокрытие, предотвращающее появление мелких царапин и пятен от воды.', active: true },
      { id: 'srv-4', name: 'Деликатная химчистка салона с сушкой', price: 48000, durationMin: 210, description: 'Безопасная очистка экокожи и мультимедиа-панелей с антистатическим эффектом.', active: true },
      { id: 'srv-5', name: 'Оклейка кузова матовой/глянцевой PPF', price: 170000, durationMin: 300, description: 'Бронирование ударной зоны качественным полиуретаном толщиной 190–210 микрон.', active: true },
      { id: 'srv-6', name: 'Бронирование дисплеев и консолей', price: 18000, durationMin: 60, description: 'Защита больших экранов и глянцевого пластика салона от отпечатков и царапин.', active: true }
    ]
  },
  {
    slug: 'car-flow-detailing',
    firmId: '70000001116313769',
    studioName: 'Car Flow Detailing',
    tagline: 'Преображение вашего автомобиля: полировка, керамика и детейлинг-защита',
    address: 'г. Алматы, ул. Каныша Сатпаева, 90/21',
    phone: '+7 747 821 18 07',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001116313769',
    initials: 'CF',
    facts: ['Качественная автохимия', 'Современные световые посты', 'Гарантия на все работы'],
    services: [
      { id: 'srv-1', name: '3-фазная детейлинг-мойка', price: 11000, durationMin: 60, description: 'Тщательная мойка по системе двух ведер, очистка выхлопных насадок и дисков.', active: true },
      { id: 'srv-2', name: 'Восстановительная полировка кузова', price: 45000, durationMin: 180, description: 'Устранение мелких дефектов и придание глубокого отражения лаку.', active: true },
      { id: 'srv-3', name: 'Нанесение керамического состава', price: 75000, durationMin: 180, description: 'Защитный барьер от выгорания, мелких сколов и химических ожогов.', active: true },
      { id: 'srv-4', name: 'Полная химчистка салона с паром', price: 45000, durationMin: 240, description: 'Паровая очистка воздуховодов, глубокая экстракция текстиля и пропитка кожи.', active: true },
      { id: 'srv-5', name: 'Бронирование зон риска полиуретаном', price: 150000, durationMin: 240, description: 'Оклейка передней части автомобиля от камней, веток и пескоструя.', active: true },
      { id: 'srv-6', name: 'Антидождь на лобовое и полусферу', price: 12000, durationMin: 45, description: 'Превосходная видимость при движении на трассе в проливной дождь.', active: true }
    ]
  },
  {
    slug: 'car-wash-department',
    firmId: '70000001047934282',
    studioName: 'Car Wash Department',
    tagline: 'Премиальный сервис на Аль-Фараби: бережная мойка, детейлинг и уход за интерьером',
    address: 'г. Алматы, пр. Аль-Фараби, 77/8',
    phone: '+7 700 799 13 13',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001047934282',
    initials: 'CD',
    facts: ['Локация на Аль-Фараби', 'Немецкие шампуни Koch Chemie', 'Уютная кофейня'],
    services: [
      { id: 'srv-1', name: 'Премиальная 3-фазная мойка', price: 12000, durationMin: 60, description: 'Бесконтактная фаза, деликатная ручная мойка, гидрофобный воск и сушка турбосушкой.', active: true },
      { id: 'srv-2', name: 'Комплексный спа-уход за интерьером', price: 25000, durationMin: 90, description: 'Глубокая влажная уборка, чистка ковров, кондиционер кожи и полировка вставок.', active: true },
      { id: 'srv-3', name: 'Глубокая химчистка салона', price: 55000, durationMin: 240, description: 'Полный комплекс химчистки всех элементов салона со снятием сидений и сушкой.', active: true },
      { id: 'srv-4', name: 'Мягкая полировка + жидкое стекло', price: 60000, durationMin: 180, description: 'Возвращение сочного блеска кузова и нанесение японского жидкого стекла.', active: true },
      { id: 'srv-5', name: 'Мойка подкапотного пространства', price: 18000, durationMin: 60, description: 'Безопасная чистка диэлектрическим гелем и консервация подкапотки.', active: true },
      { id: 'srv-6', name: 'Чернение и консервация шин и дисков', price: 8000, durationMin: 30, description: 'Очистка дисков от нагара колодок и нанесение стойкого силиконового кондиционера.', active: true }
    ]
  },
  {
    slug: 'carlion',
    firmId: '70000001097840324',
    studioName: 'Carlion Detailing',
    tagline: 'Индивидуальный детейлинг премиум-класса: броня, керамика, безупречный стиль',
    address: 'г. Алматы, ул. Каныша Сатпаева, 139',
    phone: '+7 707 015 56 99',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001097840324',
    initials: 'CL',
    facts: ['Сертификация Ceramic Pro', 'Собственная студия оклейки', 'Теплые боксы'],
    services: [
      { id: 'srv-1', name: 'Детейлинг мойка Carlion Care', price: 12000, durationMin: 60, description: 'Деликатная мойка с удалением битума, металлических вкраплений и сушкой.', active: true },
      { id: 'srv-2', name: 'Зеркальная полировка кузова', price: 50000, durationMin: 180, description: 'Многоступенчатая полировка лака с полным удалением паутины и микродефектов.', active: true },
      { id: 'srv-3', name: 'Керамическая защита Ceramic Pro 9H', price: 85000, durationMin: 180, description: 'Оригинальный состав Ceramic Pro: стойкий блеск, защита от сколов и выгорания.', active: true },
      { id: 'srv-4', name: 'Химчистка салона с озонированием', price: 48000, durationMin: 240, description: 'Устранение неприятных запахов, бактерий и глубокая очистка поверхностей.', active: true },
      { id: 'srv-5', name: 'Антигравийная защита кузова (PPF)', price: 180000, durationMin: 300, description: 'Оклейка ударной части полиуретановой броней с эффектом регенерации.', active: true },
      { id: 'srv-6', name: 'Керамика для кожаного салона', price: 30000, durationMin: 90, description: 'Защита светлой и темной кожи от джинсового окраса, грязи и затертостей.', active: true }
    ]
  },
  {
    slug: 'ceramic-of-car',
    firmId: '70000001046043003',
    studioName: 'Ceramic of Car',
    tagline: 'Эксперты по керамическим покрытиям, полировке и защите кузова в Алматы',
    address: 'г. Алматы, ул. Москвина, 25а',
    phone: '+7 707 873 81 12',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001046043003',
    initials: 'CC',
    facts: ['Специализация на нанокерамике', 'До 5 слоев защиты', 'Гарантия гидрофоба'],
    services: [
      { id: 'srv-1', name: 'Нанесение нанокерамики в 3 слоя', price: 95000, durationMin: 240, description: 'Многослойный керамический панцирь: базовый слой 9H + топ-слой супергидрофоб.', active: true },
      { id: 'srv-2', name: 'Восстановительная полировка кузова', price: 45000, durationMin: 180, description: 'Устранение голограмм, матовости и мелких царапин пастами Koch и Menzerna.', active: true },
      { id: 'srv-3', name: 'Детейлинг-мойка с консервацией лака', price: 10000, durationMin: 60, description: '3-фазная мойка с нанесением быстрого гидрофобного полимера.', active: true },
      { id: 'srv-4', name: 'Комплексная химчистка салона', price: 45000, durationMin: 240, description: 'Полный уход за всеми элементами интерьера: текстиль, пластик, кожа, багажник.', active: true },
      { id: 'srv-5', name: 'Оклейка полиуретановой бронепленкой', price: 160000, durationMin: 300, description: 'Бронирование капота, крыльев, фар и порогов качественной пленкой.', active: true },
      { id: 'srv-6', name: 'Антидождь Ultra Glaco на все стекла', price: 14000, durationMin: 45, description: 'Японское гидрофобное покрытие для абсолютного комфорта в дождь.', active: true }
    ]
  },
  {
    slug: 'comfort-lab',
    firmId: '70000001115361539',
    studioName: 'Comfort Lab',
    tagline: 'Лаборатория комфорта: детейлинг, шумоизоляция и защита кузова',
    address: 'г. Алматы, ул. Степная, 1Б',
    phone: '+7 777 489 12 69',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001115361539',
    initials: 'CL',
    facts: ['Премиальные материалы Comfortmat', 'Детейлинг под ключ', 'Сертификат качества'],
    services: [
      { id: 'srv-1', name: 'Детейлинг полировка кузова', price: 45000, durationMin: 180, description: 'Коррекция ЛКП с сохранением максимальной толщины заводского лака.', active: true },
      { id: 'srv-2', name: 'Керамическое гидрофобное покрытие', price: 70000, durationMin: 150, description: 'Защита от дорожных реагентов и птичьего помета с выраженным блеском.', active: true },
      { id: 'srv-3', name: 'Глубокая химчистка и сушка салона', price: 45000, durationMin: 210, description: 'Экстракция загрязнений и сушка автомобиля с озонацией салона.', active: true },
      { id: 'srv-4', name: 'Детейлинг мойка кузова и подвески', price: 12000, durationMin: 60, description: 'Очистка арок, подвески, дисков и кузова профессиональной автохимией.', active: true },
      { id: 'srv-5', name: 'Бронирование порогов и фар', price: 35000, durationMin: 90, description: 'Защита оптики и внутренних порогов от пескоструя и женских каблуков.', active: true },
      { id: 'srv-6', name: 'Устранение запахов (сухой туман)', price: 9000, durationMin: 30, description: 'Ароматизация и дезинфекция салона американским сухим туманом Burgess.', active: true }
    ]
  },
  {
    slug: 'cullinan-detailing-studio',
    firmId: '70000001083266618',
    studioName: 'Cullinan Detailing',
    tagline: 'Королевский уход за автомобилем: детейлинг, полировка и бронепленка премиум-класса',
    address: 'г. Алматы, ул. Байтурсынова, 179 блок 3',
    phone: '+7 778 222 21 22',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001083266618',
    initials: 'CD',
    facts: ['Премиум-класс обслуживания', 'Пленки SunTek и Stek', 'Закрытая охраняемая территория'],
    services: [
      { id: 'srv-1', name: '3-фазная мойка Cullinan Royal', price: 15000, durationMin: 60, description: 'Эксклюзивная мойка шампунями премиум-класса, бережная обработка кистями и сушка.', active: true },
      { id: 'srv-2', name: 'Ювелирная полировка кузова', price: 65000, durationMin: 240, description: 'Безупречная коррекция лака до зеркального отражения без срезания лишнего слоя.', active: true },
      { id: 'srv-3', name: 'Керамика премиум-сегмента', price: 110000, durationMin: 240, description: 'Многослойный керамический состав с максимальной стойкостью и гидрофобом.', active: true },
      { id: 'srv-4', name: 'Люкс-химчистка салона с уходом за кожей', price: 60000, durationMin: 270, description: 'Бережная очистка деликатных материалов, пропитка бальзамами LeTech.', active: true },
      { id: 'srv-5', name: 'Полная оклейка кузова антигравийной пленкой', price: 250000, durationMin: 360, description: 'Абсолютная защита кузова оригинальной полиуретановой пленкой Stek DynoShield.', active: true },
      { id: 'srv-6', name: 'Защита глянцевых вставок салона', price: 25000, durationMin: 90, description: 'Оклейка вставок рояльного лака в салоне полиуретановой пленкой.', active: true }
    ]
  },
  {
    slug: 'detail-masters',
    firmId: '70000001086834229',
    studioName: 'Detail Masters',
    tagline: 'Мастера детейлинга на Медеуском направлении: качество без компромиссов',
    address: 'г. Алматы, ул. Керей-Жанибек хандар, 17/1',
    phone: '+7 777 209 98 77',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001086834229',
    initials: 'DM',
    facts: ['Удобный заезд на Медеу', 'Проверенные мастера', 'Премиальное качество'],
    services: [
      { id: 'srv-1', name: 'Комплексная детейлинг-мойка', price: 12000, durationMin: 60, description: 'Глубокая очистка дисков, деликатная мойка кузова и кондиционер шин.', active: true },
      { id: 'srv-2', name: 'Коррекция лакокрасочного покрытия', price: 50000, durationMin: 180, description: 'Устранение голограмм, мелких царапин и оксидного слоя.', active: true },
      { id: 'srv-3', name: 'Нанесение керамической защиты 9H', price: 80000, durationMin: 180, description: 'Защитный барьер с мощным гидрофобным эффектом и глубоким блеском.', active: true },
      { id: 'srv-4', name: 'Антибактериальная химчистка интерьера', price: 48000, durationMin: 240, description: 'Тщательная экстракция пыли и аллергенов из всех текстильных и кожаных элементов.', active: true },
      { id: 'srv-5', name: 'Оклейка антигравийной пленкой (PPF)', price: 170000, durationMin: 300, description: 'Бронирование зон повышенного риска премиальным полиуретаном.', active: true },
      { id: 'srv-6', name: 'Антидождь на лобовое стекло', price: 10000, durationMin: 30, description: 'Стойкое гидрофобное покрытие для комфорта в мокрую погоду.', active: true }
    ]
  },
  {
    slug: 'detailing-centre-california',
    firmId: '70000001102010141',
    studioName: 'California Detailing',
    tagline: 'Американские технологии ухода за автомобилем в Алматы',
    address: 'г. Алматы, ул. Садовникова, 99',
    phone: '+7 775 888 28 88',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001102010141',
    initials: 'CD',
    facts: ['Технологии США', 'Современное освещение', 'Гарантия на полировку'],
    services: [
      { id: 'srv-1', name: 'Премиальная 3-фазная мойка', price: 11000, durationMin: 60, description: 'Бережная мойка, очистка дисков и решеток кистями, гидрофобный полимер.', active: true },
      { id: 'srv-2', name: 'Восстановительная полировка кузова', price: 45000, durationMin: 180, description: 'Удаление царапин, восстановление заводского глянца и насыщенности цвета.', active: true },
      { id: 'srv-3', name: 'Нанесение гидрофобной керамики', price: 75000, durationMin: 180, description: 'Защита от дорожных реагентов, выгорания и следов насекомых.', active: true },
      { id: 'srv-4', name: 'Глубокая химчистка салона с паром', price: 45000, durationMin: 240, description: 'Очистка паром и экстрактором с последующей сушкой и озонированием.', active: true },
      { id: 'srv-5', name: 'Защитная пленка (PPF)', price: 160000, durationMin: 300, description: 'Оклейка капота, бампера и зеркал полиуретановой броней.', active: true },
      { id: 'srv-6', name: 'Очистка и консервация подкапотки', price: 16000, durationMin: 60, description: 'Диэлектрическая очистка двигателя с нанесением защитного лака.', active: true }
    ]
  },
  {
    slug: 'dos-auto-detailing',
    firmId: '70000001100847914',
    studioName: 'Dos Auto Detailing',
    tagline: 'Профессиональный детейлинг авто: бронепленка, полировка и керамика',
    address: 'г. Алматы, ул. Толе би, 301/3',
    phone: '+7 778 384 92 47',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001100847914',
    initials: 'DD',
    facts: ['Опыт более 5 лет', 'Честные цены', 'Бережное отношение к авто'],
    services: [
      { id: 'srv-1', name: 'Детейлинг мойка 3 фазы', price: 10000, durationMin: 60, description: 'Деликатная мойка кузова, колес и сушка без разводов.', active: true },
      { id: 'srv-2', name: 'Мягкая и восстановительная полировка', price: 42000, durationMin: 180, description: 'Устранение паутинки, голограмм и придание глубокого блеска.', active: true },
      { id: 'srv-3', name: 'Керамическое покрытие 9H', price: 70000, durationMin: 150, description: 'Надежный гидрофобный слой с защитой от выгорания и реагентов.', active: true },
      { id: 'srv-4', name: 'Химчистка салона с сушкой', price: 42000, durationMin: 210, description: 'Комплексная влажная чистка всех элементов салона и багажника.', active: true },
      { id: 'srv-5', name: 'Оклейка бронепленкой зон риска', price: 140000, durationMin: 240, description: 'Защита ударных элементов кузова от сколов и царапин полиуретаном.', active: true },
      { id: 'srv-6', name: 'Комплексный гидрофоб стекол', price: 12000, durationMin: 45, description: 'Покрытие всех стекол составом антидождь для безопасной езды.', active: true }
    ]
  },
  {
    slug: 'garage-detailing',
    firmId: '70000001113419685',
    studioName: 'Garage Detailing',
    tagline: 'Студия клубного детейлинга на Достык: полировка, керамика и бронирование',
    address: 'г. Алматы, пр. Достык, 162 к6',
    phone: '+7 778 555 48 48',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001113419685',
    initials: 'GD',
    facts: ['Локация на пр. Достык', 'Клубная атмосфера', 'Премиальные составы'],
    services: [
      { id: 'srv-1', name: 'Клубная детейлинг-мойка', price: 14000, durationMin: 60, description: '3-фазная мойка кузова, очистка дисков и кондиционер для шин.', active: true },
      { id: 'srv-2', name: 'Восстановительная полировка в 3 шага', price: 55000, durationMin: 210, description: 'Полная коррекция лака до идеального зеркального блеска.', active: true },
      { id: 'srv-3', name: 'Керамическая защита премиум-уровня', price: 90000, durationMin: 200, description: 'Нанесение керамического панциря 9H с мощным гидрофобом.', active: true },
      { id: 'srv-4', name: 'Деликатная химчистка с уходом за кожей', price: 52000, durationMin: 240, description: 'Бережная очистка сидений и карт с нанесением защитного крема.', active: true },
      { id: 'srv-5', name: 'Антигравийная броня полиуретаном', price: 190000, durationMin: 300, description: 'Оклейка ударной части высококачественной полиуретановой пленкой.', active: true },
      { id: 'srv-6', name: 'Антидождь Aquapel на стекла', price: 15000, durationMin: 45, description: 'Оригинальный состав Aquapel с гарантией гидрофоба до 6 месяцев.', active: true }
    ]
  },
  {
    slug: 'graf-detailing',
    firmId: '70000001018828465',
    studioName: 'Graf Detailing',
    tagline: 'Графский уход за вашим авто: детейлинг, премиум керамика и защита PPF',
    address: 'г. Алматы, пр. Абая, 44/2',
    phone: '+7 778 888 80 20',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001018828465',
    initials: 'GD',
    facts: ['Премиум автокосметика', 'Сертифицированные мастера', 'Гарантия на покрытия'],
    services: [
      { id: 'srv-1', name: '3-фазная мойка кузова Graf Care', price: 12000, durationMin: 60, description: 'Многоступенчатая деликатная мойка кузова премиальными составами.', active: true },
      { id: 'srv-2', name: 'Зеркальная полировка кузова', price: 50000, durationMin: 180, description: 'Глубокая восстановительная полировка для идеального блеска ЛКП.', active: true },
      { id: 'srv-3', name: 'Керамическое покрытие кузова (2 слоя)', price: 85000, durationMin: 180, description: 'Нанесение 2 слоев керамики: защита от реагентов, выгорания и сколов.', active: true },
      { id: 'srv-4', name: 'Комплексная химчистка салона', price: 50000, durationMin: 240, description: 'Экстракция загрязнений, обработка кожи бальзамами и сушка.', active: true },
      { id: 'srv-5', name: 'Оклейка ударной части полиуретаном', price: 170000, durationMin: 300, description: 'Защита капота, бампера, крыльев и фар от сколов и царапин.', active: true },
      { id: 'srv-6', name: 'Консервация двигателя диэлектриком', price: 18000, durationMin: 60, description: 'Безопасная очистка подкапотного пространства с нанесением лака.', active: true }
    ]
  }
];

const targetWorkspace1 = 'C:/Users/ilyas/Desktop/вайбкод/сайт+таб pwa/clients';
const targetWorkspace2 = 'c:/Users/ilyas/Desktop/жеск темка pwa/clients';

async function downloadBuffer(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': 'https://2gis.kz/'
    }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

function generateLogoSvg(initials, name) {
  return `<svg width="500" height="500" viewBox="0 0 500 500" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#1F2127"/>
      <stop offset="100%" stop-color="#0E0F12"/>
    </radialGradient>
    <linearGradient id="strokeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3A3D46"/>
      <stop offset="100%" stop-color="#1C1D22"/>
    </linearGradient>
  </defs>
  <rect width="500" height="500" rx="120" fill="url(#bgGlow)"/>
  <rect x="12" y="12" width="476" height="476" rx="110" fill="none" stroke="url(#strokeGrad)" stroke-width="4"/>
  <circle cx="250" cy="220" r="140" fill="none" stroke="#2B2D35" stroke-width="2" stroke-dasharray="8 8"/>
  <text x="250" y="260" font-family="Arial, Helvetica, sans-serif" font-size="120" font-weight="900" fill="#F4F4F2" text-anchor="middle" letter-spacing="4">${initials}</text>
  <text x="250" y="370" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#8E939E" text-anchor="middle" letter-spacing="6">${name.toUpperCase().slice(0, 18)}</text>
</svg>`;
}

async function processStudio(s, index) {
  console.log(`\n======================================================`);
  console.log(`[${index + 1}/${STUDIOS.length}] Обработка: ${s.studioName} (${s.slug})`);
  console.log(`======================================================`);

  // 1. Fetch photos from 2GIS API
  const apiUrl = `https://api.photo.2gis.com/3.0/objects/${s.firmId}/albums/all/media?key=${KEY}&page_size=20`;
  const res = await fetch(apiUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Origin': 'https://2gis.kz',
      'Referer': 'https://2gis.kz/'
    }
  });
  const data = await res.json();
  const rawPhotos = (data.items || []).filter(item => item.photo && item.photo.url).map(item => item.photo.url);

  console.log(`📸 Найдено в 2ГИС: ${rawPhotos.length} фото.`);
  if (rawPhotos.length === 0) {
    console.warn(`⚠️ Нет фото для ${s.slug}!`);
    return;
  }

  // Pick 1 for hero and up to 5 for portfolio
  const heroUrl = rawPhotos[0];
  const portfolioUrls = rawPhotos.slice(1, 6);

  // Prepare directories in workspace 1
  const clientDir1 = path.join(targetWorkspace1, s.slug);
  const photosDir1 = path.join(clientDir1, 'photos');
  const heroDir1 = path.join(clientDir1, 'шапка');
  fs.mkdirSync(photosDir1, { recursive: true });
  fs.mkdirSync(heroDir1, { recursive: true });

  // Download & convert Hero photo
  console.log(`📥 Скачиваем шапку (hero)...`);
  const heroBuf = await downloadBuffer(heroUrl);
  await sharp(heroBuf)
    .resize({ width: 1920, height: 1080, fit: 'cover', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(path.join(photosDir1, 'hero.webp'));

  // Also keep a copy in шапка/
  await sharp(heroBuf)
    .resize({ width: 1920, height: 1080, fit: 'cover', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(path.join(heroDir1, 'hero.webp'));

  // Download & convert portfolio photos
  const photoPaths = [];
  for (let i = 0; i < portfolioUrls.length; i++) {
    const pUrl = portfolioUrls[i];
    const outName = `work-${i + 1}.webp`;
    console.log(`📥 Скачиваем фото портфолио ${i + 1}/${portfolioUrls.length}...`);
    try {
      const pBuf = await downloadBuffer(pUrl);
      await sharp(pBuf)
        .resize({ width: 1400, height: 950, fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(path.join(photosDir1, outName));
      photoPaths.push(`/clients/${s.slug}/photos/${outName}`);
    } catch (err) {
      console.warn(`Ошибка фото ${i}: ${err.message}`);
    }
  }

  // Generate Logo
  console.log(`🎨 Генерируем премиальный логотип (${s.initials})...`);
  const logoSvg = generateLogoSvg(s.initials, s.studioName);
  await sharp(Buffer.from(logoSvg))
    .webp({ quality: 90 })
    .toFile(path.join(clientDir1, 'logo.webp'));

  // Write info.txt
  const infoTxt = `=== ИНФОРМАЦИЯ О СТУДИИ ===
Название: ${s.studioName}
Слоган: ${s.tagline}
Адрес: ${s.address}
WhatsApp для теста: +7 777 777 77 77
Статус: Демо-режим (готов к показу клиенту)

=== УСЛУГИ И ЦЕНЫ ===
${s.services.map(srv => `• ${srv.name} — от ${srv.price.toLocaleString('ru-RU')} ₸ (~${srv.durationMin} мин)\n  ${srv.description}`).join('\n')}

=== ФОТОГРАФИИ ===
Шапка (фон Hero): Да (hero.webp)
Логотип: Да
Фото работ в портфолио: ${photoPaths.length} шт.
`;
  fs.writeFileSync(path.join(clientDir1, 'info.txt'), infoTxt, 'utf-8');

  // Write client.json
  const clientConfig = {
    slug: s.slug,
    studioName: s.studioName,
    tagline: s.tagline,
    currency: '₸',
    whatsapp: '77777777777',
    ownerEmail: '',
    address: s.address,
    colors: {
      primary: '#F4F4F2',
      accent: '#FFFFFF',
      themePreset: 'dark_studio'
    },
    logoUrl: `/clients/${s.slug}/logo.webp`,
    logoStyle: 'plain',
    heroPhoto: `/clients/${s.slug}/photos/hero.webp`,
    mapUrl: `https://maps.google.com/?q=${encodeURIComponent(s.address)}`,
    gisUrl: s.gisUrl,
    facts: s.facts,
    schedule: {
      openTime: '09:00',
      closeTime: '21:00',
      slotStepMin: 30,
      boxesCount: 2,
      maxDaysAhead: 30
    },
    scriptUrl: '',
    isDemo: true,
    services: s.services,
    photos: photoPaths
  };
  fs.writeFileSync(path.join(clientDir1, 'client.json'), JSON.stringify(clientConfig, null, 2), 'utf-8');

  // Copy to workspace 2
  const clientDir2 = path.join(targetWorkspace2, s.slug);
  fs.cpSync(clientDir1, clientDir2, { recursive: true });

  console.log(`✅ Клиент ${s.slug} успешно создан в обеих рабочих папках!`);
}

async function main() {
  console.log(`🚀 Начинаем создание 18 клиентских сайтов...`);
  for (let i = 0; i < STUDIOS.length; i++) {
    await processStudio(STUDIOS[i], i);
    // Be gentle to 2GIS CDN
    await new Promise(r => setTimeout(r, 400));
  }
  console.log(`\n🎉 ВСЕ 18 КЛИЕНТОВ УСПЕШНО СОБРАНЫ!`);
}

main().catch(console.error);
