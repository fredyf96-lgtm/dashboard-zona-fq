export const STORAGE_KEY_PREFIX = 'zona_fq_q_ppto_v4';

export const MONTHS_CATALOG = [
  { num: 1, name: 'ENERO', short: 'Ene' },
  { num: 2, name: 'FEBRERO', short: 'Feb' },
  { num: 3, name: 'MARZO', short: 'Mar' },
  { num: 4, name: 'ABRIL', short: 'Abr' },
  { num: 5, name: 'MAYO', short: 'May' },
  { num: 6, name: 'JUNIO', short: 'Jun' },
  { num: 7, name: 'JULIO', short: 'Jul' },
  { num: 8, name: 'AGOSTO', short: 'Ago' },
  { num: 9, name: 'SEPTIEMBRE', short: 'Sep' },
  { num: 10, name: 'OCTUBRE', short: 'Oct' },
  { num: 11, name: 'NOVIEMBRE', short: 'Nov' },
  { num: 12, name: 'DICIEMBRE', short: 'Dic' },
];

export const CANAL_LABELS = {
  ALL: 'Todos (FQ + Q)',
  FQ: 'FQ · Franquicia Quest',
  Q: 'Q · Quest',
};

export const STORES_CATALOG = [
  // FQ · Franquicia Quest
  { id: 'FQ043', canal: 'FQ', name: 'FQ043 · Plaza Central' },
  { id: 'FQ048', canal: 'FQ', name: 'FQ048 · Gran Estación' },
  { id: 'FQ052', canal: 'FQ', name: 'FQ052 · Titán Plaza' },
  { id: 'FQ059', canal: 'FQ', name: 'FQ059 · Centro Mayor' },
  { id: 'FQ064', canal: 'FQ', name: 'FQ064 · Portal 80' },
  { id: 'FQ071', canal: 'FQ', name: 'FQ071 · Multiplaza' },
  { id: 'FQ078', canal: 'FQ', name: 'FQ078 · Hayuelos' },
  { id: 'FQ085', canal: 'FQ', name: 'FQ085 · Parque Colina' },
  { id: 'FQ092', canal: 'FQ', name: 'FQ092 · Unicentro' },
  { id: 'FQ100', canal: 'FQ', name: 'FQ100 · Fontanar' },
  // Q · Quest
  { id: 'Q001', canal: 'Q', name: 'Q001 · Quest Andino' },
  { id: 'Q002', canal: 'Q', name: 'Q002 · Quest Santafé' },
  { id: 'Q003', canal: 'Q', name: 'Q003 · Quest Salitre Plaza' },
  { id: 'Q004', canal: 'Q', name: 'Q004 · Quest Parque Colina' },
  { id: 'Q005', canal: 'Q', name: 'Q005 · Quest Mayorca' },
  { id: 'Q006', canal: 'Q', name: 'Q006 · Quest Chipichape' },
];

const BASE_WEIGHTS = [
  1.18, 1.12, 0.78, 0.80, 0.84, 0.92, 1.24, 1.15,
  0.80, 0.82, 0.86, 0.95, 1.18, 1.32, 1.26, 1.14,
  0.82, 0.84, 0.88, 0.96, 1.25, 1.16, 0.85, 0.88,
  0.94, 1.10, 1.55, 1.48, 1.35, 1.05, 1.12,
];

const STORE_BASE_DAILY = {
  FQ043: 3450000,
  FQ048: 3820000,
  FQ052: 4100000,
  FQ059: 3950000,
  FQ064: 3180000,
  FQ071: 3640000,
  FQ078: 3290000,
  FQ085: 4250000,
  FQ092: 4400000,
  FQ100: 3520000,
  Q001: 4600000,
  Q002: 4350000,
  Q003: 3780000,
  Q004: 4150000,
  Q005: 3920000,
  Q006: 3680000,
};

export function getDaysInMonth(year, monthNum) {
  return new Date(Number(year) || 2026, Number(monthNum) || 11, 0).getDate();
}

export function getPeriodKey(year, monthNum) {
  return `${year}_${String(monthNum).padStart(2, '0')}`;
}

