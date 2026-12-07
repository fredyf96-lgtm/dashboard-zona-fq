export const STORAGE_KEY_PREFIX = 'zona_fq_q_ppto_v4';

export const MONTHS_CATALOG = [
  { num: 1, name: 'Enero', short: 'Ene' },
  { num: 2, name: 'Febrero', short: 'Feb' },
  { num: 3, name: 'Marzo', short: 'Mar' },
  { num: 4, name: 'Abril', short: 'Abr' },
  { num: 5, name: 'Mayo', short: 'May' },
  { num: 6, name: 'Junio', short: 'Jun' },
  { num: 7, name: 'Julio', short: 'Jul' },
  { num: 8, name: 'Agosto', short: 'Ago' },
  { num: 9, name: 'Septiembre', short: 'Sep' },
  { num: 10, name: 'Octubre', short: 'Oct' },
  { num: 11, name: 'Noviembre', short: 'Nov' },
  { num: 12, name: 'Diciembre', short: 'Dic' },
];

export const CANAL_LABELS = {
  ALL: 'Todos (FQ + Q)',
  FQ: 'FQ · Franquicia Quest',
  Q: 'Q · Quest',
};

export const STORES_CATALOG = [
  { id: 'FQ043', canal: 'FQ', name: 'FQ043', phone: '' },
  { id: 'FQ044', canal: 'FQ', name: 'FQ044', phone: '' },
  { id: 'FQ045', canal: 'FQ', name: 'FQ045', phone: '' },
  { id: 'FQ046', canal: 'FQ', name: 'FQ046', phone: '' },
  { id: 'FQ047', canal: 'FQ', name: 'FQ047', phone: '' },
  { id: 'FQ048', canal: 'FQ', name: 'FQ048', phone: '' },
  { id: 'FQ049', canal: 'FQ', name: 'FQ049', phone: '' },
  { id: 'FQ050', canal: 'FQ', name: 'FQ050', phone: '' },
  { id: 'FQ051', canal: 'FQ', name: 'FQ051', phone: '' },
  { id: 'FQ100', canal: 'FQ', name: 'FQ100', phone: '' },
  { id: 'Q001', canal: 'Q', name: 'Q155', phone: '' },
  { id: 'Q002', canal: 'Q', name: 'Q129', phone: '' },
];

const DEFAULT_STORE_NAMES = Object.fromEntries(
  STORES_CATALOG.map((s) => [s.id, s.name])
);

const DEFAULT_STORE_CANALS = Object.fromEntries(
  STORES_CATALOG.map((s) => [s.id, s.canal])
);

const DEFAULT_STORE_PHONES = Object.fromEntries(
  STORES_CATALOG.map((s) => [s.id, s.phone || ''])
);

export const INITIAL_CONFIG = {
  year: 2026,
  monthNum: 12,
  zoneCode: 'ZONA FQ + Q',
  zoneName: 'Zona Comercial FQ + Q',
  channel: 'Franquicias & Tiendas Propias',
  leader: 'Fabian Florez',
  managerName: 'Clara',
  managerPhone: '',
  targetConversion: 20.0,
  targetAPF: 2.0,
  targetPPF: 200000,
  holidays: [8, 25],
  storesList: STORES_CATALOG.map((s) => ({ ...s })),
  storeNames: DEFAULT_STORE_NAMES,
  storeCanals: DEFAULT_STORE_CANALS,
  storePhones: DEFAULT_STORE_PHONES,
};

export function getEffectiveStores(config) {
  if (Array.isArray(config?.storesList) && config.storesList.length > 0) {
    return config.storesList.map((st) => {
      const id = String(st.id || '').trim();
      const canal =
        config.storeCanals?.[id] ||
        st.canal ||
        (id.toUpperCase().startsWith('FQ') ? 'FQ' : 'Q');
      const name = config.storeNames?.[id] || st.name || id;
      const phone = String(config.storePhones?.[id] ?? st.phone ?? '').trim();
      return { id, canal, name, phone };
    });
  }

  const seen = new Set();
  const result = [];

  STORES_CATALOG.forEach((st) => {
    seen.add(st.id);
    result.push({
      id: st.id,
      canal: config?.storeCanals?.[st.id] || st.canal,
      name: config?.storeNames?.[st.id] || st.name,
      phone: String(config?.storePhones?.[st.id] ?? st.phone ?? '').trim(),
    });
  });

  if (config?.storeNames && typeof config.storeNames === 'object') {
    Object.entries(config.storeNames).forEach(([id, name]) => {
      if (!seen.has(id) && id.trim()) {
        seen.add(id);
        result.push({
          id,
          canal:
            config?.storeCanals?.[id] ||
            (id.toUpperCase().startsWith('FQ') ? 'FQ' : 'Q'),
          name: name || id,
          phone: String(config?.storePhones?.[id] || '').trim(),
        });
      }
    });
  }

  return result;
}

