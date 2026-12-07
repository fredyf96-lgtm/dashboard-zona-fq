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
  monthNum: 11,
  zoneCode: 'ZONA FQ + Q',
  zoneName: 'Zona Comercial FQ + Q',
  channel: 'Franquicias & Tiendas Propias',
  leader: 'Fabian Florez',
  managerName: 'Clara',
  managerPhone: '',
  targetConversion: 20.0,
  targetAPF: 2.0,
  targetPPF: 200000,
  holidays: [2, 16],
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

// Normaliza números de Colombia para enlaces oficiales wa.me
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
  const m = Number(monthNum) || 11;
  return new Date(y, m, 0).getDate();
}

export function getPeriodKey(year, monthNum) {
  const y = Number(year) || 2026;
  const m = String(Number(monthNum) || 11).padStart(2, '0');
  return `${y}_${m}`;
}

export function getMonthLabel(monthNum) {
  const found = MONTHS_CATALOG.find((m) => m.num === Number(monthNum));
  return found ? found.name : 'Noviembre';
}

export function getMonthShortLabel(monthNum) {
  const found = MONTHS_CATALOG.find((m) => m.num === Number(monthNum));
  return found ? found.short : 'Nov';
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

export function getWeekDefinitions(daysCount = 30) {
  const defs = [
    { week: 1, start: 1, end: Math.min(7, daysCount) },
    { week: 2, start: 8, end: Math.min(14, daysCount) },
    { week: 3, start: 15, end: Math.min(21, daysCount) },
    { week: 4, start: 22, end: Math.min(28, daysCount) },
  ];
  if (daysCount > 28) {
    defs.push({ week: 5, start: 29, end: daysCount });
  }
  return defs.map((w) => ({
    ...w,
    label: `Sem ${w.week} (${w.start}-${w.end})`,
  }));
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

export function getDayMetadata(day, year, monthNum, holidays = [], eventsMap = {}) {
  const y = Number(year) || 2026;
  const m = Number(monthNum) || 11;
  const dateObj = new Date(y, m - 1, day);
  const dow = dateObj.getDay();
  const dayName = DAY_NAMES_ES[dow];
  const isHoliday = Array.isArray(holidays) && holidays.includes(day);

  let dayType = 'Entre semana';
  if (isHoliday) dayType = 'Festivo';
  else if (dow === 6) dayType = 'Sábado';
  else if (dow === 0) dayType = 'Domingo';

  const week = Math.min(5, Math.ceil(day / 7));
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
    dayType,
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
  monthNum = 11,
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
  monthNum = 11,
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

  const lookupMap = new Map();
  storesCatalog.forEach((st) => {
    lookupMap.set(st.id.toLowerCase(), st.id);
    const customName = (storeNames?.[st.id] || st.name || '')
      .trim()
      .toLowerCase();
    if (customName) lookupMap.set(customName, st.id);
  });

  const updatesByStore = {};
  const matchedStoresSet = new Set();
  let totalAmount = 0;

  matrix.forEach((row) => {
    if (row.length < 2) return;
    let storeId = null;
    let startCol = 1;

    const c0 = row[0].toLowerCase();
    const c1 = (row[1] || '').toLowerCase();

    if (lookupMap.has(c0)) {
      storeId = lookupMap.get(c0);
      startCol =
        row.length > daysCount + 1 &&
        !Number.isFinite(Number(row[1].replace(/[$. ,]/g, '')))
          ? 2
          : 1;
    } else if (lookupMap.has(c1)) {
      storeId = lookupMap.get(c1);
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
        'No se reconoció ningún código o nombre de tienda en las filas pegadas. Verifica que la primera columna tenga el código (ej. FQ043, FQ100, Q001) o el nombre configurado.',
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
