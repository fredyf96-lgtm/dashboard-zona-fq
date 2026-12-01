export const STORAGE_KEY = 'zona_fq_10tiendas_ppto_v2';

export const STORES_CATALOG = [
  { id: 'FQ043', name: 'FQ043 · Plaza Central' },
  { id: 'FQ048', name: 'FQ048 · Gran Estación' },
  { id: 'FQ052', name: 'FQ052 · Titán Plaza' },
  { id: 'FQ059', name: 'FQ059 · Centro Mayor' },
  { id: 'FQ064', name: 'FQ064 · Portal 80' },
  { id: 'FQ071', name: 'FQ071 · Multiplaza' },
  { id: 'FQ078', name: 'FQ078 · Hayuelos' },
  { id: 'FQ085', name: 'FQ085 · Parque Colina' },
  { id: 'FQ092', name: 'FQ092 · Unicentro' },
  { id: 'FQ100', name: 'FQ100 · Fontanar' },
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
};

export const STORE_DAILY_PPTO = Object.fromEntries(
  STORES_CATALOG.map((st) => [
    st.id,
    BASE_WEIGHTS.map((w) => Math.round((STORE_BASE_DAILY[st.id] * w) / 1000) * 1000),
  ])
);

export const INITIAL_CONFIG = {
  zoneCode: 'ZONA-FQ',
  zoneName: 'ZONA FQ (10 TIENDAS)',
  channel: 'Retail',
  leader: 'Fredy Florez',
  monthName: 'NOVIEMBRE',
  monthNum: 11,
  year: 2026,
  holidays: [2, 16],
  targetConversion: 20.0,
  targetAPF: 2.0,
  targetPPF: 200000,
  storeNames: Object.fromEntries(STORES_CATALOG.map((s) => [s.id, s.name])),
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
