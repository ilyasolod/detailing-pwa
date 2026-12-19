/**
 * ============================================================================
 * carClassifier — Локальный классификатор и словарь авторынка РК (Zero-DB)
 * ============================================================================
 * 120+ популярных марок и моделей авто в Казахстане (Алматы, Астана, регионы)
 * Поддерживает:
 *  - Латиницу и кириллицу
 *  - Сленговые названия (прадо, крузак, камри, лисян, зикр, гелик, кайен, туксон...)
 *  - Автокомплит и нечеткий поиск
 *  - Двухуровневую классификацию:
 *      1. Габарит кузова: sedan | compact_suv | large_suv | xxl_minivan
 *      2. Сегмент: standard | premium
 */

export type BodyClass = 'sedan' | 'compact_suv' | 'large_suv' | 'xxl_minivan'
export type SegmentClass = 'standard' | 'premium'

export interface BodyClassConfig {
  id: BodyClass
  title: string
  shortTitle: string
  subtext: string
  defaultMultiplier: number
}

export interface SegmentClassConfig {
  id: SegmentClass
  title: string
  shortTitle: string
  subtext: string
  defaultMultiplier: number
}

export const BODY_CLASSES: Record<BodyClass, BodyClassConfig> = {
  sedan: {
    id: 'sedan',
    title: 'Легковой',
    shortTitle: 'Легковой',
    subtext: 'Седан, купе, хэтчбек, лифтбек',
    defaultMultiplier: 1.0,
  },
  compact_suv: {
    id: 'compact_suv',
    title: 'Компакт-кроссовер',
    shortTitle: 'Кроссовер',
    subtext: 'Tucson, Sportage, RAV4, CS55',
    defaultMultiplier: 1.15,
  },
  large_suv: {
    id: 'large_suv',
    title: 'Большой SUV / Джип',
    shortTitle: 'Большой SUV',
    subtext: 'Prado, Li L9, Highlander, Tank',
    defaultMultiplier: 1.3,
  },
  xxl_minivan: {
    id: 'xxl_minivan',
    title: 'Гигант / Минивэн',
    shortTitle: 'Минивэн / XXL',
    subtext: 'Escalade, LC 300, Zeekr 009, V-Class',
    defaultMultiplier: 1.5,
  },
}

export const SEGMENT_CLASSES: Record<SegmentClass, SegmentClassConfig> = {
  standard: {
    id: 'standard',
    title: 'Стандарт / Бизнес',
    shortTitle: 'Стандарт',
    subtext: 'Базовый регламент ухода',
    defaultMultiplier: 1.0,
  },
  premium: {
    id: 'premium',
    title: 'Премиум / Люкс',
    shortTitle: 'Премиум',
    subtext: 'BMW, Mercedes, Porsche, Li Auto, Zeekr — повышенная сложность работ',
    defaultMultiplier: 1.2,
  },
}

export interface CarModelEntry {
  brand: string
  model: string
  fullName: string
  bodyClass: BodyClass
  segmentClass: SegmentClass
  aliases: string[]
}

export interface CarClassificationResult {
  matchedCar: CarModelEntry
  bodyClass: BodyClass
  segmentClass: SegmentClass
  bodyLabel: string
  segmentLabel: string
  summaryText: string
  multiplier: number
}

/**
 * База данных 120+ популярных моделей Казахстана
 */