export function normalizeWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && digits.startsWith('3')) {
    return `57${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('57')) {
    return digits;
  }
  return digits;
}

export function buildWhatsAppUrl(rawPhone, messageText) {
  const normalized = normalizeWhatsAppPhone(rawPhone);
  const encoded = encodeURIComponent(messageText || '');
  if (normalized) {
    return `https://api.whatsapp.com/send?phone=${normalized}&text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

export function getDaysInMonth(year, monthNum) {
  const y = Number(year) || 2026;
  const m = Number(monthNum) || 12;
  return new Date(y, m, 0).getDate();
}

export function getPeriodKey(year, monthNum) {
  const y = Number(year) || 2026;
  const m = String(Number(monthNum) || 12).padStart(2, '0');
  return `${y}_${m}`;
}

export function getMonthLabel(monthNum) {
  const found = MONTHS_CATALOG.find((m) => m.num === Number(monthNum));
  return found ? found.name : 'Diciembre';
}

export function getMonthShortLabel(monthNum) {
  const found = MONTHS_CATALOG.find((m) => m.num === Number(monthNum));
  return found ? found.short : 'Dic';
}

export function getDefaultStoreDailyPpto(storeId, daysCount = 30) {
  const seed = String(storeId || 'Q001')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const baseWeekday = 3200000 + (seed % 7) * 280000;

  return Array.from({ length: daysCount }, (_, idx) => {
    const day = idx + 1;
    const mod = day % 7;
    const mult = mod === 6 ? 1.38 : mod === 0 ? 1.22 : 1.0;
    return Math.round((baseWeekday * mult) / 10000) * 10000;
  });
}

// ============================================================================
// FESTIVOS OFICIALES DE COLOMBIA (LEY 51 DE 1983 EMILIANI + LEY 2578 DE 2026)
// ============================================================================

function getEasterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDaysToDate(dateObj, days) {
  return new Date(
    dateObj.getFullYear(),
    dateObj.getMonth(),
    dateObj.getDate() + days
  );
}

function moveToNextMonday(dateObj) {
  const dow = dateObj.getDay(); // 0=Dom, 1=Lun ... 6=Sáb
  if (dow === 1) return dateObj;
  const diff = dow === 0 ? 1 : 8 - dow;
  return addDaysToDate(dateObj, diff);
}

const COLOMBIA_HOLIDAYS_CACHE = {};

export function getColombiaHolidaysForYear(year) {
  const y = Number(year) || 2026;
  if (COLOMBIA_HOLIDAYS_CACHE[y]) return COLOMBIA_HOLIDAYS_CACHE[y];

  const easter = getEasterSunday(y);
  const list = [
    { date: new Date(y, 0, 1), name: 'Año Nuevo' },
    { date: moveToNextMonday(new Date(y, 0, 6)), name: 'Reyes Magos' },
    { date: moveToNextMonday(new Date(y, 2, 19)), name: 'Día de San José' },
    { date: addDaysToDate(easter, -3), name: 'Jueves Santo' },
    { date: addDaysToDate(easter, -2), name: 'Viernes Santo' },
    { date: new Date(y, 4, 1), name: 'Día del Trabajo' },
    {
      date: moveToNextMonday(addDaysToDate(easter, 39)),
      name: 'Ascensión del Señor',
    },
    {
      date: moveToNextMonday(addDaysToDate(easter, 60)),
      name: 'Corpus Christi',
    },
    {
      date: moveToNextMonday(addDaysToDate(easter, 68)),
      name: 'Sagrado Corazón',
    },
    {
      date: moveToNextMonday(new Date(y, 5, 29)),
      name: 'San Pedro y San Pablo',
    },
    { date: new Date(y, 6, 20), name: 'Día de la Independencia' },
    { date: new Date(y, 7, 7), name: 'Batalla de Boyacá' },
    {
      date: moveToNextMonday(new Date(y, 7, 15)),
      name: 'Asunción de la Virgen',
    },
    { date: moveToNextMonday(new Date(y, 9, 12)), name: 'Día de la Raza' },
    { date: moveToNextMonday(new Date(y, 10, 1)), name: 'Todos los Santos' },
    {
      date: moveToNextMonday(new Date(y, 10, 11)),
      name: 'Independencia de Cartagena',
    },
    { date: new Date(y, 11, 8), name: 'Inmaculada Concepción' },
    { date: new Date(y, 11, 25), name: 'Navidad' },
  ];

  // Ley 2578 de 2026: Día Nacional de Nuestra Señora del Rosario de Chiquinquirá (9 de julio, Ley Emiliani)
  if (y >= 2026) {
    list.push({
      date: moveToNextMonday(new Date(y, 6, 9)),
      name: 'Virgen de Chiquinquirá',
    });
  }

  const byMonth = {};
  list.forEach(({ date, name }) => {
    if (date.getFullYear() !== y) return;
    const mNum = date.getMonth() + 1;
    const dNum = date.getDate();
    if (!byMonth[mNum]) byMonth[mNum] = {};
    byMonth[mNum][dNum] = byMonth[mNum][dNum]
      ? `${byMonth[mNum][dNum]} / ${name}`
      : name;
  });

  COLOMBIA_HOLIDAYS_CACHE[y] = byMonth;
  return byMonth;
}

export function getColombiaHolidaysForMonth(year, monthNum) {
  const y = Number(year) || 2026;
  const m = Number(monthNum) || 12;
  const yearMap = getColombiaHolidaysForYear(y);
  return yearMap[m] || {};
}

export function getColombiaHolidayDays(year, monthNum) {
  return Object.keys(getColombiaHolidaysForMonth(year, monthNum))
    .map(Number)
    .sort((a, b) => a - b);
}

export function getWeekDefinitions(year = 2026, monthNum) {
  if (monthNum === undefined && Number(year) <= 31) {
    const daysCount = Number(year) || 30;
    const defs = [
      { week: 1, start: 1, end: Math.min(7, daysCount) },
      { week: 2, start: 8, end: Math.min(14, daysCount) },
      { week: 3, start: 15, end: Math.min(21, daysCount) },
      { week: 4, start: 22, end: Math.min(28, daysCount) },
    ];
    if (daysCount > 28) defs.push({ week: 5, start: 29, end: daysCount });
    return defs.map((w) => ({
      ...w,
      label: `Sem ${w.week} (${w.start}-${w.end})`,
    }));
  }

  const y = Number(year) || 2026;
  const m = Number(monthNum) || 12;
  const daysCount = getDaysInMonth(y, m);
  const defs = [];
  let start = 1;
  let weekNum = 1;

  for (let d = 1; d <= daysCount; d++) {
    const dow = new Date(y, m - 1, d).getDay(); // 0 = Domingo
    if (dow === 0 || d === daysCount) {
      defs.push({
        week: weekNum,
        start,
        end: d,
        label: `Sem ${weekNum} (${start}-${d})`,
      });
      weekNum++;
      start = d + 1;
    }
  }

  return defs;
}

export const EVENT_ORDER = [
  'Día Regular',
  'Fin de Semana',
  'Festivo',
  'Quincena',
  'Black Friday / Promo',
  'Cierre de Mes',
];

export const BASE_NON_ACTIVATION_EVENTS = [
  'Día Regular',
  'Fin de Semana',
  'Festivo',
  'Sin Activación',
];

export function isActivationEvent(eventName) {
  const clean = String(eventName || '').trim().toLowerCase();
  if (!clean) return false;
  return !BASE_NON_ACTIVATION_EVENTS.some(
    (base) => base.toLowerCase() === clean
  );
}

export function matchesEventFilter(dayMeta, activationFilter = 'ALL') {
  if (!activationFilter || activationFilter === 'ALL') return true;
  if (activationFilter === 'WITH_ACT') return Boolean(dayMeta?.hasActivation);
  if (activationFilter === 'WITHOUT_ACT') return !dayMeta?.hasActivation;
  if (activationFilter.startsWith('EVENT:')) {
    const target = activationFilter.slice(6).trim().toLowerCase();
    return String(dayMeta?.event || '').trim().toLowerCase() === target;
  }
  return true;
}

const DAY_NAMES_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAY_FULL_NAMES_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export const DAY_TYPE_SORT_ORDER = [
  'Lunes',
  'Lunes festivo',
  'Martes',
  'Martes festivo',
  'Miércoles',
  'Miércoles festivo',
  'Jueves',
  'Jueves festivo',
  'Viernes',
  'Viernes festivo',
  'Sábado',
  'Sábado festivo',
  'Domingo',
  'Domingo festivo',
];

export function getDayMetadata(day, year, monthNum, _holidaysIgnored = [], eventsMap = {}) {
  const y = Number(year) || 2026;
  const m = Number(monthNum) || 12;
  const dateObj = new Date(y, m - 1, day);
  const dow = dateObj.getDay();
  const dayName = DAY_NAMES_ES[dow];
  const dayFullName = DAY_FULL_NAMES_ES[dow];

  // Usa siempre los festivos oficiales de Colombia para el año y mes activos
  const monthHolidaysMap = getColombiaHolidaysForMonth(y, m);
  const holidayName = monthHolidaysMap[day] || '';
  const isHoliday = Boolean(holidayName);

  const dayType = isHoliday ? `${dayFullName} festivo` : dayFullName;

  const weekDefs = getWeekDefinitions(y, m);
  const matchedWeek = weekDefs.find((w) => day >= w.start && day <= w.end);
  const week = matchedWeek ? matchedWeek.week : 1;
  const quincena = day <= 15 ? 1 : 2;

  const daysInM = getDaysInMonth(y, m);
  let defaultEvent = 'Día Regular';
  const manualRaw = eventsMap?.[day] ?? eventsMap?.[String(day)];

  if (manualRaw !== undefined && String(manualRaw).trim() !== '') {
    defaultEvent = String(manualRaw).trim();
  } else if (day >= daysInM - 1) {
    defaultEvent = 'Cierre de Mes';
  } else if (day === 14 || day === 15 || day === 29 || day === 30) {
    defaultEvent = 'Quincena';
  } else if (isHoliday) {
    defaultEvent = 'Festivo';
  } else if (dow === 0 || dow === 6) {
    defaultEvent = 'Fin de Semana';
  }

  const dd = String(day).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const monthShort = getMonthShortLabel(m);
  const hasActivation = isActivationEvent(defaultEvent);

  return {
    day,
    dateStr: `${dd}/${mm}/${y}`,
    shortLabel: `${dd} ${monthShort} (${dayName})`,
    dayName,
    dayFullName,
    dayType,
    isHoliday,
    holidayName,
    week,
    quincena,
    event: defaultEvent,
    hasActivation,
  };
}

export function getMonthUniqueEvents(year, monthNum, holidays = [], eventsMap = {}) {
  const daysCount = getDaysInMonth(year, monthNum);
  const activationsSet = new Set();
  const baseSet = new Set();

  for (let d = 1; d <= daysCount; d++) {
    const meta = getDayMetadata(d, year, monthNum, holidays, eventsMap);
    if (meta.hasActivation) {
      activationsSet.add(meta.event);
    } else {
      baseSet.add(meta.event);
    }
  }

  return {
    activations: Array.from(activationsSet),
    baseEvents: Array.from(baseSet),
  };
}

export function createEmptyStoreRecords(
  year = 2026,
  monthNum = 12,
  storesList = STORES_CATALOG
) {
  const daysCount = getDaysInMonth(year, monthNum);
  const stores = {};
  (storesList || STORES_CATALOG).forEach((st) => {
    const defaultPptos = getDefaultStoreDailyPpto(st.id, daysCount);
    stores[st.id] = Array.from({ length: daysCount }, (_, idx) => ({
      day: idx + 1,
      operated: true,
      ppto: defaultPptos[idx] || 0,
      sales: 0,
      units: 0,
      tickets: 0,
      traffic: 0,
      salesLY: 0,
      unitsLY: 0,
      ticketsLY: 0,
      trafficLY: 0,
    }));
  });
  return { stores };
}

export function normalizeStoreRecords(
  rawRecords,
  year = 2026,
  monthNum = 12,
  storesList = STORES_CATALOG
) {
  const daysCount = getDaysInMonth(year, monthNum);
  const base = createEmptyStoreRecords(year, monthNum, storesList);
  const rawStores = rawRecords?.stores || {};

  const allStoreIds = new Set([
    ...(storesList || STORES_CATALOG).map((s) => s.id),
    ...Object.keys(rawStores),
  ]);

  allStoreIds.forEach((storeId) => {
    const incomingArr = Array.isArray(rawStores[storeId])
      ? rawStores[storeId]
      : [];
    const fallbackArr =
      base.stores[storeId] ||
      createEmptyStoreRecords(year, monthNum, [{ id: storeId }]).stores[storeId];

    base.stores[storeId] = Array.from({ length: daysCount }, (_, idx) => {
      const inc = incomingArr[idx] || {};
      const fb = fallbackArr[idx] || { day: idx + 1, operated: true, ppto: 0 };
      return {
        day: idx + 1,
        operated: inc.operated !== undefined ? Boolean(inc.operated) : true,
        ppto: Number(inc.ppto ?? fb.ppto) || 0,
        sales: Number(inc.sales) || 0,
        units: Number(inc.units) || 0,
        tickets: Number(inc.tickets) || 0,
        traffic: Number(inc.traffic) || 0,
        salesLY: Number(inc.salesLY) || 0,
        unitsLY: Number(inc.unitsLY) || 0,
        ticketsLY: Number(inc.ticketsLY) || 0,
        trafficLY: Number(inc.trafficLY) || 0,
      };
    });
  });

  return base;
}

// ============================================================================
// PARSEO INTELIGENTE DE NÚMEROS Y EMPAREJAMIENTO DE TIENDAS DESDE EXCEL
// ============================================================================

function normalizeTextKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractCanonicalStoreCode(str) {
  const m = String(str || '').match(/^\s*(FQ|Q)\s*0*(\d+)/i);
  if (!m) return null;
  return `${m[1].toUpperCase()}${parseInt(m[2], 10)}`;
}

function buildStoreMatcher(storesCatalog, storeNames) {
  const exactMap = new Map();
  const codeMap = new Map();
  const entries = [];

  (storesCatalog || []).forEach((st) => {
    const customName = String(storeNames?.[st.id] || st.name || '').trim();
    const idNorm = normalizeTextKey(st.id);
    const nameNorm = normalizeTextKey(customName);

    if (idNorm) exactMap.set(idNorm, st.id);
    if (nameNorm) exactMap.set(nameNorm, st.id);

    const codeFromName = extractCanonicalStoreCode(customName);
    const codeFromId = extractCanonicalStoreCode(st.id);

    if (codeFromName) codeMap.set(codeFromName, st.id);
    if (codeFromId && !codeMap.has(codeFromId)) codeMap.set(codeFromId, st.id);

    entries.push({ id: st.id, idNorm, nameNorm });
  });

  return function matchStore(rawLabel) {
    const norm = normalizeTextKey(rawLabel);
    if (!norm) return null;
    if (/^(total|subtotal|agrupar por)\b/i.test(norm)) return null;

    if (exactMap.has(norm)) return exactMap.get(norm);

    const code = extractCanonicalStoreCode(rawLabel);
    if (code && codeMap.has(code)) return codeMap.get(code);

    const partial = entries.find(
      (e) =>
        (e.nameNorm.length >= 4 &&
          (norm.includes(e.nameNorm) || e.nameNorm.includes(norm))) ||
        (e.idNorm.length >= 3 && norm.startsWith(e.idNorm))
    );
    return partial ? partial.id : null;
  };
}

function parseExcelNumericCell(rawCell) {
  if (rawCell === null || rawCell === undefined) return 0;
  let str = String(rawCell).trim();
  if (!str || str === '-' || str === 'N/A') return 0;
  str = str.replace(/[$%\s]/g, '');

  const hasDot = str.includes('.');
  const hasComma = str.includes(',');

  if (hasDot && hasComma) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = str.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = str.replace(/\./g, '');
    }
  } else if (hasComma) {
    const parts = str.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = str.replace(/,/g, '');
    } else {
      str = str.replace(',', '.');
    }
  }

  const num = Number(str);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

