export const STORAGE_KEY = 'zona_fq_q_ppto_v3';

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
  // Q · Quest (Tiendas Propias)
  { id: 'Q001', canal: 'Q', name: 'Q001 · Quest Andino' },
  { id: 'Q002', canal: 'Q', name: 'Q002 · Quest Santafé' },
  { id: 'Q003', canal: 'Q', name: 'Q003 · Quest Salitre Plaza' },
  { id: 'Q004', canal: 'Q', name: 'Q004 · Quest Parque Colina' },
  { id: 'Q005', canal: 'Q', name: 'Q005 · Quest Mayorca' },
  { id: 'Q006', canal: 'Q', name: 'Q006 · Quest Chipichape' },
];

// Presupuesto diario oficial Noviembre 2026 (30 días por tienda)
const BASE_WEIGHTS = [
  1.18, 1.12, 0.78, 0.80, 0.84, 0.92, 1.24, 1.15,
  0.80, 0.82, 0.86, 0.95, 1.18, 1.32, 1.26, 1.14,
  0.82, 0.84, 0.88, 0.96, 1.25, 1.16, 0.85, 0.88,
  0.94, 1.10, 1.55, 1.48, 1.35, 1.05,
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

export const STORE_DAILY_PPTO = Object.fromEntries(
  STORES_CATALOG.map((st) => [
    st.id,
    BASE_WEIGHTS.map((w) => Math.round(((STORE_BASE_DAILY[st.id] || 3500000) * w) / 1000) * 1000),
  ])
);

export const INITIAL_CONFIG = {
  zoneCode: 'ZONA-FQ-Q',
  zoneName: 'ZONA FQ (FRANQUICIA QUEST) & Q (QUEST)',
  channel: 'Retail · FQ & Q',
  leader: 'Fredy Florez',
  monthName: 'NOVIEMBRE',
  monthNum: 11,
  year: 2026,
  holidays: [2, 16],
  targetConversion: 20.0,
  targetAPF: 2.0,
  targetPPF: 200000,
  storeNames: Object.fromEntries(STORES_CATALOG.map((s) => [s.id, s.name])),
  storeCanals: Object.fromEntries(STORES_CATALOG.map((s) => [s.id, s.canal])),
};

export const WEEK_DEFINITIONS = [
  { week: 'S1', label: 'Sem 1 (1-8 Nov)' },
  { week: 'S2', label: 'Sem 2 (9-15 Nov)' },
  { week: 'S3', label: 'Sem 3 (16-22 Nov)' },
  { week: 'S4', label: 'Sem 4 (23-30 Nov)' },
];

export const EVENT_ORDER = [
  'Día Regular',
  'Puente Festivo',
  'Quincena',
  'Pre-Black Friday',
  'Black Friday / Cyber',
];

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function getDayMetadata(day, holidays = [2, 16], eventsMap = {}) {
  const dateObj = new Date(2026, 10, day);
  const dow = dateObj.getDay();
  const dd = String(day).padStart(2, '0');
  const dayName = DAY_NAMES[dow];
  const isHoliday = holidays.includes(day);

  let dayType = 'Entre semana';
  if (isHoliday) dayType = 'Festivo';
  else if (dow === 6) dayType = 'Sábado';
  else if (dow === 0) dayType = 'Domingo';

  let week = 'S1';
  if (day >= 9 && day <= 15) week = 'S2';
  else if (day >= 16 && day <= 22) week = 'S3';
  else if (day >= 23) week = 'S4';

  const quincena = day <= 15 ? 1 : 2;

  let defaultEvent = 'Día Regular';
  if ([1, 2, 14, 15, 16].includes(day)) defaultEvent = 'Puente Festivo';
  else if ([13, 30].includes(day)) defaultEvent = 'Quincena';
  else if ([25, 26].includes(day)) defaultEvent = 'Pre-Black Friday';
  else if ([27, 28, 29].includes(day)) defaultEvent = 'Black Friday / Cyber';

  return {
    day,
    dateStr: `${dd}/11/2026`,
    shortLabel: `${dd} ${dayName}`,
    dayName,
    week,
    quincena,
    isHoliday,
    dayType,
    event: eventsMap[day] || defaultEvent,
  };
}

export function createEmptyStoreRecords() {
  const stores = {};
  STORES_CATALOG.forEach((st) => {
    stores[st.id] = Array.from({ length: 30 }, (_, idx) => ({
      day: idx + 1,
      operated: true,
      ppto: STORE_DAILY_PPTO[st.id][idx] || 0,
      sales: 0,
      units: 0,
      tickets: 0,
      traffic: 0,
    }));
  });

  const ly = Array.from({ length: 30 }, (_, idx) => ({
    day: idx + 1,
    salesLY: 0,
    unitsLY: 0,
    ticketsLY: 0,
    trafficLY: 0,
  }));

  return { stores, ly };
}

export function normalizeStoreRecords(rawRecords) {
  const base = createEmptyStoreRecords();
  if (!rawRecords?.stores) return base;

  STORES_CATALOG.forEach((st) => {
    if (Array.isArray(rawRecords.stores[st.id]) && rawRecords.stores[st.id].length === 30) {
      base.stores[st.id] = rawRecords.stores[st.id];
    }
  });

  if (Array.isArray(rawRecords.ly) && rawRecords.ly.length === 30) {
    base.ly = rawRecords.ly;
  }

  return base;
}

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