export function getMonthLabel(monthNum) {
  return MONTHS_CATALOG.find((m) => m.num === Number(monthNum))?.name || 'MES';
}

export function getMonthShortLabel(monthNum) {
  return MONTHS_CATALOG.find((m) => m.num === Number(monthNum))?.short || 'Mes';
}

export function getDefaultStoreDailyPpto(storeId, daysCount = 30) {
  const base = STORE_BASE_DAILY[storeId] || 3500000;
  return Array.from({ length: daysCount }, (_, idx) => {
    const w = BASE_WEIGHTS[idx % BASE_WEIGHTS.length] || 1.0;
    return Math.round((base * w) / 1000) * 1000;
  });
}

export const INITIAL_CONFIG = {
  zoneCode: 'ZONA-FQ-Q',
  zoneName: 'ZONA FQ (FRANQUICIA QUEST) & Q (QUEST)',
  channel: 'Retail · FQ & Q',
  leader: 'Fredy Florez',
  monthNum: 11,
  year: 2026,
  holidays: [2, 16],
  targetConversion: 20.0,
  targetAPF: 2.0,
  targetPPF: 200000,
  storeNames: Object.fromEntries(STORES_CATALOG.map((s) => [s.id, s.name])),
  storeCanals: Object.fromEntries(STORES_CATALOG.map((s) => [s.id, s.canal])),
};

export function getWeekDefinitions(daysCount = 30) {
  const weeks = [
    { week: 'S1', label: 'Sem 1 (1-7)' },
    { week: 'S2', label: 'Sem 2 (8-14)' },
    { week: 'S3', label: 'Sem 3 (15-21)' },
    { week: 'S4', label: 'Sem 4 (22-28)' },
  ];
  if (daysCount > 28) {
    weeks.push({ week: 'S5', label: `Sem 5 (29-${daysCount})` });
  }
  return weeks;
}

export const EVENT_ORDER = [
  'Día Regular',
  'Puente Festivo',
  'Quincena',
  'Pre-Black Friday',
  'Black Friday / Cyber',
  'Temporada / Navidad',
];

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function getDayMetadata(
  day,
  year = 2026,
  monthNum = 11,
  holidays = [],
  eventsMap = {}
) {
  const dateObj = new Date(Number(year), Number(monthNum) - 1, day);
  const dow = dateObj.getDay();
  const dd = String(day).padStart(2, '0');
  const mm = String(monthNum).padStart(2, '0');
  const dayName = DAY_NAMES[dow];
  const isHoliday = Array.isArray(holidays) && holidays.includes(day);

  let dayType = 'Entre semana';
  if (isHoliday) dayType = 'Festivo';
  else if (dow === 6) dayType = 'Sábado';
  else if (dow === 0) dayType = 'Domingo';

  let week = 'S1';
  if (day >= 8 && day <= 14) week = 'S2';
  else if (day >= 15 && day <= 21) week = 'S3';
  else if (day >= 22 && day <= 28) week = 'S4';
  else if (day >= 29) week = 'S5';

  const quincena = day <= 15 ? 1 : 2;

  let defaultEvent = 'Día Regular';
  if (isHoliday) defaultEvent = 'Puente Festivo';
  else if (day === 15 || day === 30 || day === 31) defaultEvent = 'Quincena';
  else if (monthNum === 11 && [25, 26].includes(day)) defaultEvent = 'Pre-Black Friday';
  else if (monthNum === 11 && [27, 28, 29].includes(day)) defaultEvent = 'Black Friday / Cyber';
  else if (monthNum === 12 && day >= 16 && day <= 24) defaultEvent = 'Temporada / Navidad';

  return {
    day,
    dateStr: `${dd}/${mm}/${year}`,
    shortLabel: `${dd} ${dayName}`,
    dayName,
    week,
    quincena,
    isHoliday,
    dayType,
    event: eventsMap?.[day] || defaultEvent,
  };
}