export function parseBulkMatrixFromExcel(
  rawText,
  storesCatalog,
  storeNames,
  daysCount
) {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) {
    return {
      ok: false,
      error: 'Pega una tabla copiada desde Excel para continuar.',
    };
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const delimiter = lines[0].includes('\t')
    ? '\t'
    : lines[0].includes(';')
    ? ';'
    : ',';

  const matrix = lines.map((line) => line.split(delimiter).map((c) => c.trim()));
  const matchStore = buildStoreMatcher(storesCatalog, storeNames);

  const updatesByStore = {};
  const matchedStoresSet = new Set();
  let totalAmount = 0;

  matrix.forEach((row) => {
    if (row.length < 2) return;
    let storeId = matchStore(row[0]);
    let startCol = 1;

    if (storeId) {
      const col1Clean = String(row[1] || '').replace(/[$. ,-]/g, '');
      if (row.length > daysCount + 1 && col1Clean && !/^\d+$/.test(col1Clean)) {
        startCol = 2;
      }
    } else if (row[1]) {
      storeId = matchStore(row[1]);
      startCol = 2;
    }

    if (!storeId) return;

    matchedStoresSet.add(storeId);
    if (!updatesByStore[storeId]) updatesByStore[storeId] = {};

    for (let d = 1; d <= daysCount; d++) {
      const cellIdx = startCol + (d - 1);
      if (cellIdx < row.length) {
        const val = parseExcelNumericCell(row[cellIdx]);
        updatesByStore[storeId][d] = val;
        totalAmount += val;
      }
    }
  });

  if (matchedStoresSet.size === 0) {
    return {
      ok: false,
      error:
        'No se reconoció ningún código o nombre de tienda en las filas pegadas. Verifica que la primera columna tenga el código (ej. FQ043, FQ100, Q155) o el nombre configurado.',
    };
  }

  return {
    ok: true,
    matchedStores: Array.from(matchedStoresSet),
    updatesByStore,
    totalAmount,
  };
}

