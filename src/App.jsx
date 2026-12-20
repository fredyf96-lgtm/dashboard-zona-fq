import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Table2,
  Store,
  Target,
  Settings,
  Download,
  Upload,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Save,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  FileUp,
  Calendar,
  RefreshCw,
  X,
  CloudOff,
  Plus,
  Trash2,
  Zap,
  MessageCircle,
  Send,
  Phone,
  UserCheck,
  Folder,
  ShieldAlert,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
  LabelList,
} from 'recharts';
import {
  STORAGE_KEY_PREFIX,
  MONTHS_CATALOG,
  CANAL_LABELS,
  STORES_CATALOG,
  getEffectiveStores,
  normalizeWhatsAppPhone,
  buildWhatsAppUrl,
  getDaysInMonth,
  getPeriodKey,
  getMonthLabel,
  getMonthShortLabel,
  getDefaultStoreDailyPpto,
  getColombiaHolidaysForMonth,
  INITIAL_CONFIG,
  getWeekDefinitions,
  EVENT_ORDER,
  DAY_TYPE_SORT_ORDER,
  isActivationEvent,
  matchesEventFilter,
  getDayMetadata,
  getMonthUniqueEvents,
  createEmptyStoreRecords,
  normalizeStoreRecords,
  parseBulkMatrixFromExcel,
  parseDailySalesReportFromExcel,
  fmtCOP,
  fmtCOPDecimals,
  fmtMillions,
  fmtThousandsK,
  fmtPct,
  fmtDec,
  fmtInt,
} from './data';
import { useCloudSync } from './useCloudSync';
import AiAnalystModal from './AiAnalystModal';
import {
  useChartReplay,
  ChartReplayButton,
  maskDailySeries,
  computeFixedMaxDomain,
  computeRankingReplayData,
} from './ChartReplayControl';