export function createEmptyStoreRecords(year = 2026, monthNum = 11) {
  const daysCount = getDaysInMonth(year, monthNum);
  const stores = {};

  STORES_CATALOG.forEach((st) => {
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

export function normalizeStoreRecords(rawRecords, year = 2026, monthNum = 11) {
  const daysCount = getDaysInMonth(year, monthNum);
  const base = createEmptyStoreRecords(year, monthNum);
  if (!rawRecords?.stores) return base;

  STORES_CATALOG.forEach((st) => {
    const incoming = rawRecords.stores[st.id];
    if (Array.isArray(incoming)) {
      base.stores[st.id] = Array.from({ length: daysCount }, (_, idx) => {
        const src = incoming[idx] || {};
        const fallbackRow = base.stores[st.id][idx];
        return {
          day: idx + 1,
          operated: src.operated !== undefined ? Boolean(src.operated) : true,
          ppto: src.ppto !== undefined ? Number(src.ppto) || 0 : fallbackRow.ppto,
          sales: Number(src.sales) || 0,
          units: Number(src.units) || 0,
          tickets: Number(src.tickets) || 0,
          traffic: Number(src.traffic) || 0,
          salesLY: Number(src.salesLY) || 0,
          unitsLY: Number(src.unitsLY) || 0,
          ticketsLY: Number(src.ticketsLY) || 0,
          trafficLY: Number(src.trafficLY) || 0,
        };
      });
    }
  });

  return base;
}

// ============================================================================
// PARSEADOR DE CARGUE MASIVO DESDE EXCEL (PPTO Y AÑO PASADO POR TIENDA)
// ============================================================================

export function parseColombianNumber(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const cleaned = String(raw || '')
    .replace(/\$/g, '')
    .replace(/\s+/g, '')
    .replace(/[^\d.,-]/g, '');

  if (!cleaned) return 0;

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');

  let normalized = cleaned;
  if (hasDot && hasComma) {
    if (cleaned.lastIndexOf('.') < cleaned.lastIndexOf(',')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      normalized = cleaned.replace(/\./g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      normalized = cleaned.replace(/,/g, '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

function matchStoreFromToken(token, storesCatalog, storeNamesMap = {}) {
  const norm = String(token || '')
    .trim()
    .toLowerCase();
  if (!norm) return null;

  // 1. Coincidencia exacta por ID (ej: FQ043, Q001)
  const exactId = storesCatalog.find((s) => s.id.toLowerCase() === norm);
  if (exactId) return exactId.id;

  // 2. El texto contiene el ID de la tienda (ej: "FQ043 · Plaza Central" o "FQ043 Plaza")
  const containsId = storesCatalog.find((s) => norm.includes(s.id.toLowerCase()));
  if (containsId) return containsId.id;

  // 3. Coincidencia parcial por nombre configurado
  const byName = storesCatalog.find((s) => {
    const fullName = (storeNamesMap[s.id] || s.name).toLowerCase();
    const cleanName = fullName.replace(/^[a-z0-9]+\s*[·-]?\s*/i, '').trim();
    return (
      fullName === norm ||
      (cleanName.length >= 4 && (norm.includes(cleanName) || cleanName.includes(norm)))
    );
  });

  return byName ? byName.id : null;
}

export function parseBulkMatrixFromExcel(
  rawText,
  storesCatalog,
  storeNamesMap,
  daysCount
) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      ok: false,
      error: 'Pega primero las celdas copiadas desde Excel.',
      updatesByStore: {},
      matchedStores: [],
      totalAmount: 0,
    };
  }

  const sep = lines[0].includes('\t')
    ? '\t'
    : lines[0].includes(';')
    ? ';'
    : ',';

  const matrix = lines.map((line) => line.split(sep).map((cell) => cell.trim()));

  // Detectar si las tiendas vienen en las COLUMNAS (encabezado fila 0) o en las FILAS (columna 0)
  const headerMatches = matrix[0]
    .map((cell, colIdx) => ({
      colIdx,
      storeId: matchStoreFromToken(cell, storesCatalog, storeNamesMap),
    }))
    .filter((x) => x.storeId !== null);

  const updatesByStore = {};

  if (headerMatches.length >= 2) {
    // Orientación: Filas = Días (1..N), Columnas = Tiendas
    headerMatches.forEach(({ storeId }) => {
      updatesByStore[storeId] = {};
    });

    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r];
      const firstCellNum = parseInt(row[0].replace(/[^\d]/g, ''), 10);
      const dayNum =
        firstCellNum >= 1 && firstCellNum <= daysCount ? firstCellNum : r;
      if (dayNum < 1 || dayNum > daysCount) continue;

      headerMatches.forEach(({ colIdx, storeId }) => {
        if (colIdx < row.length) {
          updatesByStore[storeId][dayNum] = parseColombianNumber(row[colIdx]);
        }
      });
    }
  } else {
    // Orientación: Filas = Tiendas, Columnas = Días (1..N)
    let fallbackStoreIdx = 0;

    for (let r = 0; r < matrix.length; r++) {
      const row = matrix[r];
      if (row.length === 0) continue;

      const matchedId = matchStoreFromToken(row[0], storesCatalog, storeNamesMap);

      // Saltar fila de encabezado tipo "Tienda | 1 | 2 | 3..."
      if (!matchedId && r === 0) {
        const secondCell = row[1] || '';
        const isHeaderRow =
          /tienda|pdv|almacen|punto|dia|fecha/i.test(row[0]) ||
          secondCell === '1' ||
          /01\//i.test(secondCell);
        if (isHeaderRow) continue;
      }

      let targetStoreId = matchedId;
      let startCol = 1;

      if (!targetStoreId) {
        // Si pegaron solo los números sin columna de nombres, asignar en orden del catálogo
        if (fallbackStoreIdx < storesCatalog.length) {
          targetStoreId = storesCatalog[fallbackStoreIdx].id;
          startCol = 0;
          fallbackStoreIdx++;
        } else {
          continue;
        }
      }

      if (!updatesByStore[targetStoreId]) {
        updatesByStore[targetStoreId] = {};
      }

      let dayCursor = 1;
      for (let c = startCol; c < row.length && dayCursor <= daysCount; c++) {
        updatesByStore[targetStoreId][dayCursor] = parseColombianNumber(row[c]);
        dayCursor++;
      }
    }
  }

  const matchedStores = Object.keys(updatesByStore);
  let totalAmount = 0;
  matchedStores.forEach((stId) => {
    Object.values(updatesByStore[stId]).forEach((val) => {
      totalAmount += val;
    });
  });

  if (matchedStores.length === 0) {
    return {
      ok: false,
      error:
        'No se reconocieron tiendas ni valores numéricos. Asegúrate de incluir el código de tienda (ej. FQ043, Q001) o pegar las filas en el orden de tiendas.',
      updatesByStore: {},
      matchedStores: [],
      totalAmount: 0,
    };
  }

  return {
    ok: true,
    error: null,
    updatesByStore,
    matchedStores,
    totalAmount,
  };
}

// ============================================================================
// FORMATEADORES NUMÉRICOS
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function fmtMillions(val, decimals = 1, showPlus = false) {
  const n = (Number(val) || 0) / 1_000_000;
  const sign = n < -0.0001 ? '-' : showPlus && n > 0.0001 ? '+' : '';
  return `${sign}$${Math.abs(n).toLocaleString('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}M`;
}

export function fmtThousandsK(val) {
  const n = (Number(val) || 0) / 1000;
  return `$${n.toLocaleString('es-CO', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}k`;
}

export function fmtPct(val, decimals = 1, showPlus = false) {
  const n = Number(val) || 0;
  const sign = n < -0.0001 ? '-' : showPlus && n > 0.0001 ? '+' : '';
  return `${sign}${Math.abs(n).toLocaleString('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function fmtDec(val, decimals = 2) {
  const n = Number(val) || 0;
  return n.toLocaleString('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtInt(val, dashIfZero = false) {
  const n = Math.round(Number(val) || 0);
  if (dashIfZero && n === 0) return '-';
  return n.toLocaleString('es-CO');
}