// ============================================================================
// PARSEADOR DE INFORME DE VENTAS DIARIO (FORMATO EXCEL 2026 - 24 COLUMNAS)
// ============================================================================

export function parseDailySalesReportFromExcel(
  rawText,
  storesCatalog,
  storeNames
) {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) {
    return {
      ok: false,
      error:
        'Abre tu archivo "Informe de ventas diario.xlsx", selecciona la tabla (Ctrl + A), cópiala (Ctrl + C) y pégala aquí.',
    };
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return { ok: false, error: 'No se encontraron filas válidas.' };
  }

  const delimiter = lines[0].includes('\t')
    ? '\t'
    : lines[0].includes(';')
    ? ';'
    : ',';

  const matrix = lines.map((line) =>
    line.split(delimiter).map((c) => c.replace(/^"|"$/g, '').trim())
  );

  const firstRowNorm = matrix[0].map((c) => normalizeTextKey(c));
  const hasHeader = firstRowNorm.some(
    (c) =>
      c.includes('agrupar por') ||
      c.includes('venta (ano actual)') ||
      c.includes('unidades ano actual') ||
      c.includes('facturas (ano actual)')
  );

  let colMap = {
    store: 0,
    ppto: 1,
    sales: 2,
    salesLY: 8,
    units: 16,
    unitsLY: 19,
    tickets: 21,
    ticketsLY: 22,
  };

  if (hasHeader) {
    const findCol = (predicate, fallback) => {
      const idx = firstRowNorm.findIndex(predicate);
      return idx >= 0 ? idx : fallback;
    };

    colMap = {
      store: findCol((h) => h.includes('agrupar') || h.includes('tienda'), 0),
      ppto: findCol((h) => h.startsWith('ppto (ano actual)') || h === 'ppto', 1),
      sales: findCol(
        (h) =>
          h === 'venta (ano actual)' ||
          (h.startsWith('venta') && h.includes('actual') && !h.includes('%')),
        2
      ),
      salesLY: findCol(
        (h) =>
          h === 'venta (ano anterior)' ||
          (h.includes('venta') && h.includes('anterior') && !h.includes('%')),
        8
      ),
      units: findCol(
        (h) =>
          h === 'unidades ano actual' ||
          (h.includes('unidades') &&
            h.includes('actual') &&
            !h.includes('ppto') &&
            !h.includes('cump') &&
            !h.includes('deuda') &&
            !h.includes('%')),
        16
      ),
      unitsLY: findCol(
        (h) =>
          h.includes('cantidad inventario (ano anterior)') ||
          (h.includes('unidades') && h.includes('anterior') && !h.includes('%')),
        19
      ),
      tickets: findCol(
        (h) =>
          h === 'facturas (ano actual)' ||
          (h.includes('facturas') && h.includes('actual') && !h.includes('%')),
        21
      ),
      ticketsLY: findCol(
        (h) =>
          h === 'facturas (ano anterior)' ||
          (h.includes('facturas') && h.includes('anterior') && !h.includes('%')),
        22
      ),
    };
  }

  const matchStore = buildStoreMatcher(storesCatalog, storeNames);
  const startRow = hasHeader ? 1 : 0;

  const matchedRows = [];
  const unmatchedLabels = [];
  const updatesByStore = {};

  for (let r = startRow; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.length < 3) continue;

    const rawStoreLabel = String(row[colMap.store] || '').trim();
    const labelNorm = normalizeTextKey(rawStoreLabel);
    if (!labelNorm || /^total\b|^subtotal\b/.test(labelNorm)) continue;

    const storeId = matchStore(rawStoreLabel);
    if (!storeId) {
      unmatchedLabels.push(rawStoreLabel);
      continue;
    }

    const getVal = (colIdx) =>
      colIdx >= 0 && colIdx < row.length ? parseExcelNumericCell(row[colIdx]) : 0;

    const parsedEntry = {
      storeId,
      storeName: storeNames?.[storeId] || rawStoreLabel,
      rawStoreLabel,
      ppto: getVal(colMap.ppto),
      sales: getVal(colMap.sales),
      units: getVal(colMap.units),
      tickets: getVal(colMap.tickets),
      salesLY: getVal(colMap.salesLY),
      unitsLY: getVal(colMap.unitsLY),
      ticketsLY: getVal(colMap.ticketsLY),
    };

    updatesByStore[storeId] = parsedEntry;
    matchedRows.push(parsedEntry);
  }

  if (matchedRows.length === 0) {
    return {
      ok: false,
      error:
        'No se pudo emparejar ninguna tienda del informe con tu catálogo de Parámetros. Verifica que los códigos de tienda (ej. FQ93, FQ043, Q129, Q155) estén creados en Parámetros.',
      unmatchedLabels,
    };
  }

  const totals = matchedRows.reduce(
    (acc, item) => ({
      ppto: acc.ppto + item.ppto,
      sales: acc.sales + item.sales,
      units: acc.units + item.units,
      tickets: acc.tickets + item.tickets,
      salesLY: acc.salesLY + item.salesLY,
      unitsLY: acc.unitsLY + item.unitsLY,
      ticketsLY: acc.ticketsLY + item.ticketsLY,
    }),
    { ppto: 0, sales: 0, units: 0, tickets: 0, salesLY: 0, unitsLY: 0, ticketsLY: 0 }
  );

  return {
    ok: true,
    matchedRows,
    matchedStores: matchedRows.map((r) => r.storeId),
    unmatchedLabels,
    updatesByStore,
    totals,
  };
}

