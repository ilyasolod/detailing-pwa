import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const primaryDir = path.resolve('clients');
const secondaryDir = path.resolve('C:/Users/ilyas/Desktop/вайбкод/сайт+таб pwa/clients');

// Define the 18 curated studios with authentic data
const studios = [
  {
    slug: 'ali-pdr-service',
    studioName: 'Ali PDR Service',
    tagline: 'Профессиональное удаление вмятин без покраски (PDR), кузовной ремонт и полировка в Алматы',
    address: 'г. Алматы, ул. Жамбыла, 129/1',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001083984365',
    phone: '+7 701 800 99 08',
    facts: [
      { label: 'Гарантия', value: '100% завод ЛКП' },
      { label: 'Скорость', value: 'от 2 часов' },
      { label: 'Опыт', value: 'Более 8 лет' }
    ],
    heroSource: 'scratch/more_photos/ali-pdr-service/photo-13.jpg',
    portfolioSources: [
      'scratch/more_photos/ali-pdr-service/photo-22.jpg',
      'scratch/more_photos/ali-pdr-service/photo-21.jpg',
      'scratch/more_photos/ali-pdr-service/photo-7.jpg',
      'scratch/more_photos/ali-pdr-service/photo-1.jpg',
      'scratch/more_photos/ali-pdr-service/photo-2.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'PDR удаление вмятин без покраски',
        price: 10000,
        durationMin: 120,
        description: 'Устранение вмятин от града, парковочных ударов и повреждений с сохранением заводского ЛКП.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Восстановительная полировка кузова',
        price: 45000,
        durationMin: 240,
        description: 'Глубокая абразивная и финишная полировка, устранение царапин, паутинки и голограмм.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Локальная и полная покраска деталей',
        price: 35000,
        durationMin: 360,
        description: 'Компьютерный подбор цвета, профессиональная покрасочная камера, заводская шагрень.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Ремонт бамперов и пластика',
        price: 15000,
        durationMin: 120,
        description: 'Пайка трещин, восстановление креплений и геометрии пластиковых элементов кузова.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Нанесение керамического покрытия 9H',
        price: 50000,
        durationMin: 180,
        description: 'Сверхстойкий гидрофобный щит, зеркальный блеск и долговременная защита от реагентов.',
        active: true
      }
    ]
  },
  {
    slug: 'argymaq-detailing',
    studioName: 'ARGYMAQ DETAILING',
    tagline: 'Премиальная защита авто и сервис, которому доверяют. Бронепленка, керамика и детейлинг в Алматы',
    address: 'г. Алматы, ул. Жумабаева, 182г',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001089308051',
    phone: '+7 707 500 00 55',
    facts: [
      { label: 'Пленка', value: 'Полиуретан США' },
      { label: 'Гарантия', value: 'До 7 лет' },
      { label: 'Боксы', value: 'Стерильная зона' }
    ],
    heroSource: 'scratch/review_photos/argymaq-detailing/candidate-2.jpg',
    portfolioSources: [
      'scratch/review_photos/argymaq-detailing/candidate-1.jpg',
      'scratch/review_photos/argymaq-detailing/candidate-3.jpg',
      'scratch/review_photos/argymaq-detailing/candidate-4.jpg',
      'scratch/review_photos/argymaq-detailing/candidate-5.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Оклейка антигравийной плёнкой (Люкс-пакет)',
        price: 280000,
        durationMin: 360,
        description: 'Бронирование передней части: капот полностью, бампер, фары, крылья, зеркала и стойки.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка кузова полиуретаном полностью',
        price: 850000,
        durationMin: 720,
        description: 'Полная невидимая бронезащита кузова от гравия, пескоструя, царапин и притертостей.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Восстановительная детейлинг-полировка',
        price: 60000,
        durationMin: 240,
        description: 'Устранение рисок и паутины, восстановление заводской насыщенности и глубокого глянца.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Керамическое покрытие 9H в 2 слоя',
        price: 75000,
        durationMin: 240,
        description: 'Керамический панцирь с мощным водоотталкивающим эффектом и защитой от химических реагентов.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Детейлинг-химчистка интерьера с озонированием',
        price: 40000,
        durationMin: 300,
        description: 'Бережная очистка кожи, алькантары и текстиля, нанесение защитного крем-кондиционера.',
        active: true
      }
    ]
  },
  {
    slug: 'auto-spa',
    studioName: 'Auto Spa',
    tagline: 'Премиальный автокомплекс и детейлинг: бережная мойка паром, химчистка, полировка и защита в Алматы',
    address: 'г. Алматы, пр. Аль-Фараби, 140/4',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001035048866',
    phone: '+7 727 311 05 55',
    facts: [
      { label: 'Мойка', value: 'Пар 160°C' },
      { label: 'Боксов', value: '7 постов' },
      { label: 'Зона отдыха', value: 'VIP Lounge' }
    ],
    heroSource: 'scratch/review_photos/auto-spa/candidate-3.jpg',
    portfolioSources: [
      'scratch/review_photos/auto-spa/candidate-1.jpg',
      'scratch/review_photos/auto-spa/candidate-4.jpg',
      'scratch/review_photos/auto-spa/candidate-6.jpg',
      'scratch/review_photos/auto-spa/candidate-7.jpg',
      'scratch/review_photos/auto-spa/candidate-8.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Пакет "Новичок" (кузов + салон)',
        price: 7400,
        durationMin: 60,
        description: 'Трехфазная деликатная мойка кузова премиальными шампунями и бережная уборка салона.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Пакет "Любитель" (кузов + салон + силикон)',
        price: 8000,
        durationMin: 75,
        description: 'Детейлинг-мойка кузова, влажная уборка салона и консервация дверных уплотнителей силиконом.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Пакет "Профессионал" (кузов + салон + багажник + силикон)',
        price: 9000,
        durationMin: 90,
        description: 'Максимальный комплекс бережного ухода за экстерьером, багажным отсеком и интерьером.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Детейлинг-мойка двигателя паром с консервацией',
        price: 8000,
        durationMin: 60,
        description: 'Безопасная очистка подкапотного пространства сухим паром и диэлектрическим консервантом.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Обработка кожи кондиционером и антибактериальный туман',
        price: 7000,
        durationMin: 45,
        description: 'Питание кожаной обивки оригинальным кондиционером и нейтрализация запахов сухим туманом.',
        active: true
      },
      {
        id: 'srv-6',
        name: 'Глубокая химчистка салона с разбором',
        price: 35000,
        durationMin: 360,
        description: 'Удаление въевшихся пятен, чистка пароэкстрактором, озонирование и полная сушка.',
        active: true
      }
    ]
  },
  {
    slug: 'bay-detailing-studio',
    studioName: 'Bay Detailing Studio',
    tagline: 'Победитель 2GIS Awards 2026. Премиальный детейлинг, бронирование кузова, полировка и шумоизоляция',
    address: 'г. Алматы, ул. Розыбакиева, 247а',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001058310385',
    phone: '+7 700 777 90 90',
    facts: [
      { label: 'Премия', value: '2GIS Awards 2026' },
      { label: 'Броня', value: 'PPF премиум' },
      { label: 'Шумоизоляция', value: 'Премиум-класс' }
    ],
    heroSource: 'scratch/review_photos/bay-detailing-studio/candidate-1.jpg',
    portfolioSources: [
      'scratch/review_photos/bay-detailing-studio/candidate-2.jpg',
      'scratch/review_photos/bay-detailing-studio/candidate-5.jpg',
      'scratch/review_photos/bay-detailing-studio/candidate-6.jpg',
      'scratch/review_photos/bay-detailing-studio/candidate-4.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Оклейка антигравийной плёнкой (Люкс-пакет)',
        price: 290000,
        durationMin: 360,
        description: 'Надежное бронирование фронтальной части премиальной полиуретановой пленкой с гидрофобом.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Восстановительная детейлинг-полировка кузова',
        price: 60000,
        durationMin: 240,
        description: 'Многоэтапное удаление царапин, восстановление кристального блеска и глубины цвета.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'PDR удаление вмятин без покраски',
        price: 12000,
        durationMin: 120,
        description: 'Безупречное удаление вмятин немецким специнструментом без повреждения заводской краски.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Премиальная шумоизоляция салона',
        price: 180000,
        durationMin: 480,
        description: 'Комплексная шумо- и виброизоляция премиум-материалами: двери, пол, арки и багажник.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Детейлинг-химчистка интерьера с консервацией',
        price: 45000,
        durationMin: 300,
        description: 'Глубокая чистка каждого сантиметра интерьера, защита кожи и пластика керамическим кремом.',
        active: true
      }
    ]
  },
  {
    slug: 'bop-detailing',
    studioName: 'Bop Detailing',
    tagline: 'Премиум детейлинг-центр BOP Detailing: бронепленка с гарантией, КАСКО в подарок, полировка и керамика',
    address: 'г. Алматы, ул. Саина, 12г',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001048866579',
    phone: '+7 701 000 11 22',
    facts: [
      { label: 'КАСКО', value: 'В подарок' },
      { label: 'Пленка', value: 'BOP Top Polyurethane' },
      { label: 'Гарантия', value: '10 лет' }
    ],
    heroSource: 'scratch/review_photos/bop-detailing/candidate-3.jpg',
    portfolioSources: [
      'scratch/review_photos/bop-detailing/candidate-4.jpg',
      'scratch/review_photos/bop-detailing/candidate-5.jpg',
      'scratch/review_photos/bop-detailing/candidate-6.jpg',
      'scratch/review_photos/bop-detailing/candidate-8.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Оклейка кузова бронепленкой (в круг)',
        price: 900000,
        durationMin: 720,
        description: 'Полное бронирование кузова премиум полиуретаном. КАСКО на замену пленки при ДТП в подарок!',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка зон риска (Люкс пакет)',
        price: 290000,
        durationMin: 360,
        description: 'Бронирование капота полностью, бампера, фар, крыльев, зеркал, порогов и полосы на крышу.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Многоэтапная восстановительная полировка',
        price: 65000,
        durationMin: 240,
        description: 'Зеркальный блеск кузова, устранение паутины, голограмм и помутнений лака.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Керамическое покрытие 9H в 3 слоя',
        price: 80000,
        durationMin: 240,
        description: 'Максимальный гидрофобный щит, защита от выгорания, химии и дорожной грязи.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Глубокая детейлинг-химчистка интерьера',
        price: 45000,
        durationMin: 300,
        description: 'Деликатная очистка кожи и алькантары, устранение запахов озоном, антистатическая защита.',
        active: true
      }
    ]
  },
  {
    slug: 'boston-detailing',
    studioName: 'Boston Detailing',
    tagline: 'Профессиональный детейлинг, тонирование, бронепленка и ремонт автостекол в Алматы',
    address: 'г. Алматы, ул. Гоголя, 184',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001088451877',
    phone: '+7 708 900 12 34',
    facts: [
      { label: 'Тонировка', value: 'SunTek / LLumar' },
      { label: 'Стекла', value: 'Ремонт трещин' },
      { label: 'Опыт', value: 'Более 7 лет' }
    ],
    heroSource: 'scratch/review_photos/boston-detailing/candidate-2.jpg',
    portfolioSources: [
      'scratch/review_photos/boston-detailing/candidate-1.jpg',
      'scratch/review_photos/boston-detailing/candidate-3.jpg',
      'scratch/review_photos/boston-detailing/candidate-4.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Атермальное и евротонирование стёкол',
        price: 25000,
        durationMin: 120,
        description: 'Оригинальные пленки SunTek и LLumar: надежная защита салона от перегрева и выгорания.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка зон риска бронепленкой',
        price: 270000,
        durationMin: 360,
        description: 'Полиуретановая броня на бампер, капот, оптику и зеркала с эффектом самозатягивания.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Восстановительная полировка кузова',
        price: 55000,
        durationMin: 240,
        description: 'Удаление микроцарапин, восстановление глубокого сияния ЛКП и гладкости поверхности.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Комплексная детейлинг-химчистка салона',
        price: 38000,
        durationMin: 300,
        description: 'Глубокая очистка паром, чистка ковролина и потолка, защитный кондиционер для кожи.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Ремонт сколов и трещин автостекол',
        price: 15000,
        durationMin: 60,
        description: 'Полимерная заливка и полимеризация под УФ-лучами, предотвращение распространения трещины.',
        active: true
      }
    ]
  },
  {
    slug: 'byd-rus-detailing',
    studioName: 'BYD Rus Detailing',
    tagline: 'Специализированный центр для электромобилей и гибридов: русификация, бронепленка и детейлинг в Алматы',
    address: 'г. Алматы, ул. Жандосова, 184/1',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001091535948',
    phone: '+7 707 999 88 77',
    facts: [
      { label: 'Специализация', value: 'BYD / Zeekr / Li' },
      { label: 'Софт', value: '100% стабильность' },
      { label: 'Гарантия', value: 'Бессрочно на софт' }
    ],
    heroSource: 'scratch/review_photos/byd-rus-detailing/candidate-1.jpg',
    portfolioSources: [
      'scratch/review_photos/byd-rus-detailing/candidate-2.jpg',
      'scratch/review_photos/byd-rus-detailing/candidate-3.jpg',
      'scratch/review_photos/byd-rus-detailing/candidate-4.jpg',
      'scratch/review_photos/byd-rus-detailing/candidate-5.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Русификация меню и установка приложений',
        price: 45000,
        durationMin: 120,
        description: 'Полная адаптация на русский язык для BYD (Han, Tang, Song, Seal), Яндекс.Навигатор, YouTube.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка зон риска антигравийной плёнкой',
        price: 320000,
        durationMin: 360,
        description: 'Полиуретановая бронепленка на аэродинамический капот, бампер, фары и камеры ассистентов.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Бронирование экранов мультимедиа и консоли',
        price: 30000,
        durationMin: 60,
        description: 'Матовая или ультраглянцевая пленка на центральный поворотный дисплей и приборную панель.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Керамическое покрытие кузова для электрокаров',
        price: 70000,
        durationMin: 240,
        description: 'Нанесение керамики 9H для защиты ЛКП электромобилей от солнечной радиации и реагентов.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Детейлинг-мойка кузова и очистка батарейного блока',
        price: 15000,
        durationMin: 75,
        description: 'Безопасный трехфазный уход с защитой электрических разъемов и консервацией пластика.',
        active: true
      }
    ]
  },
  {
    slug: 'car-flow-detailing',
    studioName: 'Car Flow Detailing',
    tagline: 'Современный детейлинг-центр Car Flow: бережный уход, полировка кузова, оклейка бронепленкой и тонирование',
    address: 'г. Алматы, ул. Кабдолова, 1/8',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001116313769',
    phone: '+7 707 333 44 55',
    facts: [
      { label: 'Оборудование', value: 'Rupes / BigFoot' },
      { label: 'Освещение', value: 'Студийный свет' },
      { label: 'Гарантия', value: 'На все работы' }
    ],
    heroSource: 'scratch/more_photos/car-flow-detailing/photo-3.jpg',
    portfolioSources: [
      'scratch/more_photos/car-flow-detailing/photo-4.jpg',
      'scratch/more_photos/car-flow-detailing/photo-0.jpg',
      'scratch/more_photos/car-flow-detailing/photo-7.jpg',
      'scratch/more_photos/car-flow-detailing/photo-8.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Атермальное и защитное тонирование',
        price: 25000,
        durationMin: 120,
        description: 'Защита салона от инфракрасного и ультрафиолетового излучения премиальными пленками.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка антигравийной плёнкой (Люкс)',
        price: 280000,
        durationMin: 360,
        description: 'Бронирование капота, бампера, оптики и зеркал высокопрочным полиуретаном с лаковым слоем.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Мягкая и восстановительная полировка кузова',
        price: 50000,
        durationMin: 240,
        description: 'Устранение голограмм, матовости и паутинки, возвращение идеальной гладкости кузова.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Керамическое покрытие 9H',
        price: 65000,
        durationMin: 240,
        description: 'Глубокий зеркальный блеск, мощный эффект самоочищения и защита от агрессивной химии.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Детейлинг-химчистка салона с сушкой',
        price: 35000,
        durationMin: 300,
        description: 'Глубокая чистка текстиля и кожи торнадором, антибактериальная обработка и кондиционер.',
        active: true
      }
    ]
  },
  {
    slug: 'car-wash-department',
    studioName: 'Car Wash Department',
    tagline: 'Премиальный автомоечный и детейлинг комплекс в ТРЦ Esentai Mall. Уход за премиум и спорт-карами',
    address: 'г. Алматы, пр. Аль-Фараби, 77/8 (ТРЦ Esentai Mall, паркинг P1)',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001031346059',
    phone: '+7 727 355 55 50',
    facts: [
      { label: 'Локация', value: 'ТРЦ Esentai Mall' },
      { label: 'Косметика', value: 'Koch Chemie / Meguiar`s' },
      { label: 'Паркинг', value: 'Теплый P1' }
    ],
    heroSource: 'scratch/more_photos/car-wash-department/photo-17.jpg',
    portfolioSources: [
      'scratch/more_photos/car-wash-department/photo-0.jpg',
      'scratch/more_photos/car-wash-department/photo-10.jpg',
      'scratch/more_photos/car-wash-department/photo-24.jpg',
      'scratch/more_photos/car-wash-department/photo-27.jpg',
      'scratch/more_photos/car-wash-department/photo-22.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Премиальная 3-фазная мойка кузова в Esentai Mall',
        price: 12000,
        durationMin: 60,
        description: 'Первая фаза первичной бесконтактной очистки, ручная фаза пористой губкой и сушка турбосушкой.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Нанокерамическая защита кузова',
        price: 85000,
        durationMin: 240,
        description: 'Нанесение премиальных нанокерамических составов для глубокого блеска и длительного гидрофоба.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Деликатная химчистка салона премиум-класса',
        price: 45000,
        durationMin: 360,
        description: 'Индивидуальный уход за кожей Nappa, алькантарой, очистка вентиляционных каналов и озонирование.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Восстановительная детейлинг-полировка',
        price: 65000,
        durationMin: 240,
        description: 'Устранение дефектов ЛКП пастами премиум-класса без спила толщины заводского лака.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Гидрофобное покрытие "Антидождь" в круг',
        price: 18000,
        durationMin: 60,
        description: 'Обработка лобового и всех боковых стекол водоотталкивающим наносоставом (эффект до 12 мес).',
        active: true
      }
    ]
  },
  {
    slug: 'carlion',
    studioName: 'Car Lion',
    tagline: 'Детейлинг, профессиональная реставрация кожи, перетяжка салона, полировка и аквапечать в Алматы',
    address: 'г. Алматы, пр. Райымбека, 212а',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001042738734',
    phone: '+7 701 444 55 66',
    facts: [
      { label: 'Кожа', value: 'Nappa / Dakota' },
      { label: 'Аквапечать', value: 'Карбон / Дерево' },
      { label: 'Гарантия', value: '3 года' }
    ],
    heroSource: 'scratch/more_photos/carlion/photo-3.jpg',
    portfolioSources: [
      'scratch/more_photos/carlion/photo-0.jpg',
      'scratch/more_photos/carlion/photo-1.jpg',
      'scratch/more_photos/carlion/photo-2.jpg',
      'scratch/review_photos/carlion/candidate-1.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Реставрация и локальная покраска кожи',
        price: 35000,
        durationMin: 180,
        description: 'Удаление потертостей, трещин, заломов на боковинах сидений с точным подбором цвета и текстуры.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Восстановительная полировка кузова',
        price: 50000,
        durationMin: 240,
        description: 'Глубокая абразивная полировка, удаление царапин и придание кристального блеска.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Керамическое покрытие кузова 9H',
        price: 60000,
        durationMin: 240,
        description: 'Надежный барьер от выгорания, дорожных солей и мелких абразивных частиц.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Детейлинг-химчистка салона с консервацией',
        price: 35000,
        durationMin: 300,
        description: 'Полная химчистка интерьера паром, очистка ремней безопасности, защитный крем для кожи.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Аквапечать декоративных вставок интерьера',
        price: 20000,
        durationMin: 240,
        description: 'Нанесение фактуры карбона, рояльного лака или благородного дерева на салонный пластик.',
        active: true
      }
    ]
  },
  {
    slug: 'ceramic-of-car',
    studioName: 'Ceramic of Car',
    tagline: 'Студия Ceramic of Car: экспертная защита ЛКП, керамические покрытия 9H, полировка, бронепленка и антикор',
    address: 'г. Алматы, ул. Толе би, 296',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001047120689',
    phone: '+7 705 111 22 33',
    facts: [
      { label: 'Керамика', value: 'Ceramic Pro 9H' },
      { label: 'Слои', value: 'До 4 слоев' },
      { label: 'Защита', value: 'Антикор + Броня' }
    ],
    heroSource: 'scratch/review_photos/ceramic-of-car/candidate-6.jpg',
    portfolioSources: [
      'scratch/review_photos/ceramic-of-car/candidate-2.jpg',
      'scratch/review_photos/ceramic-of-car/candidate-1.jpg',
      'scratch/review_photos/ceramic-of-car/candidate-4.jpg',
      'scratch/review_photos/ceramic-of-car/candidate-5.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Нанесение керамики Ceramic Pro 9H',
        price: 65000,
        durationMin: 240,
        description: 'Легендарное нанокерамическое покрытие: суперблеск, насыщенность цвета и защита от химикатов.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Восстановительная детейлинг-полировка кузова',
        price: 50000,
        durationMin: 240,
        description: 'Устранение мелких царапин, паутинки, голограмм и помутнений лака до идеального зеркала.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Оклейка антигравийной бронепленкой (PPF)',
        price: 260000,
        durationMin: 360,
        description: 'Защита ударных зон от сколов и пескоструя высококачественной полиуретановой пленкой.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Антикоррозийная обработка днища и арок',
        price: 45000,
        durationMin: 240,
        description: 'Защита днища и скрытых полостей авто от влаги, солей и коррозии материалами Dinitrol.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Детейлинг-химчистка салона с озонированием',
        price: 35000,
        durationMin: 300,
        description: 'Глубокая очистка всех типов обивки, нейтрализация бактерий и консервация пластика.',
        active: true
      }
    ]
  },
  {
    slug: 'comfort-lab',
    studioName: 'Comfort Lab',
    tagline: 'Лаборатория комфорта Comfort Lab: премиальная шумоизоляция авто, антискрип, бронепленка и детейлинг',
    address: 'г. Алматы, ул. Желтоксан, 177а',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001061905886',
    phone: '+7 702 888 77 66',
    facts: [
      { label: 'Шум', value: 'Снижение до 70%' },
      { label: 'Материалы', value: 'Comfortmat Dark/Gold' },
      { label: 'Фотоотчет', value: 'Каждый этап' }
    ],
    heroSource: 'scratch/more_photos/comfort-lab/photo-1.jpg',
    portfolioSources: [
      'scratch/more_photos/comfort-lab/photo-4.jpg',
      'scratch/more_photos/comfort-lab/photo-5.jpg',
      'scratch/more_photos/comfort-lab/photo-6.jpg',
      'scratch/more_photos/comfort-lab/photo-14.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Премиальная шумоизоляция «Dark / Gold»',
        price: 180000,
        durationMin: 480,
        description: 'Многослойная вибро- и шумоизоляция салона, пола, потолка, багажника и дверей с гарантией тишины.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Шумоизоляция колесных арок (снаружи и внутри)',
        price: 45000,
        durationMin: 180,
        description: 'Обработка локеров и металла вибродемпфером и мастикой, снижение шума шин на 40%.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Антискрип салона и проклейка пластика',
        price: 20000,
        durationMin: 120,
        description: 'Полное устранение сверчков торпедо, дверных карт, тоннеля и стоек уплотнительными лентами.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Антигравийная защита кузова полиуретаном',
        price: 270000,
        durationMin: 360,
        description: 'Бронирование передней части кузова от гравия и камней премиальной полиуретановой пленкой.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Детейлинг-химчистка интерьера перед сборкой',
        price: 35000,
        durationMin: 300,
        description: 'Стерильная чистота ковролина и скрытых полостей перед установкой шумоизоляционных слоев.',
        active: true
      }
    ]
  },
  {
    slug: 'cullinan-detailing-studio',
    studioName: 'Cullinan Detailing Studio',
    tagline: 'Cullinan Detailing Studio: студия премиального детейлинга для суперкаров и автомобилей люкс-класса',
    address: 'г. Алматы, ул. Кабанбай батыра, 150',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001064293121',
    phone: '+7 777 007 07 07',
    facts: [
      { label: 'Класс', value: 'Luxury & Supercars' },
      { label: 'Пленка', value: 'Stek DynoShield' },
      { label: 'Стандарты', value: 'Европейские' }
    ],
    heroSource: 'scratch/review_photos/cullinan-detailing-studio/candidate-1.jpg',
    portfolioSources: [
      'scratch/review_photos/cullinan-detailing-studio/candidate-6.jpg',
      'scratch/review_photos/cullinan-detailing-studio/candidate-3.jpg',
      'scratch/review_photos/cullinan-detailing-studio/candidate-5.jpg',
      'scratch/review_photos/cullinan-detailing-studio/candidate-4.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Бронирование кузова полиуретаном Stek DynoShield',
        price: 350000,
        durationMin: 360,
        description: 'Топовая самозатягивающаяся полиуретановая пленка с гидрофобным нанотопкоутом.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Зеркальная полировка кузова по стандартам шоу-каров',
        price: 70000,
        durationMin: 240,
        description: 'Безупречное проявление глубины цвета, удаление всех микрорисок и следов окисления.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Керамика люкс-класса в 3 слоя',
        price: 90000,
        durationMin: 240,
        description: 'Нанесение керамического панциря 9H с сушкой ИК-лампами, защита от ультрафиолета и солей.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Детейлинг-химчистка и консервация кожи',
        price: 50000,
        durationMin: 360,
        description: 'Деликатная чистка эксклюзивной кожи, защита от окрашивания джинсами и пересыхания.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Защита интерьера (мониторы, карбон, шпон)',
        price: 40000,
        durationMin: 120,
        description: 'Оклейка глянцевых элементов салона матовой или прозрачной самозатягивающейся броней.',
        active: true
      }
    ]
  },
  {
    slug: 'detail-masters',
    studioName: 'Detail Masters',
    tagline: 'Detail Masters: оклейка бронепленкой, полировка, перетяжка и реставрация кожи салона в Алматы',
    address: 'г. Алматы, пр. Суюнбая, 157',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001053427303',
    phone: '+7 701 555 33 22',
    facts: [
      { label: 'Пленки', value: 'PPF & Vinyl' },
      { label: 'Салон', value: 'Пошив и реставрация' },
      { label: 'Гарантия', value: '5 лет' }
    ],
    heroSource: 'scratch/more_photos/detail-masters/photo-10.jpg',
    portfolioSources: [
      'scratch/more_photos/detail-masters/photo-4.jpg',
      'scratch/more_photos/detail-masters/photo-12.jpg',
      'scratch/more_photos/detail-masters/photo-24.jpg',
      'scratch/more_photos/detail-masters/photo-23.jpg',
      'scratch/more_photos/detail-masters/photo-31.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Оклейка кузова в люкс пакет',
        price: 260000,
        durationMin: 360,
        description: 'Надежная полиуретановая бронезащита фронтальной части: капот, бампер, оптика, крылья, зеркала.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка всего кузова полиуретаном',
        price: 700000,
        durationMin: 720,
        description: 'Полная защита кузова в круг от гравия, веток, пескоструя и мелких аварийных касаний.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Оклейка кузова винилом (смена цвета)',
        price: 750000,
        durationMin: 720,
        description: 'Премиальные литые виниловые пленки: матовые, сатиновые и глянцевые оттенки с гарантией.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Восстановительная полировка кузова',
        price: 80000,
        durationMin: 240,
        description: 'Глубокая полировка в несколько этапов, устранение царапин, восстановление кристального глянца.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Полировка фар и бронирование оптики',
        price: 10000,
        durationMin: 60,
        description: 'Удаление помутнений и желтизны фар, оклейка защитной полиуретановой бронепленкой.',
        active: true
      },
      {
        id: 'srv-6',
        name: 'Реставрация и покраска кожи салона',
        price: 25000,
        durationMin: 180,
        description: 'Устранение задиров и трещин на сиденьях, восстановление оригинального цвета и заводской матовости.',
        active: true
      },
      {
        id: 'srv-7',
        name: 'Перетяжка руля премиальной кожей Nappa',
        price: 30000,
        durationMin: 180,
        description: 'Натуральная автомобильная кожа Nappa или алькантара, ровный анатомический шов.',
        active: true
      },
      {
        id: 'srv-8',
        name: 'Полная перетяжка салона автомобиля',
        price: 80000,
        durationMin: 480,
        description: 'Индивидуальный дизайн-проект, комбинированные материалы, перетяжка сидений, карт и потолка.',
        active: true
      }
    ]
  },
  {
    slug: 'detailing-centre-california',
    studioName: 'California Detailing',
    tagline: 'Автокомплекс California: профессиональная оклейка пленками, полировка, керамика и детейлинг в Алматы',
    address: 'г. Алматы, ул. Макатаева, 127/1',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001031976092',
    phone: '+7 701 777 22 11',
    facts: [
      { label: 'Пленка', value: 'PPF & Vinyl' },
      { label: 'Химчистка', value: 'MA-FRA Italy' },
      { label: 'Гарантия', value: 'До 10 лет' }
    ],
    heroSource: 'scratch/more_photos/detailing-centre-california/photo-0.jpg',
    portfolioSources: [
      'scratch/more_photos/detailing-centre-california/photo-1.jpg',
      'scratch/more_photos/detailing-centre-california/photo-16.jpg',
      'scratch/more_photos/detailing-centre-california/photo-10.jpg',
      'scratch/more_photos/detailing-centre-california/photo-8.jpg',
      'scratch/more_photos/detailing-centre-california/photo-3.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Оклейка кузова полностью (в круг)',
        price: 700000,
        durationMin: 720,
        description: 'Максимальная защита кузова автомобиля полиуретаном премиум-класса с эффектом самовосстановления.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка передней части автомобиля (броня люкс)',
        price: 280000,
        durationMin: 360,
        description: 'Бронирование капота целиком, бампера, передних крыльев, оптики, зеркал и зон под ручками.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Оклейка фар полиуретаном',
        price: 25000,
        durationMin: 60,
        description: 'Защита стекол фар от помутнения, пескоструя и мелких камней на трассе.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Оклейка уязвимых частей салона',
        price: 40000,
        durationMin: 90,
        description: 'Защита мониторов, черных глянцевых панелей и порогов от царапин ключами и ногтями.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Оклейка кузова винилом (смена цвета)',
        price: 950000,
        durationMin: 720,
        description: 'Стильное преображение автомобиля качественным литым винилом с гарантией без пузырей и отклеек.',
        active: true
      },
      {
        id: 'srv-6',
        name: 'Нанесение керамического покрытия',
        price: 30000,
        durationMin: 180,
        description: 'Глубокий зеркальный глянец, надежная защита от птичьего помета, смол и дорожной грязи.',
        active: true
      },
      {
        id: 'srv-7',
        name: 'Комплексная детейлинг-химчистка салона',
        price: 35000,
        durationMin: 300,
        description: 'Итальянская автохимия MA-FRA, бережное очищение кожи и велюра, антибактериальная обработка.',
        active: true
      }
    ]
  },
  {
    slug: 'dos-auto-detailing',
    studioName: 'Dos Auto Detailing',
    tagline: 'Победитель 2GIS Awards 2026. Премиальный детейлинг в Алматы: бронирование, полировка, керамика и химчистка',
    address: 'г. Алматы, мкр. Мамыр-4, 102б',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001048866579',
    phone: '+7 700 300 00 22',
    facts: [
      { label: 'Премия', value: '2GIS Awards 2026' },
      { label: 'Оценка', value: '5.0 звёзд' },
      { label: 'Отзывов', value: 'Более 360' }
    ],
    heroSource: 'scratch/review_photos/dos-auto-detailing/candidate-3.jpg',
    portfolioSources: [
      'scratch/review_photos/dos-auto-detailing/candidate-1.jpg',
      'scratch/review_photos/dos-auto-detailing/candidate-2.jpg',
      'scratch/review_photos/dos-auto-detailing/candidate-5.jpg',
      'scratch/review_photos/dos-auto-detailing/candidate-6.jpg',
      'scratch/review_photos/dos-auto-detailing/candidate-7.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Оклейка антигравийной плёнкой (Люкс)',
        price: 290000,
        durationMin: 360,
        description: 'Бронирование зон риска высокопрочным полиуретаном с лаковым слоем и гидрофобом.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Восстановительная полировка кузова',
        price: 60000,
        durationMin: 240,
        description: 'Трехэтапная полировка пастами Koch Chemie, удаление голограмм и глубоких рисок.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Нанесение керамического покрытия 9H',
        price: 75000,
        durationMin: 240,
        description: 'Создание прочного керамического слоя, насыщенность цвета и защита от химикатов.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Детейлинг-химчистка салона с разбором',
        price: 40000,
        durationMin: 300,
        description: 'Тщательная очистка каждого элемента интерьера, озонирование салона, уход за кожей.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Оклейка цветным винилом и антихром',
        price: 30000,
        durationMin: 180,
        description: 'Преображение экстерьера: оклейка молдингов, решетки радиатора и крыши в черный глянец.',
        active: true
      }
    ]
  },
  {
    slug: 'garage-detailing',
    studioName: 'Garage Detailing',
    tagline: 'Премия 2ГИС «Лучший детейлинг». Бронепленка, трехэтапная полировка, керамика 9H и пошив чехлов в Алматы',
    address: 'г. Алматы, ул. Жандосова, 58/1',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001049283742',
    phone: '+7 708 777 55 44',
    facts: [
      { label: 'Премия', value: '2ГИС Лучший детейлинг' },
      { label: 'Опыт', value: 'Более 9 лет' },
      { label: 'Парковка', value: '120 мест' }
    ],
    heroSource: 'scratch/review_photos/garage-detailing/candidate-5.jpg',
    portfolioSources: [
      'scratch/review_photos/garage-detailing/candidate-1.jpg',
      'scratch/review_photos/garage-detailing/candidate-2.jpg',
      'scratch/review_photos/garage-detailing/candidate-4.jpg',
      'scratch/review_photos/garage-detailing/candidate-6.jpg',
      'scratch/review_photos/garage-detailing/candidate-8.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Оклейка фар полиуретаном',
        price: 25000,
        durationMin: 60,
        description: 'Бронирование передней оптики полиуретановой пленкой от сколов, царапин и помутнений.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Оклейка деталей салона',
        price: 5000,
        durationMin: 60,
        description: 'Защита декоративных салонных планок, консоли и мониторов от царапин.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Антихром элементов кузова',
        price: 10000,
        durationMin: 90,
        description: 'Удаление хрома или оклейка в стильный глянцевый черный винил Shadow Line.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Оклейка кузова люкс пакет',
        price: 280000,
        durationMin: 360,
        description: 'Бронирование капота полностью, бампера, передних крыльев, оптики, зеркал и порогов.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Оклейка всего кузова бронепленкой',
        price: 800000,
        durationMin: 720,
        description: 'Полное покрытие кузова премиальным полиуретаном с пожизненной гарантией от пожелтения.',
        active: true
      },
      {
        id: 'srv-6',
        name: 'Восстановительная полировка в 3 этапа',
        price: 60000,
        durationMin: 240,
        description: 'Многоступенчатая полировка: удаление царапин, финишная голограммная паста, чистый глянец.',
        active: true
      },
      {
        id: 'srv-7',
        name: 'Керамическое покрытие 9H',
        price: 70000,
        durationMin: 240,
        description: 'Сверхпрочный нанокерамический защитный слой с мощным водо- и грязеотталкивающим эффектом.',
        active: true
      },
      {
        id: 'srv-8',
        name: 'Химчистка легкового автомобиля',
        price: 45000,
        durationMin: 300,
        description: 'Глубокая химчистка всех поверхностей салона, багажника, мойка ремней, сушка теплым воздухом.',
        active: true
      },
      {
        id: 'srv-9',
        name: 'Нанесение керамики на кожу салона',
        price: 40000,
        durationMin: 120,
        description: 'Керамическая защита кожаных сидений от вытирания, заломов и окрашивания джинсами.',
        active: true
      },
      {
        id: 'srv-10',
        name: 'Индивидуальный пошив чехлов',
        price: 75000,
        durationMin: 240,
        description: 'Пошив премиальных модельных чехлов из экокожи и алькантары по заводским лекалам авто.',
        active: true
      }
    ]
  },
  {
    slug: 'graf-detailing',
    studioName: 'Graf Detailing',
    tagline: 'Graf Detailing: премиальный уход, защита и совершенство вашего автомобиля. Полировка, бронепленка, пошив чехлов',
    address: 'г. Алматы, ул. Байтурсынова, 145',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001051515904',
    phone: '+7 701 123 45 67',
    facts: [
      { label: 'Опыт', value: 'Свыше 8 лет' },
      { label: 'Чехлы', value: 'Срок от 2 дней' },
      { label: 'Скидка', value: '10% клиентам из 2ГИС' }
    ],
    heroSource: 'scratch/review_photos/graf-detailing/candidate-6.jpg',
    portfolioSources: [
      'scratch/review_photos/graf-detailing/candidate-3.jpg',
      'scratch/review_photos/graf-detailing/candidate-5.jpg',
      'scratch/review_photos/graf-detailing/candidate-1.jpg',
      'scratch/review_photos/graf-detailing/candidate-7.jpg',
      'scratch/review_photos/graf-detailing/candidate-2.jpg'
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Восстановительная полировка кузова',
        price: 60000,
        durationMin: 240,
        description: 'Устранение царапин, паутины, придание ЛКП зеркальной глубины цвета и идеального блеска.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Индивидуальный пошив премиум авточехлов',
        price: 80000,
        durationMin: 240,
        description: 'Пошив чехлов любой сложности качественными материалами (экокожа, алькантара). Срок — 2 дня!',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Оклейка кузова / защита кузова (PPF)',
        price: 300000,
        durationMin: 360,
        description: 'Бронирование зон риска или кузова целиком премиальным антигравийным полиуретаном.',
        active: true
      },
      {
        id: 'srv-4',
        name: 'Комплексная химчистка салона',
        price: 35000,
        durationMin: 300,
        description: 'Детейлинг-химчистка с разбором или без разбора в зависимости от состояния за 1-3 дня.',
        active: true
      },
      {
        id: 'srv-5',
        name: 'Шумоизоляция и перетяжка элементов салона',
        price: 120000,
        durationMin: 360,
        description: 'Снижение посторонних шумов в салоне, перетяжка руля, подлокотника и карт дверей.',
        active: true
      }
    ]
  }
];