const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /zona_fq_q_dashboard/{document=**} {
      allow read, write: if true;
    }
  }
}`;

// ============================================================================
// UTILIDADES RESPONSIVAS, ICONO WHATSAPP, COLOR ESTRICTO, GRÁFICOS Y TABLAS
// ============================================================================

function WhatsAppLogoSvg({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.353.614 4.651 1.781 6.677L2.667 29.333l6.83-1.749A13.28 13.28 0 0 0 16.004 29.333C23.368 29.333 29.333 23.368 29.333 16S23.368 2.667 16.004 2.667zm0 24.448a11.08 11.08 0 0 1-5.647-1.545l-.405-.241-4.053 1.038 1.082-3.952-.264-.42A11.06 11.06 0 0 1 4.889 16c0-6.129 4.986-11.115 11.115-11.115S27.119 9.871 27.119 16s-4.986 11.115-11.115 11.115zm6.098-8.327c-.334-.167-1.976-.975-2.283-1.087-.306-.111-.529-.167-.752.167-.223.334-.863 1.087-1.058 1.31-.195.223-.39.25-.724.083-.334-.167-1.41-.52-2.686-1.658-.993-.886-1.663-1.979-1.858-2.313-.195-.334-.021-.515.146-.681.15-.15.334-.39.501-.585.167-.195.223-.334.334-.557.111-.223.056-.418-.028-.585-.083-.167-.752-1.811-1.03-2.48-.271-.651-.547-.563-.752-.573-.195-.01-.418-.012-.64-.012s-.585.084-.891.418c-.306.334-1.17 1.142-1.17 2.786s1.198 3.231 1.365 3.454c.167.223 2.357 3.599 5.71 5.046.798.344 1.421.55 1.906.704.801.255 1.53.219 2.106.133.643-.096 1.976-.808 2.255-1.588.279-.78.279-1.448.195-1.588-.084-.139-.306-.223-.64-.39z" />
    </svg>
  );
}

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [breakpoint]);

  return isMobile;
}

function getSignedTextColor(val) {
  const n = Number(val) || 0;
  if (n < -0.0001) return 'text-[#E11D48]';
  if (n > 0.0001) return 'text-[#059669]';
  return 'text-slate-950';
}

function getSignedDomain(values, minPad = 15) {
  const nums = (values || []).map((v) => Number(v) || 0);
  const minVal = Math.min(0, ...nums);
  const maxVal = Math.max(0, ...nums);
  const span = Math.max(maxVal - minVal, minPad);
  const left = minVal < 0 ? Math.floor(minVal - span * 0.42) : 0;
  const right =
    maxVal > 0 ? Math.ceil(maxVal + span * 0.38) : Math.ceil(minPad * 0.5);
  return [left, right];
}

function createSignedBarLabelRenderer(suffix = '%', decimals = 1, isMobile = false) {
  return function SignedBarLabel(props) {
    const { x = 0, y = 0, width = 0, height = 0, value } = props;
    const n = Number(value) || 0;
    const leftEdge = Math.min(x, x + width);
    const rightEdge = Math.max(x, x + width);
    const isNeg = n < -0.0001;
    const textX = isNeg ? leftEdge - 5 : rightEdge + 5;
    const textAnchor = isNeg ? 'end' : 'start';
    const sign = n > 0.0001 ? '+' : '';
    const formatted = `${sign}${n.toFixed(decimals)}${suffix}`;
    return (
      <text
        x={textX}
        y={y + height / 2}
        dy={4}
        textAnchor={textAnchor}
        fill={isNeg ? '#E11D48' : n > 0.0001 ? '#059669' : '#09090B'}
        fontSize={isMobile ? 9.5 : 11}
        fontWeight={800}
      >
        {formatted}
      </text>
    );
  };
}

function useSortableRows(rows, defaultKey = null, defaultDir = 'asc') {
  const [sortCfg, setSortCfg] = useState({ key: defaultKey, dir: defaultDir });

  const toggleSort = (key) => {
    setSortCfg((prev) => {
      if (prev.key === key) {
        return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
      }
      return { key, dir: 'desc' };
    });
  };

  const sortedRows = useMemo(() => {
    if (!sortCfg.key) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = a[sortCfg.key];
      const vb = b[sortCfg.key];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;

      if (typeof va === 'number' && typeof vb === 'number') {
        return sortCfg.dir === 'asc' ? va - vb : vb - va;
      }
      if (typeof va === 'boolean' && typeof vb === 'boolean') {
        return sortCfg.dir === 'asc'
          ? Number(va) - Number(vb)
          : Number(vb) - Number(va);
      }
      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      return sortCfg.dir === 'asc'
        ? sa.localeCompare(sb, 'es')
        : sb.localeCompare(sa, 'es');
    });
    return copy;
  }, [rows, sortCfg]);

  return { sortedRows, sortCfg, toggleSort };
}

function SortTh({
  label,
  sortKey,
  sortCfg,
  onSort,
  align = 'right',
  className = '',
}) {
  const isActive = sortCfg.key === sortKey;
  const alignCls =
    align === 'left'
      ? 'justify-start text-left'
      : align === 'center'
      ? 'justify-center text-center'
      : 'justify-end text-right';

  return (
    <th
      onClick={() => onSort(sortKey)}
      title="Clic para ordenar por esta columna"
      className={`py-2.5 px-2.5 cursor-pointer select-none hover:bg-slate-200/80 transition-colors ${className}`}
    >
      <div className={`inline-flex items-center gap-1 w-full ${alignCls}`}>
        <span>{label}</span>
        {isActive ? (
          sortCfg.dir === 'asc' ? (
            <ArrowUp className="w-3 h-3 text-[#0284C7] shrink-0" />
          ) : (
            <ArrowDown className="w-3 h-3 text-[#0284C7] shrink-0" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-70 shrink-0" />
        )}
      </div>
    </th>
  );
}

function splitStoreAxisLabel(rawName) {
  const text = String(rawName || '').trim();
  const match = text.match(/^(FQ\s*\d+|Q\s*\d+)\s*[-–]?\s*(.*)$/i);
  if (!match) {
    const words = text.split(/\s+/).filter(Boolean);
    return words.length > 2
      ? [words.slice(0, 2).join(' '), words.slice(2, 4).join(' ')]
      : [text];
  }
  const code = match[1].replace(/\s+/g, '').toUpperCase();
  const rest = (match[2] || '').trim();
  if (!rest) return [code];

  const parts = rest
    .split(/\s*[-–]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  let place = parts[0] || rest;
  if (
    parts.length >= 2 &&
    /^bogot[aá]$/i.test(
      parts[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    )
  ) {
    place = parts[1].replace(/^c\.?\s*c\.?\s*/i, '').trim();
  }

  place = place
    .replace(/^san\s+jos[eé]\s+del\s+guaviare$/i, 'San José G.')
    .replace(/^puerto\s+carre[nñ]o$/i, 'Pto. Carreño')
    .replace(/^plaza\s+de\s+las\s+am[eé]ricas$/i, 'Plaza Américas')
    .replace(/^outlet\s+las\s+am[eé]ricas$/i, 'Outlet Américas');

  const words = place.split(/\s+/).filter(Boolean);
  if (place.length <= 14 || words.length <= 1) {
    return [code, place];
  }
  const mid = Math.ceil(words.length / 2);
  return [code, words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function createStoreAxisTick(isMobile) {
  return function StoreAxisTick({ x, y, payload }) {
    const lines = splitStoreAxisLabel(payload?.value);
    if (isMobile) {
      return (
        <g transform={`translate(${x},${y + 6})`}>
          <text
            x={0}
            y={0}
            dy={8}
            textAnchor="end"
            transform="rotate(-40)"
            fill="#0F172A"
            fontSize={9}
            fontWeight={800}
          >
            {lines[0]}
          </text>
        </g>
      );
    }
    return (
      <g transform={`translate(${x},${y + 8})`}>
        {lines.map((line, idx) => (
          <text
            key={idx}
            x={0}
            y={idx * 12}
            dy={6}
            textAnchor="middle"
            fill={idx === 0 ? '#0F172A' : '#475569'}
            fontSize={idx === 0 ? 10.5 : 9.5}
            fontWeight={idx === 0 ? 800 : 600}
          >
            {line}
          </text>
        ))}
      </g>
    );
  };
}

function createEventAxisTick(isMobile) {
  return function EventAxisTick({ x, y, payload }) {
    const raw = String(payload?.value || '').trim();
    const maxLen = isMobile ? 12 : 20;
    let lines = [raw];
    if (raw.length > maxLen) {
      const words = raw.split(/\s+/).filter(Boolean);
      const mid = Math.ceil(words.length / 2);
      lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    }
    return (
      <g transform={`translate(${x},${y + 8})`}>
        {lines.map((line, idx) => (
          <text
            key={idx}
            x={0}
            y={idx * 13}
            dy={6}
            textAnchor="middle"
            fill="#0F172A"
            fontSize={isMobile ? 10 : 11.5}
            fontWeight={700}
          >
            {line}
          </text>
        ))}
      </g>
    );
  };
}

const MODERN_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.98)',
  borderRadius: '12px',
  border: '1px solid #E2E8F0',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.14)',
  fontSize: '12px',
  fontWeight: 600,
  color: '#09090B',
};

export default function App() {
  const isMobile = useIsMobile(768);

  const [config, setConfig] = useState(() => {
    try {
      const savedGlobal = JSON.parse(
        localStorage.getItem(`${STORAGE_KEY_PREFIX}_global`) || 'null'
      );
      if (savedGlobal) {
        const merged = {
          ...INITIAL_CONFIG,
          ...savedGlobal,
        };
        const effStores = getEffectiveStores(merged);
        const sNames = {};
        const sCanals = {};
        const sPhones = {};
        effStores.forEach((s) => {
          sNames[s.id] = s.name;
          sCanals[s.id] = s.canal;
          sPhones[s.id] = s.phone || '';
        });
        return {
          ...merged,
          storesList: effStores,
          storeNames: sNames,
          storeCanals: sCanals,
          storePhones: sPhones,
        };
      }
    } catch (e) {}
    return INITIAL_CONFIG;
  });

  const activeCatalogStores = useMemo(
    () => getEffectiveStores(config),
    [config]
  );

  const [records, setRecords] = useState(() => {
    const pKey = getPeriodKey(INITIAL_CONFIG.year, INITIAL_CONFIG.monthNum);
    let initStores = STORES_CATALOG;
    try {
      const savedGlobal = JSON.parse(
        localStorage.getItem(`${STORAGE_KEY_PREFIX}_global`) || 'null'
      );
      if (savedGlobal) {
        initStores = getEffectiveStores(savedGlobal);
      }
    } catch (e) {}

    try {
      const savedPeriod = JSON.parse(
        localStorage.getItem(`${STORAGE_KEY_PREFIX}_${pKey}`) || 'null'
      );
      if (savedPeriod?.records?.stores) {
        return normalizeStoreRecords(
          savedPeriod.records,
          INITIAL_CONFIG.year,
          INITIAL_CONFIG.monthNum,
          initStores
        );
      }
    } catch (e) {}
    return createEmptyStoreRecords(
      INITIAL_CONFIG.year,
      INITIAL_CONFIG.monthNum,
      initStores
    );
  });

  const [eventsMap, setEventsMap] = useState(() => {
    const pKey = getPeriodKey(INITIAL_CONFIG.year, INITIAL_CONFIG.monthNum);
    try {
      const savedPeriod = JSON.parse(
        localStorage.getItem(`${STORAGE_KEY_PREFIX}_${pKey}`) || 'null'
      );
      if (savedPeriod?.eventsMap) return savedPeriod.eventsMap;
    } catch (e) {}
    return {};
  });

  const { syncStatus, lastSyncTime, syncError, forceSyncNow } = useCloudSync({
    config,
    setConfig,
    records,
    setRecords,
    eventsMap,
    setEventsMap,
  });

  const daysCount = useMemo(
    () => getDaysInMonth(config.year, config.monthNum),
    [config.year, config.monthNum]
  );

  const activeMonthName = useMemo(
    () => getMonthLabel(config.monthNum),
    [config.monthNum]
  );

  const activeMonthShort = useMemo(
    () => getMonthShortLabel(config.monthNum),
    [config.monthNum]
  );

  const activeMonthHolidaysList = useMemo(() => {
    const map = getColombiaHolidaysForMonth(config.year, config.monthNum);
    return Object.entries(map)
      .map(([d, name]) => ({ day: Number(d), name }))
      .sort((a, b) => a.day - b.day);
  }, [config.year, config.monthNum]);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [startDay, setStartDay] = useState(1);
  const [cutoffDay, setCutoffDay] = useState(27);
  const [canalFilter, setCanalFilter] = useState('ALL');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [activationFilter, setActivationFilter] = useState('ALL');
  const [capturaStore, setCapturaStore] = useState(
    () => activeCatalogStores[0]?.id || 'FQ043'
  );
  const [storeTabFilter, setStoreTabFilter] = useState('ALL');
  const [rankingIndicator, setRankingIndicator] = useState('sales');

  // Formulario rápido en Venta por Tienda
  const [quickStore, setQuickStore] = useState(
    () => activeCatalogStores[0]?.id || 'FQ043'
  );
  const [quickDay, setQuickDay] = useState(1);
  const [quickOperated, setQuickOperated] = useState(true);
  const [quickSales, setQuickSales] = useState('');
  const [quickUnits, setQuickUnits] = useState('');
  const [quickTickets, setQuickTickets] = useState('');
  const [quickTraffic, setQuickTraffic] = useState('');
  const [quickSalesLY, setQuickSalesLY] = useState('');
  const [quickUnitsLY, setQuickUnitsLY] = useState('');
  const [quickTicketsLY, setQuickTicketsLY] = useState('');
  const [quickTrafficLY, setQuickTrafficLY] = useState('');

  // Estados para Agregar / Modificar Tiendas y Activaciones Semanales en Parámetros
  const [newStoreCanal, setNewStoreCanal] = useState('Q');
  const [newStoreCode, setNewStoreCode] = useState('');
  const [newStoreName, setNewStoreName] = useState('');
  const [newStorePhone, setNewStorePhone] = useState('');
  const [codeDrafts, setCodeDrafts] = useState({});
  const [hasUnsavedParams, setHasUnsavedParams] = useState(false);

  const [weeklyEventText, setWeeklyEventText] = useState('');
  const [weekStartDay, setWeekStartDay] = useState(1);
  const [weekEndDay, setWeekEndDay] = useState(6);

  // Modales: Cargue Masivo Excel, Carpeta de Archivos, WhatsApp, IA y Limpiar (3 pasos)
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkField, setBulkField] = useState('ppto');
  const [bulkRawText, setBulkRawText] = useState('');
  const [bulkMode, setBulkMode] = useState('daily_report'); // 'daily_report' | 'matrix'
  const [bulkTargetDay, setBulkTargetDay] = useState(1);
  const [bulkDailyIncludeLY, setBulkDailyIncludeLY] = useState(true);
  const [bulkDailyIncludePpto, setBulkDailyIncludePpto] = useState(false);

  const [filesMenuOpen, setFilesMenuOpen] = useState(false);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [sentWhatsAppIds, setSentWhatsAppIds] = useState({});
  const [copiedKey, setCopiedKey] = useState(null);

  // Modal de borrado seguro con 3 confirmaciones (tienda + día/rango/mes)
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearStoreId, setClearStoreId] = useState('ALL');
  const [clearDateMode, setClearDateMode] = useState('single'); // 'single' | 'range' | 'month'
  const [clearSingleDay, setClearSingleDay] = useState(1);
  const [clearRangeStart, setClearRangeStart] = useState(1);
  const [clearRangeEnd, setClearRangeEnd] = useState(1);
  const [clearStep, setClearStep] = useState(1);

  const [toast, setToast] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [copiedRules, setCopiedRules] = useState(false);
  const fileInputRef = useRef(null);

  const effectiveCutoffDay = Math.min(Math.max(1, cutoffDay), daysCount);
  const effectiveStartDay = Math.min(Math.max(1, startDay), effectiveCutoffDay);

  const handleStartDayChange = (val) => {
    const next = Math.min(Math.max(1, Number(val) || 1), daysCount);
    setStartDay(next);
    if (next > cutoffDay) setCutoffDay(next);
  };

  const handleCutoffDayChange = (val) => {
    const next = Math.min(Math.max(1, Number(val) || 1), daysCount);
    setCutoffDay(next);
    if (next < startDay) setStartDay(next);
  };

  useEffect(() => {
    if (cutoffDay > daysCount) setCutoffDay(daysCount);
    if (startDay > daysCount) setStartDay(1);
    if (startDay > cutoffDay) setStartDay(cutoffDay);
    if (quickDay > daysCount) setQuickDay(daysCount);
    if (weekEndDay > daysCount) setWeekEndDay(daysCount);
  }, [daysCount, startDay, cutoffDay, quickDay, weekEndDay]);

  useEffect(() => {
    if (bulkModalOpen) {
      setBulkTargetDay(effectiveCutoffDay);
    }
  }, [bulkModalOpen, effectiveCutoffDay]);

  const visibleStores = useMemo(() => {
    return activeCatalogStores.filter((st) => {
      const stCanal = config.storeCanals?.[st.id] || st.canal;
      return canalFilter === 'ALL' || stCanal === canalFilter;
    });
  }, [activeCatalogStores, canalFilter, config.storeCanals]);

  const monthUniqueEvents = useMemo(
    () =>
      getMonthUniqueEvents(
        config.year,
        config.monthNum,
        config.holidays,
        eventsMap
      ),
    [config.year, config.monthNum, config.holidays, eventsMap]
  );

  const eventSuggestions = useMemo(() => {
    const set = new Set([
      ...EVENT_ORDER,
      ...monthUniqueEvents.activations,
      ...monthUniqueEvents.baseEvents,
    ]);
    return Array.from(set);
  }, [monthUniqueEvents]);

  useEffect(() => {
    if (activationFilter.startsWith('EVENT:')) {
      const target = activationFilter.slice(6).trim().toLowerCase();
      const allNow = [
        ...monthUniqueEvents.activations,
        ...monthUniqueEvents.baseEvents,
      ].map((x) => x.toLowerCase());
      if (!allNow.includes(target)) {
        setActivationFilter('ALL');
      }
    }
  }, [activationFilter, monthUniqueEvents]);

  useEffect(() => {
    if (storeFilter !== 'ALL') {
      const stillVisible = visibleStores.some((s) => s.id === storeFilter);
      if (!stillVisible) setStoreFilter('ALL');
    }
    if (
      visibleStores.length > 0 &&
      !visibleStores.some((s) => s.id === capturaStore)
    ) {
      setCapturaStore(visibleStores[0].id);
    }
    if (
      visibleStores.length > 0 &&
      !visibleStores.some((s) => s.id === quickStore)
    ) {
      setQuickStore(visibleStores[0].id);
    }
    if (
      storeTabFilter !== 'ALL' &&
      !visibleStores.some((s) => s.id === storeTabFilter)
    ) {
      setStoreTabFilter('ALL');
    }
  }, [visibleStores, storeFilter, capturaStore, quickStore, storeTabFilter]);

  useEffect(() => {
    const arr = records.stores[quickStore] || [];
    const row = arr[quickDay - 1];
    if (row) {
      setQuickOperated(row.operated);
      setQuickSales(row.sales > 0 ? String(row.sales) : '');
      setQuickUnits(row.units > 0 ? String(row.units) : '');
      setQuickTickets(row.tickets > 0 ? String(row.tickets) : '');
      setQuickTraffic(row.traffic > 0 ? String(row.traffic) : '');
      setQuickSalesLY(row.salesLY > 0 ? String(row.salesLY) : '');
      setQuickUnitsLY(row.unitsLY > 0 ? String(row.unitsLY) : '');
      setQuickTicketsLY(row.ticketsLY > 0 ? String(row.ticketsLY) : '');
      setQuickTrafficLY(row.trafficLY > 0 ? String(row.trafficLY) : '');
    }
  }, [quickStore, quickDay, records]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleCopyFirestoreRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      showToast('Reglas de Firestore copiadas al portapapeles.');
      setTimeout(() => setCopiedRules(false), 3000);
    } catch (e) {
      showToast('No se pudo copiar automáticamente.');
    }
  };

  // ============================================================================
  // ACTIVACIONES SEMANALES MANUALES EN PARÁMETROS
  // ============================================================================

  const handleApplyWeeklyActivation = (e) => {
    if (e) e.preventDefault();
    const label = weeklyEventText.trim();
    if (!label) {
      showToast('Escribe el nombre de la activación de la semana antes de aplicar.');
      return;
    }
    const start = Math.max(1, Math.min(daysCount, Number(weekStartDay) || 1));
    const end = Math.max(start, Math.min(daysCount, Number(weekEndDay) || start));

    setEventsMap((prev) => {
      const next = { ...prev };
      for (let d = start; d <= end; d++) {
        next[d] = label;
      }
      return next;
    });
    setHasUnsavedParams(true);
    showToast(
      `Activación "${label}" aplicada del día ${start} al ${end} de ${activeMonthName}.`
    );
  };

  const handleResetRangeToBase = () => {
    const start = Math.max(1, Math.min(daysCount, Number(weekStartDay) || 1));
    const end = Math.max(start, Math.min(daysCount, Number(weekEndDay) || start));

    setEventsMap((prev) => {
      const next = { ...prev };
      for (let d = start; d <= end; d++) {
        next[d] = 'Día Regular';
      }
      return next;
    });
    setHasUnsavedParams(true);
    showToast(`Días ${start} al ${end} marcados como "Día Regular" (sin activación).`);
  };

  const handleSelectWeekShortcut = (weekObj) => {
    setWeekStartDay(weekObj.start);
    setWeekEndDay(weekObj.end);
  };

  // ============================================================================
  // GESTIÓN DE TIENDAS Y TELÉFONOS WHATSAPP EN PARÁMETROS
  // ============================================================================

  const handleAddStore = (e) => {
    e.preventDefault();
    const cleanCode = newStoreCode.trim().toUpperCase().replace(/\s+/g, '');
    const cleanName = (newStoreName.trim() || cleanCode).trim();
    const cleanPhone = newStorePhone.trim();

    if (!cleanCode) {
      showToast('Escribe un código para la tienda (ej. Q003 o FQ052).');
      return;
    }

    if (
      activeCatalogStores.some(
        (s) => s.id.toUpperCase() === cleanCode.toUpperCase()
      )
    ) {
      showToast(`Ya existe una tienda con el código ${cleanCode}.`);
      return;
    }

    const updatedStoresList = [
      ...activeCatalogStores,
      { id: cleanCode, canal: newStoreCanal, name: cleanName, phone: cleanPhone },
    ];

    setConfig((prev) => ({
      ...prev,
      storesList: updatedStoresList,
      storeNames: { ...prev.storeNames, [cleanCode]: cleanName },
      storeCanals: { ...prev.storeCanals, [cleanCode]: newStoreCanal },
      storePhones: { ...(prev.storePhones || {}), [cleanCode]: cleanPhone },
    }));

    setRecords((prev) => {
      if (prev.stores[cleanCode]) return prev;
      const defaultPptos = getDefaultStoreDailyPpto(cleanCode, daysCount);
      return {
        ...prev,
        stores: {
          ...prev.stores,
          [cleanCode]: Array.from({ length: daysCount }, (_, idx) => ({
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
          })),
        },
      };
    });

    setNewStoreCode('');
    setNewStoreName('');
    setNewStorePhone('');
    setHasUnsavedParams(true);
    showToast(
      `Tienda [${newStoreCanal}] ${cleanName} agregada. Pulsa "Guardar cambios" para confirmar.`
    );
  };

  const handleRemoveStore = (storeId) => {
    if (activeCatalogStores.length <= 1) {
      showToast('Debe quedar al menos una tienda activa en la zona.');
      return;
    }
    const storeLabel = config.storeNames?.[storeId] || storeId;
    setConfirmModal({
      title: `Quitar tienda ${storeLabel} (${storeId})`,
      message: `Se quitará la tienda "${storeLabel}" (${storeId}) del listado de la zona.`,
      confirmText: 'Quitar tienda',
      type: 'danger',
      onConfirm: () => {
        const updatedStoresList = activeCatalogStores.filter(
          (s) => s.id !== storeId
        );
        const updatedNames = { ...config.storeNames };
        const updatedCanals = { ...config.storeCanals };
        const updatedPhones = { ...(config.storePhones || {}) };
        delete updatedNames[storeId];
        delete updatedCanals[storeId];
        delete updatedPhones[storeId];

        setConfig((prev) => ({
          ...prev,
          storesList: updatedStoresList,
          storeNames: updatedNames,
          storeCanals: updatedCanals,
          storePhones: updatedPhones,
        }));

        setRecords((prev) => {
          const nextStores = { ...prev.stores };
          delete nextStores[storeId];
          return { ...prev, stores: nextStores };
        });

        setConfirmModal(null);
        setHasUnsavedParams(true);
        showToast(
          `Tienda ${storeLabel} quitada. Pulsa "Guardar cambios" para confirmar.`
        );
      },
    });
  };

  const handleUpdateStoreCanal = (storeId, newCanal) => {
    const updatedStoresList = activeCatalogStores.map((s) =>
      s.id === storeId ? { ...s, canal: newCanal } : s
    );
    setConfig((prev) => ({
      ...prev,
      storesList: updatedStoresList,
      storeCanals: {
        ...prev.storeCanals,
        [storeId]: newCanal,
      },
    }));
    setHasUnsavedParams(true);
  };

  const handleUpdateStoreName = (storeId, newName) => {
    const updatedStoresList = activeCatalogStores.map((s) =>
      s.id === storeId ? { ...s, name: newName } : s
    );
    setConfig((prev) => ({
      ...prev,
      storesList: updatedStoresList,
      storeNames: {
        ...prev.storeNames,
        [storeId]: newName,
      },
    }));
    setHasUnsavedParams(true);
  };

  const handleUpdateStorePhone = (storeId, newPhone) => {
    const updatedStoresList = activeCatalogStores.map((s) =>
      s.id === storeId ? { ...s, phone: newPhone } : s
    );
    setConfig((prev) => ({
      ...prev,
      storesList: updatedStoresList,
      storePhones: {
        ...(prev.storePhones || {}),
        [storeId]: newPhone,
      },
    }));
    setHasUnsavedParams(true);
  };

  const handleCommitStoreCodeRename = (oldId) => {
    const draft = codeDrafts[oldId];
    if (draft === undefined) return;

    const cleanNewId = draft.trim().toUpperCase().replace(/\s+/g, '');
    setCodeDrafts((prev) => {
      const copy = { ...prev };
      delete copy[oldId];
      return copy;
    });

    if (!cleanNewId || cleanNewId === oldId) return;

    if (
      activeCatalogStores.some(
        (s) => s.id.toUpperCase() === cleanNewId.toUpperCase()
      )
    ) {
      showToast(`El código ${cleanNewId} ya está en uso por otra tienda.`);
      return;
    }

    const currentName = config.storeNames?.[oldId] || oldId;
    const currentCanal = config.storeCanals?.[oldId] || 'Q';
    const currentPhone = config.storePhones?.[oldId] || '';
    const nextName =
      currentName.toUpperCase() === oldId.toUpperCase()
        ? cleanNewId
        : currentName;

    const updatedStoresList = activeCatalogStores.map((s) =>
      s.id === oldId
        ? { id: cleanNewId, canal: currentCanal, name: nextName, phone: currentPhone }
        : s
    );

    const updatedNames = { ...config.storeNames };
    const updatedCanals = { ...config.storeCanals };
    const updatedPhones = { ...(config.storePhones || {}) };
    delete updatedNames[oldId];
    delete updatedCanals[oldId];
    delete updatedPhones[oldId];
    updatedNames[cleanNewId] = nextName;
    updatedCanals[cleanNewId] = currentCanal;
    updatedPhones[cleanNewId] = currentPhone;

    setConfig((prev) => ({
      ...prev,
      storesList: updatedStoresList,
      storeNames: updatedNames,
      storeCanals: updatedCanals,
      storePhones: updatedPhones,
    }));

    setRecords((prev) => {
      const nextStores = { ...prev.stores };
      const existingRows = nextStores[oldId];
      delete nextStores[oldId];
      if (existingRows) {
        nextStores[cleanNewId] = existingRows;
      }
      return { ...prev, stores: nextStores };
    });

    if (capturaStore === oldId) setCapturaStore(cleanNewId);
    if (quickStore === oldId) setQuickStore(cleanNewId);
    if (storeFilter === oldId) setStoreFilter(cleanNewId);
    if (storeTabFilter === oldId) setStoreTabFilter(cleanNewId);

    setHasUnsavedParams(true);
    showToast(`Código actualizado de ${oldId} a ${cleanNewId}.`);
  };

  const handleSaveAllParams = async () => {
    const cleanStoresList = activeCatalogStores.map((st) => {
      const name =
        (config.storeNames?.[st.id] || st.name || st.id).trim() || st.id;
      const canal = config.storeCanals?.[st.id] || st.canal || 'Q';
      const phone = String(config.storePhones?.[st.id] ?? st.phone ?? '').trim();
      return { id: st.id, canal, name, phone };
    });

    const cleanNames = {};
    const cleanCanals = {};
    const cleanPhones = {};
    cleanStoresList.forEach((s) => {
      cleanNames[s.id] = s.name;
      cleanCanals[s.id] = s.canal;
      cleanPhones[s.id] = s.phone;
    });

    const nextConfig = {
      ...config,
      managerName: (config.managerName || 'Clara').trim(),
      managerPhone: String(config.managerPhone || '').trim(),
      storesList: cleanStoresList,
      storeNames: cleanNames,
      storeCanals: cleanCanals,
      storePhones: cleanPhones,
    };

    setConfig(nextConfig);
    setHasUnsavedParams(false);

    try {
      localStorage.setItem(
        `${STORAGE_KEY_PREFIX}_global`,
        JSON.stringify({
          zoneCode: nextConfig.zoneCode,
          zoneName: nextConfig.zoneName,
          channel: nextConfig.channel,
          leader: nextConfig.leader,
          managerName: nextConfig.managerName,
          managerPhone: nextConfig.managerPhone,
          targetConversion: nextConfig.targetConversion,
          targetAPF: nextConfig.targetAPF,
          targetPPF: nextConfig.targetPPF,
          storesList: cleanStoresList,
          storeNames: cleanNames,
          storeCanals: cleanCanals,
          storePhones: cleanPhones,
        })
      );
    } catch (e) {}

    const synced = await forceSyncNow();
    if (synced) {
      showToast(
        `¡Guardado! Tiendas (${cleanStoresList.length}), contactos WhatsApp y activaciones sincronizados.`
      );
    } else {
      showToast(
        `Guardado localmente. Revisa la conexión a Firebase para sincronizar entre dispositivos.`
      );
    }
  };

  // ============================================================================
  // CARGUE MASIVO DESDE EXCEL (INFORME DIARIO 2026 + MATRIZ MENSUAL)
  // ============================================================================

  const bulkPreview = useMemo(() => {
    if (!bulkModalOpen || bulkMode !== 'matrix') return null;
    return parseBulkMatrixFromExcel(
      bulkRawText,
      activeCatalogStores,
      config.storeNames,
      daysCount
    );
  }, [
    bulkModalOpen,
    bulkMode,
    bulkRawText,
    activeCatalogStores,
    config.storeNames,
    daysCount,
  ]);

  const dailyReportPreview = useMemo(() => {
    if (!bulkModalOpen || bulkMode !== 'daily_report') return null;
    return parseDailySalesReportFromExcel(
      bulkRawText,
      activeCatalogStores,
      config.storeNames
    );
  }, [bulkModalOpen, bulkMode, bulkRawText, activeCatalogStores, config.storeNames]);

  const handleDownloadBulkTemplate = () => {
    const dayHeaders = Array.from({ length: daysCount }, (_, i) => `Dia_${i + 1}`);
    const header = ['Codigo_Tienda', 'Nombre_Tienda', ...dayHeaders].join(';');
    const rows = activeCatalogStores.map((st) => {
      const storeRows = records.stores[st.id] || [];
      const vals = Array.from({ length: daysCount }, (_, idx) => {
        const v = storeRows[idx]?.[bulkField] ?? 0;
        return Math.round(v);
      });
      return [st.id, `"${config.storeNames[st.id] || st.name}"`, ...vals].join(';');
    });

    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Plantilla_${bulkField.toUpperCase()}_${activeMonthName}_${config.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Plantilla CSV descargada.');
  };

  const handleApplyBulkUpload = () => {
    if (bulkMode === 'daily_report') {
      if (!dailyReportPreview?.ok) return;
      const targetDay = Math.min(Math.max(1, Number(bulkTargetDay) || 1), daysCount);

      setRecords((prev) => {
        const nextStores = { ...prev.stores };
        Object.entries(dailyReportPreview.updatesByStore).forEach(
          ([storeId, entry]) => {
            const currentArr =
              nextStores[storeId] ||
              createEmptyStoreRecords(
                config.year,
                config.monthNum,
                activeCatalogStores
              ).stores[storeId];

            nextStores[storeId] = currentArr.map((row) => {
              if (row.day !== targetDay) return row;
              return {
                ...row,
                operated: entry.sales > 0 || entry.tickets > 0 ? true : row.operated,
                sales: entry.sales,
                units: entry.units,
                tickets: entry.tickets,
                ...(bulkDailyIncludeLY
                  ? {
                      salesLY: entry.salesLY,
                      unitsLY: entry.unitsLY,
                      ticketsLY: entry.ticketsLY,
                    }
                  : {}),
                ...(bulkDailyIncludePpto ? { ppto: entry.ppto } : {}),
              };
            });
          }
        );
        return { ...prev, stores: nextStores };
      });

      const targetDateTxt = `${String(targetDay).padStart(2, '0')}/${String(
        config.monthNum
      ).padStart(2, '0')}/${config.year}`;
      showToast(
        `Ventas del ${targetDateTxt} cargadas en ${dailyReportPreview.matchedStores.length} tiendas y sincronizadas en Firebase.`
      );
      setBulkModalOpen(false);
      setBulkRawText('');
      return;
    }

    if (!bulkPreview?.ok) return;
    setRecords((prev) => {
      const nextStores = { ...prev.stores };
      Object.entries(bulkPreview.updatesByStore).forEach(([storeId, daysMap]) => {
        const currentArr =
          nextStores[storeId] ||
          createEmptyStoreRecords(config.year, config.monthNum, activeCatalogStores)
            .stores[storeId];
        nextStores[storeId] = currentArr.map((row) => {
          if (daysMap[row.day] !== undefined) {
            return {
              ...row,
              ...(bulkField === 'sales' && daysMap[row.day] > 0
                ? { operated: true }
                : {}),
              [bulkField]: daysMap[row.day],
            };
          }
          return row;
        });
      });
      return { ...prev, stores: nextStores };
    });

    const fieldLabelMap = {
      ppto: 'Presupuesto diario',
      sales: 'Venta 2026 ($)',
      units: 'Unidades 2026 (#)',
      tickets: 'Facturas 2026 (#)',
      traffic: 'Tráfico 2026 (#)',
      salesLY: 'Venta Año Pasado (LY)',
      unitsLY: 'Unidades Año Pasado (LY)',
      ticketsLY: 'Facturas Año Pasado (LY)',
      trafficLY: 'Tráfico Año Pasado (LY)',
    };

    showToast(
      `${fieldLabelMap[bulkField]} actualizado en ${bulkPreview.matchedStores.length} tiendas.`
    );
    setBulkModalOpen(false);
    setBulkRawText('');
  };

  // ============================================================================
  // ACCIONES: LIMPIAR BLINDADO (3 CONFIRMACIONES POR TIENDA Y FECHA), CSV Y JSON
  // ============================================================================

  const handleOpenClearModal = () => {
    setFilesMenuOpen(false);
    setClearStoreId(storeFilter !== 'ALL' ? storeFilter : 'ALL');
    setClearDateMode('single');
    setClearSingleDay(effectiveCutoffDay);
    setClearRangeStart(effectiveStartDay);
    setClearRangeEnd(effectiveCutoffDay);
    setClearStep(1);
    setClearModalOpen(true);
  };

  const getClearSummaryText = () => {
    const storeTxt =
      clearStoreId === 'ALL'
        ? `TODAS las tiendas (${activeCatalogStores.length})`
        : config.storeNames?.[clearStoreId] || clearStoreId;

    const rStart = Math.min(clearRangeStart, clearRangeEnd);
    const rEnd = Math.max(clearRangeStart, clearRangeEnd);

    const dateTxt =
      clearDateMode === 'single'
        ? `el día ${String(clearSingleDay).padStart(2, '0')} de ${activeMonthName} ${config.year}`
        : clearDateMode === 'range'
        ? `del día ${String(rStart).padStart(2, '0')} al ${String(rEnd).padStart(
            2,
            '0'
          )} de ${activeMonthName} ${config.year}`
        : `TODO el mes de ${activeMonthName} ${config.year} (días 1 al ${daysCount})`;

    return { storeTxt, dateTxt, rStart, rEnd };
  };

  const handleExecuteClearSales = () => {
    const { storeTxt, dateTxt, rStart, rEnd } = getClearSummaryText();
    const targetStoreIds =
      clearStoreId === 'ALL'
        ? activeCatalogStores.map((s) => s.id)
        : [clearStoreId];

    setRecords((prev) => {
      const nextStores = { ...prev.stores };
      targetStoreIds.forEach((stId) => {
        const current =
          nextStores[stId] ||
          createEmptyStoreRecords(config.year, config.monthNum, activeCatalogStores)
            .stores[stId] ||
          [];
        nextStores[stId] = current.map((r) => {
          const shouldClear =
            clearDateMode === 'month'
              ? true
              : clearDateMode === 'single'
              ? r.day === clearSingleDay
              : r.day >= rStart && r.day <= rEnd;
          if (!shouldClear) return r;
          return {
            ...r,
            operated: true,
            sales: 0,
            units: 0,
            tickets: 0,
            traffic: 0,
            salesLY: 0,
            unitsLY: 0,
            ticketsLY: 0,
            trafficLY: 0,
          };
        });
      });
      return { stores: nextStores };
    });

    setClearModalOpen(false);
    setClearStep(1);
    showToast(`Ventas limpiadas en ${storeTxt} (${dateTxt}). Presupuestos conservados.`);
  };

  const handleExportCSV = () => {
    setFilesMenuOpen(false);
    const storeHeaders = activeCatalogStores.flatMap((st) => [
      `${st.id} Ppto`,
      `${st.id} Venta`,
      `${st.id} Unidades`,
      `${st.id} Facturas`,
      `${st.id} Trafico`,
      `${st.id} Venta_LY`,
    ]);

    const headers = [
      'Fecha',
      'Dia Semana',
      'Semana',
      'Evento Comercial',
      'Es Activacion',
      ...storeHeaders,
      'Total Ppto',
      'Total Venta',
      'Total Venta LY',
    ];

    const rows = [headers.join(';')];
    for (let d = 0; d < daysCount; d++) {
      const meta = getDayMetadata(
        d + 1,
        config.year,
        config.monthNum,
        config.holidays,
        eventsMap
      );
      let zonePpto = 0;
      let zoneSales = 0;
      let zoneSalesLY = 0;

      const storeCells = activeCatalogStores.flatMap((st) => {
        const r = records.stores[st.id]?.[d] || {
          ppto: 0,
          sales: 0,
          units: 0,
          tickets: 0,
          traffic: 0,
          salesLY: 0,
        };
        zonePpto += r.ppto;
        zoneSales += r.sales;
        zoneSalesLY += r.salesLY;
        return [r.ppto, r.sales, r.units, r.tickets, r.traffic, r.salesLY];
      });

      rows.push(
        [
          meta.dateStr,
          `"${meta.dayType}"`,
          meta.week,
          `"${meta.event}"`,
          meta.hasActivation ? 'SI' : 'NO',
          ...storeCells,
          zonePpto,
          zoneSales,
          zoneSalesLY,
        ].join(';')
      );
    }

    const blob = new Blob(['\uFEFF' + rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Zona_FQ_Q_${activeMonthName}_${config.year}_Corte_${effectiveCutoffDay}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Reporte CSV exportado correctamente.');
  };

  const handleExportJSON = () => {
    setFilesMenuOpen(false);
    const payload = {
      version: 'Zona_FQ_Q_PPTO_v4',
      exportedAt: new Date().toISOString(),
      config,
      records,
      eventsMap,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Respaldo_Zona_FQ_Q_${activeMonthName}_${config.year}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado.');
  };

  const handleImportJSON = (e) => {
    setFilesMenuOpen(false);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (parsed?.records?.stores) {
          const targetYear = parsed.config?.year || config.year;
          const targetMonth = parsed.config?.monthNum || config.monthNum;
          let importedStores = activeCatalogStores;
          if (parsed.config) {
            importedStores = getEffectiveStores(parsed.config);
            const sNames = {};
            const sCanals = {};
            const sPhones = {};
            importedStores.forEach((s) => {
              sNames[s.id] = s.name;
              sCanals[s.id] = s.canal;
              sPhones[s.id] = s.phone || '';
            });
            setConfig({
              ...INITIAL_CONFIG,
              ...parsed.config,
              storesList: importedStores,
              storeNames: sNames,
              storeCanals: sCanals,
              storePhones: sPhones,
            });
          }
          setRecords(
            normalizeStoreRecords(
              parsed.records,
              targetYear,
              targetMonth,
              importedStores
            )
          );
          if (parsed.eventsMap) setEventsMap(parsed.eventsMap);
          showToast('Respaldo JSON restaurado y sincronizado en Firebase.');
        } else {
          showToast('El archivo JSON no tiene una estructura válida.');
        }
      } catch (err) {
        showToast('Error al leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getActivationFilterLabel = () => {
    if (activationFilter === 'WITH_ACT') return 'Solo días CON Activación';
    if (activationFilter === 'WITHOUT_ACT') return 'Solo días SIN Activación (Base)';
    if (activationFilter.startsWith('EVENT:')) {
      return `Evento: ${activationFilter.slice(6)}`;
    }
    return 'Todos los días';
  };