// ============================================================================
// FORMATEADORES NUMÉRICOS Y MONETARIOS
// ============================================================================

export function fmtCOP(val) {
  const n = Math.round(Number(val) || 0);
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(n).toLocaleString('es-CO')}`;
}

export function fmtCOPDecimals(val) {
  const n = Number(val) || 0;
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(n).toLocaleString('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function fmtMillions(val, decimals = 1, showPlus = false) {
  const m = (Number(val) || 0) / 1_000_000;
  const sign = m < -0.0001 ? '-' : showPlus && m > 0.0001 ? '+' : '';
  return `${sign}$${Math.abs(m).toFixed(decimals)}M`;
}

export function fmtThousandsK(val) {
  const k = Math.round((Number(val) || 0) / 1000);
  return `$${k.toLocaleString('es-CO')}k`;
}

export function fmtPct(val, decimals = 1, showPlus = false) {
  const n = Number(val) || 0;
  const sign = n < -0.0001 ? '-' : showPlus && n > 0.0001 ? '+' : '';
  return `${sign}${Math.abs(n).toFixed(decimals)}%`;
}

export function fmtDec(val, decimals = 2) {
  return (Number(val) || 0).toFixed(decimals);
}

export function fmtInt(val, compact = false) {
  const n = Math.round(Number(val) || 0);
  if (compact && Math.abs(n) >= 10000) {
    return `${(n / 1000).toFixed(1)}k`;
  }
  return n.toLocaleString('es-CO');
}