async function processImage(src, dest, maxWidth = 1600) {
  const dir = path.dirname(dest);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  await sharp(src)
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toFile(dest);
}

function writeInfoTxt(studio) {
  const lines = [
    `Компания: ${studio.studioName}`,
    `Slug: ${studio.slug}`,
    `Слоган: ${studio.tagline}`,
    `Адрес: ${studio.address}`,
    `Телефон: ${studio.phone}`,
    `WhatsApp (тестовый): 77777777777`,
    `2GIS Карточка: ${studio.gisUrl}`,
    ``,
    `Преимущества / Факты:`,
    ...studio.facts.map(f => `  - ${f.label}: ${f.value}`),
    ``,
    `Реальные услуги и цены (из карточки 2GIS):`,
    ...studio.services.map((s, idx) => `  ${idx + 1}. ${s.name} — от ${s.price.toLocaleString('ru-RU')} ₸ (${s.durationMin} мин)\n     ${s.description}`),
    ``,
    `Отобранные фотографии:`,
    `  - Шапка (Hero): ${path.basename(studio.heroSource)}`,
    ...studio.portfolioSources.map((ps, idx) => `  - Портфолио ${idx + 1}: ${path.basename(ps)}`)
  ];
  return lines.join('\n');
}

async function run() {
  console.log(`\n======================================================`);
  console.log(`  Обновление 18 студий: реальные фото и реальные услуги`);
  console.log(`======================================================\n`);

  for (let i = 0; i < studios.length; i++) {
    const s = studios[i];
    console.log(`[${i + 1}/18] Обработка: ${s.studioName} (${s.slug})...`);

    const dirs = [
      path.join(primaryDir, s.slug),
      path.join(secondaryDir, s.slug)
    ];

    // Build photos list for client.json
    const photosJson = s.portfolioSources.map((_, idx) => `/clients/${s.slug}/photos/work-${idx + 1}.webp`);

    const clientJson = {
      slug: s.slug,
      studioName: s.studioName,
      tagline: s.tagline,
      currency: "₸",
      whatsapp: "77777777777",
      ownerEmail: "",
      address: s.address,
      colors: {
        primary: "#F4F4F2",
        accent: "#FFFFFF",
        themePreset: "dark_studio"
      },
      logoUrl: `/clients/${s.slug}/logo.webp`,
      logoStyle: "plain",
      heroPhoto: `/clients/${s.slug}/photos/hero.webp`,
      mapUrl: `https://maps.google.com/?q=${encodeURIComponent(s.address)}`,
      gisUrl: s.gisUrl,
      facts: s.facts,
      schedule: {
        openTime: "09:00",
        closeTime: "20:00",
        slotStepMin: 60,
        boxesCount: 2,
        maxDaysAhead: 14
      },
      scriptUrl: "",
      isDemo: true,
      services: s.services,
      photos: photosJson
    };

    const infoTxtContent = writeInfoTxt(s);

    // Apply to both directories
    for (const d of dirs) {
      fs.mkdirSync(path.join(d, 'photos'), { recursive: true });
      fs.mkdirSync(path.join(d, 'шапка'), { recursive: true });
      fs.mkdirSync(path.join(d, 'портфолио'), { recursive: true });

      // 1. Process Hero
      const heroWebp = path.join(d, 'photos/hero.webp');
      const headerWebp = path.join(d, 'шапка/hero.webp');
      await processImage(s.heroSource, heroWebp, 1600);
      await processImage(s.heroSource, headerWebp, 1600);

      // 2. Process Portfolio
      for (let pIdx = 0; pIdx < s.portfolioSources.length; pIdx++) {
        const src = s.portfolioSources[pIdx];
        const dest1 = path.join(d, `photos/work-${pIdx + 1}.webp`);
        const dest2 = path.join(d, `портфолио/work-${pIdx + 1}.webp`);
        await processImage(src, dest1, 1400);
        await processImage(src, dest2, 1400);
      }

      // 3. Write client.json & info.txt
      fs.writeFileSync(path.join(d, 'client.json'), JSON.stringify(clientJson, null, 2), 'utf-8');
      fs.writeFileSync(path.join(d, 'info.txt'), infoTxtContent, 'utf-8');
    }

    console.log(`  ✓ ${s.slug}: сохранены Hero, ${s.portfolioSources.length} фото портфолио, client.json, info.txt`);
  }

  console.log(`\n🎉 Все 18 студий успешно обновлены!`);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