export const CAR_DATABASE: CarModelEntry[] = [
  // =========================================================================
  // 1. ЛЕГКОВОЙ (sedan) + СТАНДАРТ (standard) [коэфф: 1.0 * 1.0 = 1.0]
  // =========================================================================
  {
    brand: 'Toyota',
    model: 'Camry',
    fullName: 'Toyota Camry',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['камри', 'камрюха', 'камри 70', 'камри 50', 'камри 55', 'camry 70', 'camry 50', 'toyota camry', 'тойота камри'],
  },
  {
    brand: 'Toyota',
    model: 'Corolla',
    fullName: 'Toyota Corolla',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['королла', 'корола', 'corolla', 'toyota corolla', 'тойота королла'],
  },
  {
    brand: 'Chevrolet',
    model: 'Cobalt',
    fullName: 'Chevrolet Cobalt',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['кобальт', 'коболт', 'cobalt', 'chevrolet cobalt', 'шевроле кобальт', 'шеви кобальт'],
  },
  {
    brand: 'Chevrolet',
    model: 'Onix',
    fullName: 'Chevrolet Onix',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['оникс', 'onix', 'chevrolet onix', 'шевроле оникс'],
  },
  {
    brand: 'Chevrolet',
    model: 'Monza',
    fullName: 'Chevrolet Monza',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['монза', 'монца', 'monza', 'chevrolet monza', 'шевроле монза'],
  },
  {
    brand: 'Hyundai',
    model: 'Elantra',
    fullName: 'Hyundai Elantra',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['элантра', 'елантра', 'elantra', 'hyundai elantra', 'хендай элантра', 'хундай элантра'],
  },
  {
    brand: 'Hyundai',
    model: 'Sonata',
    fullName: 'Hyundai Sonata',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['соната', 'саната', 'sonata', 'hyundai sonata', 'хендай соната'],
  },
  {
    brand: 'Hyundai',
    model: 'Accent',
    fullName: 'Hyundai Accent',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['акцент', 'accent', 'hyundai accent', 'хендай акцент', 'солярис', 'solaris'],
  },
  {
    brand: 'Kia',
    model: 'K5',
    fullName: 'Kia K5',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['к5', 'ка5', 'k5', 'kia k5', 'киа к5', 'optima', 'оптима'],
  },
  {
    brand: 'Kia',
    model: 'Cerato',
    fullName: 'Kia Cerato',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['церато', 'серато', 'cerato', 'forte', 'форте', 'kia cerato', 'киа церато'],
  },
  {
    brand: 'Kia',
    model: 'Rio',
    fullName: 'Kia Rio',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['рио', 'rio', 'kia rio', 'киа рио'],
  },
  {
    brand: 'Kia',
    model: 'Soluto',
    fullName: 'Kia Soluto',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['солюто', 'солуто', 'soluto', 'kia soluto', 'киа солюто'],
  },
  {
    brand: 'Skoda',
    model: 'Octavia',
    fullName: 'Skoda Octavia',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['октавия', 'octavia', 'skoda octavia', 'шкода октавия'],
  },
  {
    brand: 'Skoda',
    model: 'Superb',
    fullName: 'Skoda Superb',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['суперб', 'супер б', 'superb', 'skoda superb', 'шкода суперб'],
  },
  {
    brand: 'Skoda',
    model: 'Rapid',
    fullName: 'Skoda Rapid',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['рапид', 'rapid', 'skoda rapid', 'шкода рапид'],
  },
  {
    brand: 'Volkswagen',
    model: 'Polo',
    fullName: 'Volkswagen Polo',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['поло', 'polo', 'volkswagen polo', 'фольксваген поло', 'ваг поло'],
  },
  {
    brand: 'Volkswagen',
    model: 'Passat',
    fullName: 'Volkswagen Passat',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['пассат', 'passat', 'volkswagen passat', 'фольксваген пассат', 'passat cc'],
  },
  {
    brand: 'Volkswagen',
    model: 'Jetta',
    fullName: 'Volkswagen Jetta',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['джетта', 'jetta', 'volkswagen jetta', 'фольксваген джетта'],
  },
  {
    brand: 'JAC',
    model: 'J7',
    fullName: 'JAC J7',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['жак ж7', 'як ж7', 'jac j7', 'j7', 'джей 7'],
  },
  {
    brand: 'BYD',
    model: 'Chazor / Destroyer 05',
    fullName: 'BYD Chazor',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['чазор', 'chazor', 'byd chazor', 'destroyer 05', 'дестроер 05', 'бид чазор'],
  },
  {
    brand: 'BYD',
    model: 'Seal',
    fullName: 'BYD Seal',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['сил', 'seal', 'byd seal', 'бид сил'],
  },
  {
    brand: 'BYD',
    model: 'Han',
    fullName: 'BYD Han',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['хан', 'han', 'byd han', 'бид хан'],
  },
  {
    brand: 'Chery',
    model: 'Arrizo 8',
    fullName: 'Chery Arrizo 8',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['арризо 8', 'амизо 8', 'arrizo 8', 'arrizo', 'chery arrizo 8', 'чери арризо 8'],
  },
  {
    brand: 'Mazda',
    model: '6',
    fullName: 'Mazda 6',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['мазда 6', 'mazda 6', 'мазда6', 'mazda6'],
  },
  {
    brand: 'Mazda',
    model: '3',
    fullName: 'Mazda 3',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['мазда 3', 'mazda 3', 'мазда3', 'mazda3'],
  },
  {
    brand: 'Subaru',
    model: 'Legacy',
    fullName: 'Subaru Legacy',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['легаси', 'лечебник', 'legacy', 'subaru legacy', 'субару легаси'],
  },
  {
    brand: 'Lada',
    model: 'Vesta',
    fullName: 'Lada Vesta',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['веста', 'vesta', 'lada vesta', 'лада веста'],
  },
  {
    brand: 'Lada',
    model: 'Granta',
    fullName: 'Lada Granta',
    bodyClass: 'sedan',
    segmentClass: 'standard',
    aliases: ['гранта', 'granta', 'lada granta', 'лада гранта', 'ваз 2110', 'ваз 2114', 'приора', 'priora'],
  },

  // =========================================================================
  // 2. ЛЕГКОВОЙ (sedan) + ПРЕМИУМ (premium) [коэфф: 1.0 * 1.2 = 1.2]
  // =========================================================================
  {
    brand: 'BMW',
    model: '3 Series',
    fullName: 'BMW 3 Series (M3)',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['бмв 3', 'bmw 3', 'тройка бмв', 'f30', 'g20', 'e90', 'e46', 'm3', 'эмка', 'бмв м3'],
  },
  {
    brand: 'BMW',
    model: '5 Series',
    fullName: 'BMW 5 Series (M5)',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['бмв 5', 'bmw 5', 'пятерка бмв', 'f10', 'g30', 'g60', 'e60', 'e39', 'm5', 'бмв м5'],
  },
  {
    brand: 'BMW',
    model: '7 Series',
    fullName: 'BMW 7 Series',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['бмв 7', 'bmw 7', 'семерка бмв', 'g11', 'g12', 'g70', 'f01'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'C-Class',
    fullName: 'Mercedes-Benz C-Class',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['мерс ц', 'мерседес ц', 'мерседес с', 'c class', 'c-class', 'w205', 'w206', 'w204', 'c63', 'цешка'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'E-Class',
    fullName: 'Mercedes-Benz E-Class',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['мерс е', 'мерседес е', 'ешка', 'e class', 'e-class', 'w213', 'w212', 'w214', 'e63', 'е-класс'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'S-Class',
    fullName: 'Mercedes-Benz S-Class',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['мерс с', 'мерседес s', 'эска', 's class', 's-class', 'w222', 'w223', 'w221', 'maybach s', 'майбах'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'CLS / CLA',
    fullName: 'Mercedes-Benz CLS / CLA',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['мерседес cls', 'cls', 'цлс', 'cla', 'цла', 'мерседес cla'],
  },
  {
    brand: 'Audi',
    model: 'A4 / A5',
    fullName: 'Audi A4 / A5',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['ауди а4', 'ауди а5', 'audi a4', 'audi a5', 'a4', 'a5', 'rs4', 'rs5', 's4', 's5'],
  },
  {
    brand: 'Audi',
    model: 'A6 / A7 / A8',
    fullName: 'Audi A6 / A7 / A8',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['ауди а6', 'ауди а7', 'ауди а8', 'audi a6', 'audi a7', 'audi a8', 'a6', 'a7', 'a8', 'rs6', 'rs7', 's8'],
  },
  {
    brand: 'Lexus',
    model: 'ES / IS / GS / LS',
    fullName: 'Lexus ES / IS / GS',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['лексус ес', 'лексус ис', 'лексус гс', 'лексус лс', 'lexus es', 'lexus is', 'lexus gs', 'lexus ls', 'es250', 'es350', 'es300h'],
  },
  {
    brand: 'Porsche',
    model: 'Panamera',
    fullName: 'Porsche Panamera',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['панамера', 'panamera', 'порш панамера', 'porsche panamera'],
  },
  {
    brand: 'Porsche',
    model: 'Taycan',
    fullName: 'Porsche Taycan',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['тайкан', 'taycan', 'порш тайкан', 'porsche taycan'],
  },
  {
    brand: 'Porsche',
    model: '911',
    fullName: 'Porsche 911 (Carrera)',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['порш 911', 'porsche 911', '911', 'carrera', 'каррера', 'порше 911'],
  },
  {
    brand: 'Zeekr',
    model: '001',
    fullName: 'Zeekr 001',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['зикр', 'зеекр', 'зикер', 'zeekr', 'зикр 001', 'зикер 001', 'зеекр 001', 'zeekr 001', '001', 'зикр001'],
  },
  {
    brand: 'Zeekr',
    model: '007',
    fullName: 'Zeekr 007',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['зикр 007', 'зикер 007', 'зеекр 007', 'zeekr 007', '007'],
  },
  {
    brand: 'Genesis',
    model: 'G70 / G80 / G90',
    fullName: 'Genesis G70 / G80 / G90',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['генезис', 'genesis', 'g70', 'g80', 'g90', 'генезис г80', 'дженезис'],
  },
  {
    brand: 'Jaguar',
    model: 'XF / XJ',
    fullName: 'Jaguar XF / XJ',
    bodyClass: 'sedan',
    segmentClass: 'premium',
    aliases: ['ягуар хф', 'ягуар', 'jaguar xf', 'jaguar xj', 'xf', 'xj'],
  },

  // =========================================================================
  // 3. КОМПАКТ-КРОССОВЕР (compact_suv) + СТАНДАРТ (standard) [1.15 * 1.0 = 1.15]
  // =========================================================================
  {
    brand: 'Hyundai',
    model: 'Tucson',
    fullName: 'Hyundai Tucson',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['туксон', 'туссан', 'тушкан', 'tucson', 'hyundai tucson', 'хендай туксон', 'хундай туксон'],
  },
  {
    brand: 'Hyundai',
    model: 'Creta / Mufasa / Kona',
    fullName: 'Hyundai Creta / Mufasa',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['крета', 'creta', 'муфаса', 'mufasa', 'кона', 'kona', 'hyundai creta', 'хендай крета'],
  },
  {
    brand: 'Kia',
    model: 'Sportage',
    fullName: 'Kia Sportage',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['спортейдж', 'спортаж', 'спортедж', 'sportage', 'kia sportage', 'киа спортейдж'],
  },
  {
    brand: 'Kia',
    model: 'Seltos / Soul / Niro',
    fullName: 'Kia Seltos / Soul',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['селтос', 'seltos', 'соул', 'soul', 'ниро', 'niro', 'kia seltos', 'киа селтос'],
  },
  {
    brand: 'Toyota',
    model: 'RAV4',
    fullName: 'Toyota RAV4',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['рав4', 'рав 4', 'рафик', 'rav4', 'rav 4', 'toyota rav4', 'тойота рав4'],
  },
  {
    brand: 'Toyota',
    model: 'C-HR',
    fullName: 'Toyota C-HR',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['chr', 'c-hr', 'си хр', 'тойота chr', 'toyota chr'],
  },
  {
    brand: 'Changan',
    model: 'CS55 Plus / CS35',
    fullName: 'Changan CS55 Plus',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['чанган цс55', 'cs55', 'cs55 plus', 'цс55', 'changan cs55', 'cs35', 'cs35 plus', 'цс35', 'чанган'],
  },
  {
    brand: 'Changan',
    model: 'CS75 Plus / Uni-T / Uni-K',
    fullName: 'Changan Uni-K / Uni-T',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['юни к', 'юник', 'uni-k', 'uni k', 'юни т', 'uni-t', 'uni t', 'cs75', 'cs75 plus', 'цс75'],
  },
  {
    brand: 'Chery',
    model: 'Tiggo 4 / 7 Pro',
    fullName: 'Chery Tiggo 7 Pro',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['тигго 7', 'тиго 7', 'tiggo 7', 'tiggo 7 pro', 'тигго 4', 'tiggo 4', 'chery tiggo', 'чери тигго'],
  },
  {
    brand: 'Haval',
    model: 'Jolion / M6 / Dargo / F7',
    fullName: 'Haval Jolion / Dargo',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['джолион', 'jolion', 'хавал джолион', 'дарго', 'dargo', 'хавал дарго', 'f7', 'ф7', 'haval f7', 'm6', 'haval'],
  },
  {
    brand: 'Jetour',
    model: 'Dashing / X70 / X50',
    fullName: 'Jetour Dashing',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['дашинг', 'дэшинг', 'dashing', 'jetour dashing', 'джетур дашинг', 'джетур', 'x70', 'jetour x70', 'x50'],
  },
  {
    brand: 'JAC',
    model: 'JS4 / JS6 / S3',
    fullName: 'JAC JS6 / JS4',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['жак жс6', 'jac js6', 'js6', 'js4', 'jac js4', 's3'],
  },
  {
    brand: 'Geely',
    model: 'Coolray / Atlas',
    fullName: 'Geely Coolray / Atlas',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['кулрей', 'coolray', 'джили кулрей', 'атлас', 'atlas', 'geely coolray', 'geely atlas'],
  },
  {
    brand: 'Geely',
    model: 'Monjaro',
    fullName: 'Geely Monjaro',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['монджаро', 'манджаро', 'monjaro', 'geely monjaro', 'джили монджаро', 'монжаро'],
  },
  {
    brand: 'BYD',
    model: 'Song Plus / Yuan Up',
    fullName: 'BYD Song Plus',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['сонг плюс', 'song plus', 'byd song plus', 'бид сонг', 'юань ап', 'yuan up', 'sea lion 07'],
  },
  {
    brand: 'Subaru',
    model: 'Forester / XV',
    fullName: 'Subaru Forester',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['форестер', 'форик', 'forester', 'subaru forester', 'субару форестер', 'xv', 'crosstrek', 'кросстрек'],
  },
  {
    brand: 'Mitsubishi',
    model: 'Outlander / ASX',
    fullName: 'Mitsubishi Outlander',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['аутлендер', 'outlander', 'mitsubishi outlander', 'митсубиси аутлендер', 'asx'],
  },
  {
    brand: 'Nissan',
    model: 'Qashqai / X-Trail',
    fullName: 'Nissan X-Trail / Qashqai',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['кашкай', 'qashqai', 'х-трейл', 'xtrail', 'x-trail', 'икстрейл', 'nissan x-trail', 'ниссан хтрейл'],
  },
  {
    brand: 'Mazda',
    model: 'CX-5 / CX-30',
    fullName: 'Mazda CX-5',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['сх5', 'сх-5', 'cx5', 'cx-5', 'мазда сх5', 'mazda cx-5'],
  },
  {
    brand: 'Skoda',
    model: 'Kodiaq / Karoq',
    fullName: 'Skoda Kodiaq',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['кодиак', 'кодьяк', 'kodiaq', 'skoda kodiaq', 'шкода кодиак', 'карок', 'karoq'],
  },
  {
    brand: 'Volkswagen',
    model: 'Tiguan / Taos',
    fullName: 'Volkswagen Tiguan',
    bodyClass: 'compact_suv',
    segmentClass: 'standard',
    aliases: ['тигуан', 'tiguan', 'volkswagen tiguan', 'фольксваген тигуан', 'таос', 'taos'],
  },

  // =========================================================================
  // 4. КОМПАКТ-КРОССОВЕР (compact_suv) + ПРЕМИУМ (premium) [1.15 * 1.2 = 1.38]
  // =========================================================================
  {
    brand: 'Lexus',
    model: 'NX / UX',
    fullName: 'Lexus NX',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['лексус нх', 'lexus nx', 'nx', 'nx200', 'nx300', 'nx350', 'ux', 'lexus ux'],
  },
  {
    brand: 'BMW',
    model: 'X1 / X2 / X3 / X4',
    fullName: 'BMW X3 / X4',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['бмв х3', 'бмв х4', 'bmw x3', 'bmw x4', 'x3', 'x4', 'ix3', 'бмв х1', 'bmw x1', 'x1'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'GLC / GLA / GLB',
    fullName: 'Mercedes-Benz GLC',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['мерседес глц', 'mercedes glc', 'glc', 'глц', 'gla', 'glb', 'glc coupe', 'мерс глц'],
  },
  {
    brand: 'Audi',
    model: 'Q3 / Q5',
    fullName: 'Audi Q5 / Q3',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['ауди ку5', 'ауди ку3', 'audi q5', 'audi q3', 'q5', 'q3', 'sq5'],
  },
  {
    brand: 'Porsche',
    model: 'Macan',
    fullName: 'Porsche Macan',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['макан', 'macan', 'порш макан', 'porsche macan', 'порше макан'],
  },
  {
    brand: 'Volvo',
    model: 'XC40 / XC60',
    fullName: 'Volvo XC60 / XC40',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['вольво хс60', 'volvo xc60', 'xc60', 'xc40', 'вольво'],
  },
  {
    brand: 'Zeekr',
    model: 'X / 7X',
    fullName: 'Zeekr X / 7X',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['зикр х', 'зикр 7х', 'zeekr x', 'zeekr 7x', 'зеекр х', '7x'],
  },
  {
    brand: 'Range Rover',
    model: 'Evoque / Velar',
    fullName: 'Range Rover Velar / Evoque',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['эвок', 'evoque', 'велар', 'velar', 'рейндж ровер велар', 'range rover velar', 'рейндж ровер эвок'],
  },
  {
    brand: 'Jaguar',
    model: 'F-Pace / E-Pace',
    fullName: 'Jaguar F-Pace',
    bodyClass: 'compact_suv',
    segmentClass: 'premium',
    aliases: ['ягуар ф пейс', 'f-pace', 'f pace', 'jaguar f-pace', 'e-pace'],
  },

  // =========================================================================
  // 5. БОЛЬШОЙ SUV / ДЖИП (large_suv) + СТАНДАРТ (standard) [1.30 * 1.0 = 1.30]
  // =========================================================================
  {
    brand: 'Toyota',
    model: 'Land Cruiser Prado',
    fullName: 'Toyota Land Cruiser Prado',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['прадо', 'прадик', 'prado', 'prado 150', 'prado 250', 'prado 120', 'toyota prado', 'тойота прадо', 'ленд крузер прадо'],
  },
  {
    brand: 'Toyota',
    model: 'Highlander',
    fullName: 'Toyota Highlander',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['хайлендер', 'хайлэндер', 'highlander', 'toyota highlander', 'тойота хайлендер', 'горец'],
  },
  {
    brand: 'Toyota',
    model: 'Fortuner / 4Runner / Hilux',
    fullName: 'Toyota Fortuner / 4Runner',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['форчунер', 'фортунер', 'fortuner', 'фораннер', '4runner', 'хайлюкс', 'hilux', 'хайлакс'],
  },
  {
    brand: 'Mitsubishi',
    model: 'Pajero / Pajero Sport',
    fullName: 'Mitsubishi Pajero',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['паджеро', 'пажеро', 'pajero', 'pajero sport', 'mitsubishi pajero', 'митсубиси паджеро', 'l200', 'л200'],
  },
  {
    brand: 'Hyundai',
    model: 'Santa Fe',
    fullName: 'Hyundai Santa Fe',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['санта фе', 'сантафе', 'santa fe', 'hyundai santa fe', 'хендай санта фе'],
  },
  {
    brand: 'Hyundai',
    model: 'Palisade',
    fullName: 'Hyundai Palisade',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['палисад', 'палисейд', 'palisade', 'hyundai palisade', 'хендай палисад'],
  },
  {
    brand: 'Kia',
    model: 'Sorento',
    fullName: 'Kia Sorento',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['соренто', 'sorento', 'kia sorento', 'киа соренто'],
  },
  {
    brand: 'Kia',
    model: 'Mohave',
    fullName: 'Kia Mohave',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['мохав', 'mohave', 'kia mohave', 'киа мохав'],
  },
  {
    brand: 'Tank',
    model: '300',
    fullName: 'Tank 300',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['танк 300', 'tank 300', 'танк300', 'tank300', 'т300'],
  },
  {
    brand: 'Tank',
    model: '500',
    fullName: 'Tank 500',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['танк 500', 'tank 500', 'танк500', 'tank500', 'т500'],
  },
  {
    brand: 'Haval',
    model: 'H9 / H5',
    fullName: 'Haval H9 / H5',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['хавал н9', 'haval h9', 'h9', 'н9', 'haval h5', 'h5'],
  },
  {
    brand: 'Chery',
    model: 'Tiggo 8 Pro Max',
    fullName: 'Chery Tiggo 8 Pro Max',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['тигго 8', 'tiggo 8', 'tiggo 8 pro max', 'чери тигго 8', 'чери 8'],
  },
  {
    brand: 'Exeed',
    model: 'VX / TXL',
    fullName: 'Exeed VX / TXL',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['эксид вх', 'exeed vx', 'vx', 'вх', 'exeed txl', 'txl', 'эксид'],
  },
  {
    brand: 'GAC',
    model: 'GS8',
    fullName: 'GAC GS8',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['гак гс8', 'gac gs8', 'gs8', 'гс8', 'gac'],
  },
  {
    brand: 'Jetour',
    model: 'T2 / X90 Plus',
    fullName: 'Jetour T2',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['джетур т2', 'джетур t2', 'jetour t2', 'т2', 't2', 'x90', 'jetour x90'],
  },
  {
    brand: 'Volkswagen',
    model: 'Touareg / Teramont',
    fullName: 'Volkswagen Touareg',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['туарег', 'таурег', 'touareg', 'volkswagen touareg', 'фольксваген туарег', 'терамонт', 'teramont'],
  },
  {
    brand: 'Mazda',
    model: 'CX-9 / CX-90',
    fullName: 'Mazda CX-9 / CX-90',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['сх9', 'cx9', 'cx-9', 'cx90', 'cx-90', 'мазда сх9'],
  },
  {
    brand: 'Subaru',
    model: 'Ascent',
    fullName: 'Subaru Ascent',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['асцент', 'ascent', 'субару асцент', 'subaru ascent'],
  },
  {
    brand: 'Nissan',
    model: 'Pathfinder / Murano',
    fullName: 'Nissan Pathfinder / Murano',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['пасфайндер', 'патфайндер', 'pathfinder', 'мурано', 'murano', 'nissan pathfinder'],
  },
  {
    brand: 'Lada',
    model: 'Niva (Legend / Travel)',
    fullName: 'Lada Niva',
    bodyClass: 'large_suv',
    segmentClass: 'standard',
    aliases: ['нива', 'niva', 'нива тревел', 'нива легенд', 'лада нива', 'шеви нива'],
  },

  // =========================================================================
  // 6. БОЛЬШОЙ SUV / ДЖИП (large_suv) + ПРЕМИУМ (premium) [1.30 * 1.2 = 1.56]
  // =========================================================================
  {
    brand: 'Li Auto',
    model: 'L9',
    fullName: 'Li Auto L9',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['лисян л9', 'лисян', 'ли9', 'ли 9', 'l9', 'li l9', 'li auto l9', 'lixiang l9', 'ли авто'],
  },
  {
    brand: 'Li Auto',
    model: 'L7 / L8 / L6',
    fullName: 'Li Auto L7 / L8',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['лисян л7', 'ли7', 'l7', 'li l7', 'лисян л8', 'ли8', 'l8', 'li l8', 'l6', 'li l6', 'лисян л6'],
  },
  {
    brand: 'ROX',
    model: '01',
    fullName: 'ROX 01',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['рокс 01', 'rox 01', 'rox', 'рокс'],
  },
  {
    brand: 'Lexus',
    model: 'RX',
    fullName: 'Lexus RX',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['лексус рх', 'lexus rx', 'rx350', 'rx300', 'rx450h', 'rx500h', 'рх350'],
  },
  {
    brand: 'Lexus',
    model: 'GX',
    fullName: 'Lexus GX',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['лексус гх', 'лексус джи икс', 'lexus gx', 'gx460', 'gx470', 'gx550', 'гх460'],
  },
  {
    brand: 'BMW',
    model: 'X5',
    fullName: 'BMW X5 (X5M)',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['бмв х5', 'х5', 'икс 5', 'bmw x5', 'x5', 'x5m', 'f15', 'g05', 'e70', 'e53', 'бмв x5'],
  },
  {
    brand: 'BMW',
    model: 'X6',
    fullName: 'BMW X6 (X6M)',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['бмв х6', 'х6', 'икс 6', 'bmw x6', 'x6', 'x6m', 'f16', 'g06', 'e71'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'GLE',
    fullName: 'Mercedes-Benz GLE',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['гле', 'gle', 'мерседес гле', 'mercedes gle', 'gle coupe', 'гле купе', 'ml', 'мерседес мл'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'G-Class (Гелендваген)',
    fullName: 'Mercedes-Benz G-Class (Гелик)',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['гелик', 'гелендваген', 'гелентваген', 'g-class', 'g class', 'g63', 'g500', 'w463', 'мерседес гелик', 'gelandewagen'],
  },
  {
    brand: 'Porsche',
    model: 'Cayenne',
    fullName: 'Porsche Cayenne',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['кайен', 'каен', 'порш кайен', 'cayenne', 'porsche cayenne', 'порше кайен', 'кайен купе'],
  },
  {
    brand: 'Audi',
    model: 'Q7 / Q8',
    fullName: 'Audi Q7 / Q8',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['ауди ку7', 'ауди ку8', 'audi q7', 'audi q8', 'q7', 'q8', 'sq7', 'sq8', 'rsq8'],
  },
  {
    brand: 'Volvo',
    model: 'XC90',
    fullName: 'Volvo XC90',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['вольво хс90', 'volvo xc90', 'xc90', 'хс90'],
  },
  {
    brand: 'Land Rover',
    model: 'Defender / Discovery',
    fullName: 'Land Rover Defender',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['дефендер', 'defender', 'дискавери', 'discovery', 'ленд ровер дефендер', 'land rover defender'],
  },
  {
    brand: 'Range Rover',
    model: 'Sport',
    fullName: 'Range Rover Sport',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['рейндж ровер спорт', 'рр спорт', 'range rover sport', 'rr sport'],
  },
  {
    brand: 'Genesis',
    model: 'GV80 / GV70',
    fullName: 'Genesis GV80',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['генезис гв80', 'genesis gv80', 'gv80', 'гв80', 'gv70'],
  },
  {
    brand: 'Tank',
    model: '700',
    fullName: 'Tank 700',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['танк 700', 'tank 700', 'танк700', 'tank700', 'т700'],
  },
  {
    brand: 'Infiniti',
    model: 'QX60 / QX70 (FX)',
    fullName: 'Infiniti QX60 / FX35',
    bodyClass: 'large_suv',
    segmentClass: 'premium',
    aliases: ['инфинити', 'инфинити фх', 'qx60', 'qx70', 'fx35', 'fx37', 'fx50', 'infiniti fx'],
  },

  // =========================================================================
  // 7. ГИГАНТ / МИНИВЭН (xxl_minivan) + СТАНДАРТ (standard) [1.50 * 1.0 = 1.50]
  // =========================================================================
  {
    brand: 'Kia',
    model: 'Carnival',
    fullName: 'Kia Carnival',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['карнивал', 'карнивал', 'carnival', 'kia carnival', 'киа карнивал', 'sedona', 'седона'],
  },
  {
    brand: 'Hyundai',
    model: 'Staria / Starex',
    fullName: 'Hyundai Staria / Starex',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['стария', 'старекс', 'staria', 'starex', 'hyundai staria', 'хендай стария', 'н1', 'h1'],
  },
  {
    brand: 'Toyota',
    model: 'Alphard / Vellfire',
    fullName: 'Toyota Alphard',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['альфард', 'алфард', 'alphard', 'vellfire', 'веллфайр', 'toyota alphard', 'тойота альфард'],
  },
  {
    brand: 'Toyota',
    model: 'Sienna / Hiace',
    fullName: 'Toyota Sienna / Hiace',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['сиенна', 'сиена', 'sienna', 'хайэйс', 'хайас', 'hiace', 'toyota sienna'],
  },
  {
    brand: 'Chevrolet',
    model: 'Tahoe / Suburban / Traverse',
    fullName: 'Chevrolet Tahoe',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['тахо', 'тахое', 'tahoe', 'субурбан', 'suburban', 'траверс', 'traverse', 'chevrolet tahoe', 'шевроле тахо'],
  },
  {
    brand: 'Nissan',
    model: 'Patrol / Armada',
    fullName: 'Nissan Patrol',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['патрол', 'патруль', 'patrol', 'армада', 'armada', 'nissan patrol', 'ниссан патрол', 'y62'],
  },
  {
    brand: 'Ford',
    model: 'Explorer / Expedition',
    fullName: 'Ford Explorer / Expedition',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['эксплорер', 'эксплорер', 'explorer', 'экспедишн', 'expedition', 'ford explorer', 'форд эксплорер'],
  },
  {
    brand: 'RAM',
    model: '1500 / TRX',
    fullName: 'RAM 1500 / TRX',
    bodyClass: 'xxl_minivan',
    segmentClass: 'standard',
    aliases: ['рам 1500', 'додж рам', 'ram 1500', 'trx', 'трэкс', 'dodge ram'],
  },

  // =========================================================================
  // 8. ГИГАНТ / МИНИВЭН (xxl_minivan) + ПРЕМИУМ (premium) [1.50 * 1.2 = 1.80]
  // =========================================================================
  {
    brand: 'Cadillac',
    model: 'Escalade',
    fullName: 'Cadillac Escalade',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['эскалейд', 'эскалэйд', 'escalade', 'cadillac escalade', 'кадиллак эскалейд', 'кадиллак'],
  },
  {
    brand: 'Toyota',
    model: 'Land Cruiser 300 / 200',
    fullName: 'Toyota Land Cruiser 300 (Крузак)',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['крузак', 'крузер', 'лк300', 'лк200', 'lc300', 'lc 300', 'lc200', 'lc 200', 'land cruiser 300', 'land cruiser 200', 'крузак 300', 'крузак 200', 'тойота 300', 'тойота 200'],
  },
  {
    brand: 'Lexus',
    model: 'LX (570 / 600)',
    fullName: 'Lexus LX 570 / 600',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['лексус лх', 'лексус лх570', 'лексус 570', 'лексус 600', 'lx570', 'lx600', 'lx 570', 'lx 600', 'lexus lx', 'lexus lx570', 'лх570', 'лх600'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'GLS (Maybach GLS)',
    fullName: 'Mercedes-Benz GLS / Maybach',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['глс', 'gls', 'мерседес глс', 'mercedes gls', 'maybach gls', 'майбах глс', 'gls 600', 'gls 450', 'x167'],
  },
  {
    brand: 'Mercedes-Benz',
    model: 'V-Class / Vito',
    fullName: 'Mercedes-Benz V-Class',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['в класс', 'v class', 'v-class', 'w447', 'вито', 'vito', 'мерседес v-class', 'мерседес вито'],
  },
  {
    brand: 'BMW',
    model: 'X7 / XM',
    fullName: 'BMW X7 / XM',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['бмв х7', 'х7', 'икс 7', 'bmw x7', 'x7', 'g07', 'хм', 'xm', 'bmw xm'],
  },
  {
    brand: 'Zeekr',
    model: '009',
    fullName: 'Zeekr 009',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['зикр 009', 'зикер 009', 'зеекр 009', 'zeekr 009', '009'],
  },
  {
    brand: 'Voyah',
    model: 'Dream',
    fullName: 'Voyah Dream',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['воя дрим', 'войя', 'voyah dream', 'voyah', 'дрим'],
  },
  {
    brand: 'Range Rover',
    model: 'Vogue / Autobiography',
    fullName: 'Range Rover (Vogue / L405 / L460)',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['рейндж ровер', 'вог', 'vogue', 'автобиография', 'autobiography', 'range rover vogue', 'большой рейндж', 'l405', 'l460'],
  },
  {
    brand: 'Infiniti',
    model: 'QX80',
    fullName: 'Infiniti QX80',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['ку икс 80', 'куикс 80', 'qx80', 'qx 80', 'infiniti qx80', 'инфинити 80'],
  },
  {
    brand: 'Lincoln',
    model: 'Navigator',
    fullName: 'Lincoln Navigator',
    bodyClass: 'xxl_minivan',
    segmentClass: 'premium',
    aliases: ['навигатор', 'navigator', 'линкольн навигатор', 'lincoln navigator'],
  },
]

/**
 * Очистка и нормализация строки для поиска
 */
function normalizeQuery(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Определение класса и сегмента авто по текстовому запросу
 */
export function classifyCar(query: string): CarClassificationResult | null {
  if (!query || query.trim().length < 2) return null
  const cleanQ = normalizeQuery(query)
  if (!cleanQ) return null

  // 1. Точное совпадение с псевдонимом или полным именем
  for (const car of CAR_DATABASE) {
    if (normalizeQuery(car.fullName) === cleanQ) {
      return buildResult(car)
    }
    for (const alias of car.aliases) {
      if (normalizeQuery(alias) === cleanQ) {
        return buildResult(car)
      }
    }
  }

  // 2. Поиск по вхождению слов (например: "тойота камри 70" содержит "камри")
  // Сортируем псевдонимы по убыванию длины, чтобы более специфичные ("land cruiser 300")
  // побеждали более общие ("land cruiser" или "300")
  let bestMatch: CarModelEntry | null = null
  let maxAliasLen = 0

  for (const car of CAR_DATABASE) {
    for (const alias of car.aliases) {
      const cleanAlias = normalizeQuery(alias)
      if (cleanAlias.length >= 2) {
        // Проверяем вхождение как целое слово или подстроку
        const regex = new RegExp(`(^|\\s)${cleanAlias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`, 'i')
        if (regex.test(cleanQ) || cleanQ.includes(cleanAlias)) {
          if (cleanAlias.length > maxAliasLen) {
            maxAliasLen = cleanAlias.length
            bestMatch = car
          }
        }
      }
    }
  }

  if (bestMatch) {
    return buildResult(bestMatch)
  }

  return null
}

function buildResult(car: CarModelEntry): CarClassificationResult {
  const bodyCfg = BODY_CLASSES[car.bodyClass]
  const segmentCfg = SEGMENT_CLASSES[car.segmentClass]
  const multiplier = Number((bodyCfg.defaultMultiplier * segmentCfg.defaultMultiplier).toFixed(2))

  return {
    matchedCar: car,
    bodyClass: car.bodyClass,
    segmentClass: car.segmentClass,
    bodyLabel: bodyCfg.title,
    segmentLabel: segmentCfg.shortTitle,
    summaryText: `${bodyCfg.title} • ${segmentCfg.shortTitle}`,
    multiplier,
  }
}

/**
 * Быстрый автокомплит / поиск для выпадающих подсказок на форме (от 2 символов)
 */
export function searchCarModels(query: string, limit = 6): CarModelEntry[] {
  if (!query || query.trim().length < 2) return []
  const cleanQ = normalizeQuery(query)
  if (!cleanQ) return []

  const results: CarModelEntry[] = []
  const seen = new Set<string>()

  for (const car of CAR_DATABASE) {
    if (seen.has(car.fullName)) continue

    const cleanFullName = normalizeQuery(car.fullName)
    const cleanBrand = normalizeQuery(car.brand)
    const cleanModel = normalizeQuery(car.model)

    let isMatch = false
    if (cleanFullName.includes(cleanQ) || cleanBrand.includes(cleanQ) || cleanModel.includes(cleanQ)) {
      isMatch = true
    } else {
      for (const alias of car.aliases) {
        if (normalizeQuery(alias).includes(cleanQ)) {
          isMatch = true
          break
        }
      }
    }

    if (isMatch) {
      results.push(car)
      seen.add(car.fullName)
      if (results.length >= limit) break
    }
  }

  return results
}
