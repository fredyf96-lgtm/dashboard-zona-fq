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

  // ============================================================================
  // MOTOR DE CÁLCULOS FINANCIEROS, ACTIVACIONES Y RANGO DESDE — HASTA
  // ============================================================================

  const analytics = useMemo(() => {
    const convTargetFrac = (Number(config.targetConversion) || 20) / 100;
    const apfTarget = Number(config.targetAPF) || 2.0;
    const ppfTarget = Number(config.targetPPF) || 200000;
    const ppaTarget = apfTarget > 0 ? ppfTarget / apfTarget : 100000;
    const weekDefs = getWeekDefinitions(config.year, config.monthNum);

    const activeStores =
      storeFilter !== 'ALL'
        ? visibleStores.filter((s) => s.id === storeFilter)
        : visibleStores;

    const sensorStores = activeStores.filter(
      (s) => (config.storeCanals?.[s.id] || s.canal) !== 'FQ'
    );
    const hasTrafficScope = sensorStores.length > 0;

    let cumPpto = 0;
    let cumSales = 0;

    const dailyAll = Array.from({ length: daysCount }, (_, idx) => {
      const day = idx + 1;
      const meta = getDayMetadata(
        day,
        config.year,
        config.monthNum,
        config.holidays,
        eventsMap
      );
      const matchesFilter = matchesEventFilter(meta, activationFilter);

      let ppto = 0;
      let sales = 0;
      let units = 0;
      let tickets = 0;
      let traffic = 0;
      let salesLY = 0;
      let unitsLY = 0;
      let ticketsLY = 0;
      let trafficLY = 0;

      let sensorSales = 0;
      let sensorTickets = 0;
      let sensorTraffic = 0;

      let noSensorSales = 0;
      let noSensorTickets = 0;

      activeStores.forEach((st) => {
        const stCanal = config.storeCanals?.[st.id] || st.canal;
        const isSensor = stCanal !== 'FQ';
        const r = records.stores[st.id]?.[idx] || {
          ppto: 0,
          sales: 0,
          units: 0,
          tickets: 0,
          traffic: 0,
          salesLY: 0,
          unitsLY: 0,
          ticketsLY: 0,
          trafficLY: 0,
        };
        ppto += r.ppto;
        sales += r.sales;
        units += r.units;
        tickets += r.tickets;
        traffic += r.traffic;
        salesLY += r.salesLY;
        unitsLY += r.unitsLY;
        ticketsLY += r.ticketsLY;
        trafficLY += r.trafficLY;

        if (isSensor && r.traffic > 0) {
          sensorSales += r.sales;
          sensorTickets += r.tickets;
          sensorTraffic += r.traffic;
        } else {
          noSensorSales += r.sales;
          noSensorTickets += r.tickets;
        }
      });

      if (matchesFilter && day >= effectiveStartDay && day <= effectiveCutoffDay) {
        cumPpto += ppto;
        cumSales += sales;
      }

      const complianceDay = ppto > 0 ? (sales / ppto) * 100 : 0;
      const complianceCum = cumPpto > 0 ? (cumSales / cumPpto) * 100 : 0;
      const debtDay = sales - ppto;
      const debtCum = cumSales - cumPpto;

      const conversion =
        sensorTraffic > 0 ? (sensorTickets / sensorTraffic) * 100 : 0;
      const apf = tickets > 0 ? units / tickets : 0;
      const ppf = tickets > 0 ? sales / tickets : 0;
      const ppa = units > 0 ? sales / units : 0;
      const sensorPPF = sensorTickets > 0 ? sensorSales / sensorTickets : ppf;

      const hasData = sales > 0 || tickets > 0 || traffic > 0;
      const lostConv =
        sensorTraffic > 0 && sensorTickets > 0
          ? (sensorTickets - sensorTraffic * convTargetFrac) * sensorPPF
          : 0;
      const lostAPF =
        tickets > 0 && units > 0 ? (units - tickets * apfTarget) * ppa : 0;
      const lostPPF =
        tickets > 0 && sales > 0 ? sales - tickets * ppfTarget : 0;
      const lostPPA =
        units > 0 && sales > 0 ? sales - units * ppaTarget : 0;

      const lostSensorAllThree =
        sensorTraffic > 0
          ? sensorSales - sensorTraffic * convTargetFrac * ppfTarget
          : 0;
      const lostNoSensorNet =
        noSensorTickets > 0 ? noSensorSales - noSensorTickets * ppfTarget : 0;
      const lostAllThree = hasData ? lostSensorAllThree + lostNoSensorNet : 0;

      return {
        ...meta,
        matchesFilter,
        ppto,
        sales,
        pptoM: Number((ppto / 1_000_000).toFixed(2)),
        salesM: Number((sales / 1_000_000).toFixed(2)),
        units,
        tickets,
        traffic,
        salesLY,
        unitsLY,
        ticketsLY,
        trafficLY,
        sensorSales,
        sensorTickets,
        sensorTraffic,
        noSensorSales,
        noSensorTickets,
        cumPpto,
        cumSales,
        complianceDay,
        complianceCum,
        debtDay,
        debtCum,
        conversion,
        apf,
        ppf,
        ppa,
        hasData,
        lostConv,
        lostAPF,
        lostPPF,
        lostPPA,
        lostAllThree,
      };
    });

    const sliceToCutoffAll = dailyAll.slice(
      effectiveStartDay - 1,
      effectiveCutoffDay
    );
    const sliceToCutoff = sliceToCutoffAll.filter((d) => d.matchesFilter);
    const daily = sliceToCutoff;
    const cutoffRow = dailyAll[effectiveCutoffDay - 1] || dailyAll[0];

    const summarizeBucket = (bucketDays) => {
      const dias = bucketDays.length;
      const diasConVenta = bucketDays.filter((d) => d.sales > 0).length;
      const divisor = diasConVenta > 0 ? diasConVenta : dias;
      const ppto = bucketDays.reduce((a, d) => a + d.ppto, 0);
      const sales = bucketDays.reduce((a, d) => a + d.sales, 0);
      const units = bucketDays.reduce((a, d) => a + d.units, 0);
      const tickets = bucketDays.reduce((a, d) => a + d.tickets, 0);
      const sTickets = bucketDays.reduce((a, d) => a + d.sensorTickets, 0);
      const sTraffic = bucketDays.reduce((a, d) => a + d.sensorTraffic, 0);
      const ventaDiaria = divisor > 0 ? sales / divisor : 0;
      const compliance = ppto > 0 ? (sales / ppto) * 100 : 0;
      const conversion = sTraffic > 0 ? (sTickets / sTraffic) * 100 : 0;
      const apf = tickets > 0 ? units / tickets : 0;
      const ppf = tickets > 0 ? sales / tickets : 0;

      return {
        dias,
        diasConVenta,
        ppto,
        sales,
        ventaDiaria,
        compliance,
        conversion,
        apf,
        ppf,
        traffic: sTraffic,
      };
    };

    const conStats = summarizeBucket(sliceToCutoffAll.filter((d) => d.hasActivation));
    const sinStats = summarizeBucket(sliceToCutoffAll.filter((d) => !d.hasActivation));
    const calcRelDelta = (a, b) => (b > 0 ? ((a - b) / b) * 100 : null);

    const activationComparison = {
      con: conStats,
      sin: sinStats,
      deltas: {
        ventaDiariaPct: calcRelDelta(conStats.ventaDiaria, sinStats.ventaDiaria),
        compliancePts:
          conStats.dias > 0 && sinStats.dias > 0
            ? conStats.compliance - sinStats.compliance
            : null,
        conversionPts:
          hasTrafficScope && conStats.traffic > 0 && sinStats.traffic > 0
            ? conStats.conversion - sinStats.conversion
            : null,
        apfPct: calcRelDelta(conStats.apf, sinStats.apf),
        ppfPct: calcRelDelta(conStats.ppf, sinStats.ppf),
      },
    };

    const monthPpto = dailyAll
      .filter((d) => d.matchesFilter)
      .reduce((acc, d) => acc + d.ppto, 0);
    const cumPptoCutoff = sliceToCutoff.reduce((acc, d) => acc + d.ppto, 0);
    const cumSalesCutoff = sliceToCutoff.reduce((acc, d) => acc + d.sales, 0);
    const cumUnitsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.units, 0);
    const cumTicketsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.tickets, 0);
    const cumTrafficCutoff = sliceToCutoff.reduce((acc, d) => acc + d.traffic, 0);

    const cumSensorSalesCutoff = sliceToCutoff.reduce(
      (acc, d) => acc + d.sensorSales,
      0
    );
    const cumSensorTicketsCutoff = sliceToCutoff.reduce(
      (acc, d) => acc + d.sensorTickets,
      0
    );
    const cumSensorTrafficCutoff = sliceToCutoff.reduce(
      (acc, d) => acc + d.sensorTraffic,
      0
    );
    const cumNoSensorSalesCutoff = sliceToCutoff.reduce(
      (acc, d) => acc + d.noSensorSales,
      0
    );
    const cumNoSensorTicketsCutoff = sliceToCutoff.reduce(
      (acc, d) => acc + d.noSensorTickets,
      0
    );

    const lySalesCutoff = sliceToCutoff.reduce((acc, d) => acc + d.salesLY, 0);
    const lyUnitsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.unitsLY, 0);
    const lyTicketsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.ticketsLY, 0);
    const lyTrafficCutoff = sliceToCutoff.reduce((acc, d) => acc + d.trafficLY, 0);

    let lySensorTicketsCutoff = 0;
    let lySensorTrafficCutoff = 0;
    sensorStores.forEach((st) => {
      const rows = records.stores[st.id] || [];
      for (let idx = effectiveStartDay - 1; idx < effectiveCutoffDay; idx++) {
        const r = rows[idx];
        if (r && dailyAll[idx]?.matchesFilter && r.trafficLY > 0) {
          lySensorTicketsCutoff += r.ticketsLY;
          lySensorTrafficCutoff += r.trafficLY;
        }
      }
    });

    const cumCompliance =
      cumPptoCutoff > 0 ? (cumSalesCutoff / cumPptoCutoff) * 100 : 0;
    const cumDebt = cumSalesCutoff - cumPptoCutoff;

    const cumConversion =
      cumSensorTrafficCutoff > 0
        ? (cumSensorTicketsCutoff / cumSensorTrafficCutoff) * 100
        : 0;
    const cumAPF = cumTicketsCutoff > 0 ? cumUnitsCutoff / cumTicketsCutoff : 0;
    const cumPPF = cumTicketsCutoff > 0 ? cumSalesCutoff / cumTicketsCutoff : 0;
    const cumPPA = cumUnitsCutoff > 0 ? cumSalesCutoff / cumUnitsCutoff : 0;
    const cumSensorPPF =
      cumSensorTicketsCutoff > 0
        ? cumSensorSalesCutoff / cumSensorTicketsCutoff
        : cumPPF;

    const lyConvCutoff =
      lySensorTrafficCutoff > 0
        ? (lySensorTicketsCutoff / lySensorTrafficCutoff) * 100
        : 0;
    const lyAPFCutoff =
      lyTicketsCutoff > 0 ? lyUnitsCutoff / lyTicketsCutoff : 0;
    const lyPPFCutoff =
      lyTicketsCutoff > 0 ? lySalesCutoff / lyTicketsCutoff : 0;
    const lyPPACutoff =
      lyUnitsCutoff > 0 ? lySalesCutoff / lyUnitsCutoff : 0;

    const varSalesYoY =
      lySalesCutoff > 0
        ? ((cumSalesCutoff - lySalesCutoff) / lySalesCutoff) * 100
        : 0;
    const varUnitsYoY =
      lyUnitsCutoff > 0
        ? ((cumUnitsCutoff - lyUnitsCutoff) / lyUnitsCutoff) * 100
        : 0;
    const varTicketsYoY =
      lyTicketsCutoff > 0
        ? ((cumTicketsCutoff - lyTicketsCutoff) / lyTicketsCutoff) * 100
        : 0;
    const varTrafficYoY =
      lyTrafficCutoff > 0
        ? ((cumTrafficCutoff - lyTrafficCutoff) / lyTrafficCutoff) * 100
        : 0;
    const varConvPP =
      lyConvCutoff > 0 || cumConversion > 0 ? cumConversion - lyConvCutoff : 0;
    const varPPFYoY =
      lyPPFCutoff > 0 ? ((cumPPF - lyPPFCutoff) / lyPPFCutoff) * 100 : 0;
    const varAPFYoY =
      lyAPFCutoff > 0 ? ((cumAPF - lyAPFCutoff) / lyAPFCutoff) * 100 : 0;
    const varPPAYoY =
      lyPPACutoff > 0 ? ((cumPPA - lyPPACutoff) / lyPPACutoff) * 100 : 0;

    const hasActivityCutoff =
      cumSalesCutoff > 0 || cumTicketsCutoff > 0 || cumTrafficCutoff > 0;

    const impactConv =
      hasTrafficScope && cumSensorTrafficCutoff > 0 && cumSensorTicketsCutoff > 0
        ? (cumSensorTicketsCutoff - cumSensorTrafficCutoff * convTargetFrac) *
          cumSensorPPF
        : 0;
    const impactAPF =
      cumTicketsCutoff > 0 && cumUnitsCutoff > 0
        ? (cumUnitsCutoff - cumTicketsCutoff * apfTarget) * cumPPA
        : 0;
    const impactPPF =
      cumTicketsCutoff > 0 && cumSalesCutoff > 0
        ? cumSalesCutoff - cumTicketsCutoff * ppfTarget
        : 0;
    const impactPPA =
      cumUnitsCutoff > 0 && cumSalesCutoff > 0
        ? cumSalesCutoff - cumUnitsCutoff * ppaTarget
        : 0;

    const impactAllThreeSensor =
      cumSensorTrafficCutoff > 0
        ? cumSensorSalesCutoff -
          cumSensorTrafficCutoff * convTargetFrac * ppfTarget
        : 0;
    const impactAllThreeNoSensor =
      cumNoSensorTicketsCutoff > 0
        ? cumNoSensorSalesCutoff - cumNoSensorTicketsCutoff * ppfTarget
        : 0;
    const impactAllThree = hasActivityCutoff
      ? impactAllThreeSensor + impactAllThreeNoSensor
      : 0;

    const getLeverStatus = (hasData, impactVal, isNotApplicable = false) => {
      if (isNotApplicable) return { label: 'SIN SENSOR FQ', tone: 'neutral' };
      if (!hasData) return { label: 'SIN DATOS', tone: 'neutral' };
      if (impactVal >= 0) return { label: 'EN META', tone: 'green' };
      return { label: 'NEGATIVO', tone: 'red' };
    };

    const levers = [
      {
        key: 'conv',
        name: 'Conversión',
        impact: impactConv,
        actual: cumConversion,
        target: config.targetConversion,
        simulatedSales: cumSalesCutoff - impactConv,
        notApplicable: !hasTrafficScope,
        status: getLeverStatus(
          cumSensorTrafficCutoff > 0 && cumSensorTicketsCutoff > 0,
          impactConv,
          !hasTrafficScope
        ),
      },
      {
        key: 'apf',
        name: 'APF',
        impact: impactAPF,
        actual: cumAPF,
        target: apfTarget,
        simulatedSales: cumSalesCutoff - impactAPF,
        notApplicable: false,
        status: getLeverStatus(
          cumTicketsCutoff > 0 && cumUnitsCutoff > 0,
          impactAPF
        ),
      },
      {
        key: 'ppf',
        name: 'PPF',
        impact: impactPPF,
        actual: cumPPF,
        target: ppfTarget,
        simulatedSales: cumSalesCutoff - impactPPF,
        notApplicable: false,
        status: getLeverStatus(
          cumTicketsCutoff > 0 && cumSalesCutoff > 0,
          impactPPF
        ),
      },
    ];

    const losingLevers = levers.filter((l) => !l.notApplicable && l.impact < -1);
    losingLevers.sort((a, b) => a.impact - b.impact);
    const topLosingLever = losingLevers[0] || null;

    // Resúmenes al rango seleccionado (Desde — Hasta)
    const weeklySummary = weekDefs
      .map((w) => {
        const daysInWeek = sliceToCutoff.filter((d) => d.week === w.week);
        const ppto = daysInWeek.reduce((acc, d) => acc + d.ppto, 0);
        const sales = daysInWeek.reduce((acc, d) => acc + d.sales, 0);
        return {
          ...w,
          daysCount: daysInWeek.length,
          ppto,
          sales,
          pptoM: Number((ppto / 1_000_000).toFixed(1)),
          salesM: Number((sales / 1_000_000).toFixed(1)),
          compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
          debt: sales - ppto,
        };
      })
      .filter((w) => w.daysCount > 0);

    const dynamicEventNames = Array.from(
      new Set(sliceToCutoff.map((d) => d.event).filter(Boolean))
    );
    const eventSummary = dynamicEventNames.map((evName) => {
      const daysInEv = sliceToCutoff.filter((d) => d.event === evName);
      const ppto = daysInEv.reduce((acc, d) => acc + d.ppto, 0);
      const sales = daysInEv.reduce((acc, d) => acc + d.sales, 0);
      return {
        event: evName,
        isActivation: isActivationEvent(evName),
        daysCount: daysInEv.length,
        ppto,
        sales,
        pptoM: Number((ppto / 1_000_000).toFixed(1)),
        salesM: Number((sales / 1_000_000).toFixed(1)),
        compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
        debt: sales - ppto,
      };
    });

    const quincenaSummary = [1, 2]
      .map((q) => {
        const daysInQ = sliceToCutoff.filter((d) => d.quincena === q);
        const ppto = daysInQ.reduce((acc, d) => acc + d.ppto, 0);
        const sales = daysInQ.reduce((acc, d) => acc + d.sales, 0);
        return {
          quincenaNum: q,
          daysCount: daysInQ.length,
          label:
            q === 1
              ? 'Quincena 1 (1 al 15)'
              : `Quincena 2 (16 al ${daysCount})`,
          ppto,
          sales,
          compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
          debt: sales - ppto,
        };
      })
      .filter((q) => q.daysCount > 0);

    // Resumen por día de la semana (Lunes, Lunes festivo, Martes, Martes festivo, etc.) al corte
    const dayTypeSummary = DAY_TYPE_SORT_ORDER.map((dt) => {
      const daysInDt = sliceToCutoff.filter((d) => d.dayType === dt);
      const ppto = daysInDt.reduce((acc, d) => acc + d.ppto, 0);
      const sales = daysInDt.reduce((acc, d) => acc + d.sales, 0);
      return {
        dayType: dt,
        isHoliday: dt.toLowerCase().includes('festivo'),
        count: daysInDt.length,
        ppto,
        sales,
        compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
        debt: sales - ppto,
      };
    }).filter((item) => item.count > 0);

    const totalScopeSalesCutoff = visibleStores.reduce((sum, st) => {
      const rows = records.stores[st.id] || [];
      let storeSum = 0;
      for (let idx = effectiveStartDay - 1; idx < effectiveCutoffDay; idx++) {
        if (dailyAll[idx]?.matchesFilter && rows[idx]) {
          storeSum += rows[idx].sales;
        }
      }
      return sum + storeSum;
    }, 0);

    const computeStoreMetric = (st) => {
      const stCanal = config.storeCanals?.[st.id] || st.canal;
      const hasSensor = stCanal !== 'FQ';
      const rows = records.stores[st.id] || [];
      const monthPptoStore = rows.reduce(
        (acc, r, idx) => (dailyAll[idx]?.matchesFilter ? acc + r.ppto : acc),
        0
      );
      const slice = rows
        .slice(effectiveStartDay - 1, effectiveCutoffDay)
        .filter(
          (_, offset) => dailyAll[effectiveStartDay - 1 + offset]?.matchesFilter
        );

      const cutoffDayRec = rows[effectiveCutoffDay - 1] || { ppto: 0, sales: 0 };
      const operatedDays = slice.filter((r) => r.operated).length;
      const ppto = slice.reduce((acc, r) => acc + r.ppto, 0);
      const sales = slice.reduce((acc, r) => acc + r.sales, 0);
      const units = slice.reduce((acc, r) => acc + r.units, 0);
      const tickets = slice.reduce((acc, r) => acc + r.tickets, 0);
      const traffic = slice.reduce((acc, r) => acc + r.traffic, 0);
      const salesLY = slice.reduce((acc, r) => acc + r.salesLY, 0);

      const compliance = ppto > 0 ? (sales / ppto) * 100 : 0;
      const debt = sales - ppto;
      const varSalesYoYStore =
        salesLY > 0 ? ((sales - salesLY) / salesLY) * 100 : 0;
      const conversion =
        hasSensor && traffic > 0 ? (tickets / traffic) * 100 : null;
      const apf = tickets > 0 ? units / tickets : 0;
      const ppf = tickets > 0 ? sales / tickets : 0;
      const ppa = units > 0 ? sales / units : 0;
      const share =
        totalScopeSalesCutoff > 0 ? (sales / totalScopeSalesCutoff) * 100 : 0;

      const sImpactConv =
        hasSensor && traffic > 0 && tickets > 0
          ? (tickets - traffic * convTargetFrac) * ppf
          : 0;
      const sImpactAPF =
        tickets > 0 && units > 0 ? (units - tickets * apfTarget) * ppa : 0;
      const sImpactPPF =
        tickets > 0 && sales > 0 ? sales - tickets * ppfTarget : 0;
      const sImpactNet =
        hasSensor && traffic > 0
          ? sales - traffic * convTargetFrac * ppfTarget
          : sImpactPPF;

      const sLevers = [
        ...(hasSensor ? [{ name: 'Conversión', impact: sImpactConv }] : []),
        { name: 'APF', impact: sImpactAPF },
        { name: 'PPF', impact: sImpactPPF },
      ]
        .filter((l) => l.impact < -1)
        .sort((a, b) => a.impact - b.impact);

      return {
        id: st.id,
        canal: stCanal,
        hasSensor,
        name: config.storeNames?.[st.id] || st.name,
        phone: String(config.storePhones?.[st.id] ?? st.phone ?? '').trim(),
        operatedDays,
        monthPptoStore,
        cutoffSales: cutoffDayRec.sales || 0,
        cutoffPpto: cutoffDayRec.ppto || 0,
        ppto,
        sales,
        salesLY,
        varSalesYoY: varSalesYoYStore,
        units,
        tickets,
        traffic,
        compliance,
        debt,
        conversion,
        apf,
        ppf,
        ppa,
        share,
        impactConv: sImpactConv,
        impactAPF: sImpactAPF,
        impactPPF: sImpactPPF,
        impactNet: sImpactNet,
        topLosingLever: sLevers[0] || null,
      };
    };

    const allStoresMetrics = activeCatalogStores.map(computeStoreMetric);
    const visibleIds = new Set(visibleStores.map((s) => s.id));
    const storesList = allStoresMetrics.filter((s) => visibleIds.has(s.id));

    const storesWithSales = storesList.filter((s) => s.sales > 0);
    const bestSalesStore =
      storesWithSales.length > 0
        ? [...storesWithSales].sort((a, b) => b.sales - a.sales)[0]
        : null;
    const bestCompStore =
      storesWithSales.length > 0
        ? [...storesWithSales].sort((a, b) => b.compliance - a.compliance)[0]
        : null;
    const sensorStoresWithConv = storesWithSales.filter(
      (s) => s.hasSensor && s.conversion !== null && s.conversion > 0
    );
    const bestConvStore =
      sensorStoresWithConv.length > 0
        ? [...sensorStoresWithConv].sort((a, b) => b.conversion - a.conversion)[0]
        : null;
    const bestPPFStore =
      storesWithSales.filter((s) => s.ppf > 0).length > 0
        ? [...storesWithSales].sort((a, b) => b.ppf - a.ppf)[0]
        : null;
    const avgSalesPerStore =
      visibleStores.length > 0 ? totalScopeSalesCutoff / visibleStores.length : 0;

    const warnings = [];
    activeCatalogStores.forEach((st) => {
      const stCanal = config.storeCanals?.[st.id] || st.canal;
      const hasSensor = stCanal !== 'FQ';
      const storeLabel = config.storeNames[st.id] || st.id;

      (records.stores[st.id] || []).forEach((r) => {
        if (r.sales > 0 && r.tickets <= 0) {
          warnings.push(`${storeLabel} Día ${r.day}: Venta registrada sin facturas.`);
        } else if (hasSensor && r.sales > 0 && r.traffic <= 0) {
          warnings.push(
            `${storeLabel} Día ${r.day}: Tienda Q con venta registrada sin tráfico.`
          );
        }
        if (!r.operated && r.sales > 0) {
          warnings.push(
            `${storeLabel} Día ${r.day}: Marcado como NO operó pero tiene venta.`
          );
        }
      });
    });

    return {
      activeStores,
      hasTrafficScope,
      dailyAll,
      daily,
      cutoffRow,
      activationComparison,
      monthPpto,
      cumPptoCutoff,
      cumSalesCutoff,
      cumUnitsCutoff,
      cumTicketsCutoff,
      cumTrafficCutoff,
      cumCompliance,
      cumDebt,
      cumConversion,
      cumAPF,
      cumPPF,
      cumPPA,
      ppaTarget,
      impactConv,
      impactAPF,
      impactPPF,
      impactPPA,
      impactAllThree,
      levers,
      topLosingLever,
      weeklySummary,
      eventSummary,
      quincenaSummary,
      dayTypeSummary,
      lySalesCutoff,
      lyUnitsCutoff,
      lyTicketsCutoff,
      lyTrafficCutoff,
      lyConvCutoff,
      lyAPFCutoff,
      lyPPFCutoff,
      lyPPACutoff,
      varSalesYoY,
      varUnitsYoY,
      varTicketsYoY,
      varTrafficYoY,
      varConvPP,
      varPPFYoY,
      varAPFYoY,
      varPPAYoY,
      allStoresMetrics,
      storesList,
      storesWithSales,
      bestSalesStore,
      bestCompStore,
      bestConvStore,
      bestPPFStore,
      avgSalesPerStore,
      warnings,
    };
  }, [
    records,
    config,
    eventsMap,
    effectiveStartDay,
    effectiveCutoffDay,
    storeFilter,
    activationFilter,
    visibleStores,
    activeCatalogStores,
    daysCount,
  ]);

  // ============================================================================
  // GENERADORES DE MENSAJES WHATSAPP (CLARA EJECUTIVO TOP 3 + TIENDAS CON VAR 2025)
  // ============================================================================

  const startDateFormatted = `${String(effectiveStartDay).padStart(
    2,
    '0'
  )}/${String(config.monthNum).padStart(2, '0')}/${config.year}`;

  const cutoffDateFormatted = `${String(effectiveCutoffDay).padStart(
    2,
    '0'
  )}/${String(config.monthNum).padStart(2, '0')}/${config.year}`;

  const dateRangeLabel =
    effectiveStartDay === 1
      ? `al ${cutoffDateFormatted}`
      : `del ${startDateFormatted} al ${cutoffDateFormatted}`;

  const buildExecutiveWhatsAppMessage = () => {
    const bossName = (config.managerName || 'Clara').trim();
    const prevYear = (Number(config.year) || 2026) - 1;
    const canalTitle = CANAL_LABELS[canalFilter] || canalFilter;
    const scopeTitle =
      storeFilter === 'ALL'
        ? `${canalTitle} (${visibleStores.length} tiendas)`
        : config.storeNames[storeFilter] || storeFilter;

    const yoyZoneLine =
      analytics.lySalesCutoff > 0
        ? `• Var. vs ${prevYear}: *${fmtPct(
            analytics.varSalesYoY,
            1,
            true
          )}* (${fmtMillions(analytics.cumSalesCutoff, 1)} vs ${fmtMillions(
            analytics.lySalesCutoff,
            1
          )}) · Unds *${fmtPct(analytics.varUnitsYoY, 1, true)}* | Fact *${fmtPct(
            analytics.varTicketsYoY,
            1,
            true
          )}* | PPF *${fmtPct(analytics.varPPFYoY, 1, true)}*`
        : `• Var. vs ${prevYear}: *Sin base ${prevYear} cargada*`;

    const focusZoneTxt = analytics.topLosingLever
      ? `*${analytics.topLosingLever.name}* (*${fmtMillions(
          analytics.topLosingLever.impact,
          2
        )}*)`
      : `*En meta ✓*`;

    const convLeverLine = analytics.hasTrafficScope
      ? `• Conv. (Q): *${fmtPct(
          analytics.cumConversion,
          1
        )}* vs ${fmtPct(config.targetConversion, 1)} -> *${fmtMillions(
          analytics.impactConv,
          2,
          true
        )}*`
      : `• Conv.: *N/A* (vista FQ sin sensor)`;

    // 1. Top 3 mejor cumplimiento
    const storesWithPpto = analytics.storesList.filter((st) => st.ppto > 0);
    const topBestComp = [...storesWithPpto]
      .sort((a, b) => b.compliance - a.compliance)
      .slice(0, 3);
    const bestCompIds = new Set(topBestComp.map((st) => st.id));

    // 2. Top 3 menor cumplimiento (evita repetir tiendas del Top 3 si hay más de 3)
    const worstPool =
      storesWithPpto.length > 3
        ? storesWithPpto.filter((st) => !bestCompIds.has(st.id))
        : storesWithPpto;
    const topWorstComp = [...worstPool]
      .sort((a, b) => a.compliance - b.compliance)
      .slice(0, 3);

    // 3. Top 3 que más decrecen vs año anterior
    const hasAnyLY = analytics.storesList.some((st) => st.salesLY > 0);
    const topDecreasing = analytics.storesList
      .filter((st) => st.salesLY > 0 && st.varSalesYoY < 0)
      .sort((a, b) => a.varSalesYoY - b.varSalesYoY)
      .slice(0, 3);

    // 4. Top 3 con mayor oportunidad por indicador (palanca con mayor venta perdida)
    const topOpportunity = analytics.storesList
      .filter((st) => st.topLosingLever !== null)
      .sort((a, b) => a.topLosingLever.impact - b.topLosingLever.impact)
      .slice(0, 3);

    const getLeverDetailTxt = (st) => {
      if (!st.topLosingLever) return '';
      if (st.topLosingLever.name === 'Conversión') {
        return `Conv ${fmtPct(st.conversion || 0, 1)} vs ${fmtPct(
          config.targetConversion,
          1
        )}`;
      }
      if (st.topLosingLever.name === 'APF') {
        return `APF ${fmtDec(st.apf, 2)} vs ${fmtDec(config.targetAPF, 2)}`;
      }
      return `PPF ${fmtCOP(st.ppf)} vs ${fmtCOP(config.targetPPF)}`;
    };

    const bestCompLines =
      topBestComp.length > 0
        ? topBestComp.map(
            (st) =>
              `▲ *${st.name}*: *${fmtPct(st.compliance, 1)}* (${fmtMillions(
                st.debt,
                1,
                true
              )})`
          )
        : [`• Sin presupuesto cargado en el rango.`];

    const worstCompLines =
      topWorstComp.length > 0
        ? topWorstComp.map(
            (st) =>
              `▼ *${st.name}*: *${fmtPct(st.compliance, 1)}* (${fmtMillions(
                st.debt,
                1,
                true
              )})`
          )
        : [`• Sin tiendas por debajo.`];

    const decreasingLines =
      topDecreasing.length > 0
        ? topDecreasing.map(
            (st) =>
              `▼ *${st.name}*: *${fmtPct(st.varSalesYoY, 1, true)}* (${fmtMillions(
                st.sales,
                1
              )} vs ${fmtMillions(st.salesLY, 1)})`
          )
        : [
            hasAnyLY
              ? `✓ Ninguna tienda decrece vs ${prevYear}.`
              : `• Sin base ${prevYear} cargada.`,
          ];

    const opportunityLines =
      topOpportunity.length > 0
        ? topOpportunity.map(
            (st) =>
              `▼ *${st.name}*: *${st.topLosingLever.name}* (${fmtMillions(
                st.topLosingLever.impact,
                2
              )}) · ${getLeverDetailTxt(st)}`
          )
        : [`✓ Todas las tiendas están en meta en sus indicadores.`];

    const lines = [
      `Hola *${bossName}*, reporte ejecutivo de *${config.zoneCode}* (${dateRangeLabel} · ${activeMonthName} ${config.year}).`,
      `▪ Vista: ${scopeTitle} | Filtro: ${getActivationFilterLabel()}`,
      ``,
      `*1. RESUMEN EJECUTIVO*`,
      `• Venta: *${fmtMillions(analytics.cumSalesCutoff, 1)}* vs Ppto *${fmtMillions(
        analytics.cumPptoCutoff,
        1
      )}* (*${fmtPct(analytics.cumCompliance, 1)}* | ${
        analytics.cumDebt < 0 ? 'Deuda' : 'Colchón'
      } *${fmtMillions(analytics.cumDebt, 1, true)}*)`,
      yoyZoneLine,
      `• Venta Perdida Neta: *${fmtMillions(
        analytics.impactAllThree,
        2,
        true
      )}* | Foco zona: ${focusZoneTxt}`,
      ``,
      `*2. PALANCAS (REAL VS META)*`,
      convLeverLine,
      `• APF: *${fmtDec(analytics.cumAPF, 2)}* vs ${fmtDec(
        config.targetAPF,
        2
      )} -> *${fmtMillions(analytics.impactAPF, 2, true)}*`,
      `• PPF: *${fmtCOP(analytics.cumPPF)}* vs ${fmtCOP(
        config.targetPPF
      )} -> *${fmtMillions(analytics.impactPPF, 2, true)}*`,
      ``,
      `*3. TOP 3 MEJOR CUMPLIMIENTO*`,
      ...bestCompLines,
      ``,
      `*4. TOP 3 MENOR CUMPLIMIENTO*`,
      ...worstCompLines,
      ``,
      `*5. TOP 3 MAYOR DECRECIMIENTO VS ${prevYear}*`,
      ...decreasingLines,
      ``,
      `*6. TOP 3 MAYOR OPORTUNIDAD POR INDICADOR*`,
      ...opportunityLines,
      ``,
      `Quedo atento a tus comentarios.`,
    ];

    return lines.join('\n');
  };

  const buildStoreWhatsAppMessage = (st) => {
    const prevYear = (Number(config.year) || 2026) - 1;

    const yoyLine =
      st.salesLY > 0
        ? `• Variación vs ${prevYear}: *${fmtPct(
            st.varSalesYoY,
            1,
            true
          )}* (${fmtMillions(st.sales, 1)} vs ${fmtMillions(
            st.salesLY,
            1
          )} en ${prevYear})`
        : `• Variación vs ${prevYear}: *Sin base ${prevYear}*`;

    const convLine = st.hasSensor
      ? `• Conversión: *${
          st.conversion !== null ? fmtPct(st.conversion, 1) : '0.0%'
        }* (Meta: ${fmtPct(config.targetConversion, 1)})`
      : null;

    const lostConvLine = st.hasSensor
      ? `• Por Conversión: *${fmtMillions(st.impactConv, 2, true)}*`
      : null;

    const focusLine = st.topLosingLever
      ? `▼ *Foco prioritario:* Mejorar *${
          st.topLosingLever.name
        }* (${fmtMillions(st.topLosingLever.impact, 2)}) para recuperar venta.`
      : `✓ *Excelente gestión:* Todos los indicadores están en meta.`;

    const lines = [
      `Hola equipo *${st.name}*,`,
      `Te comparto el seguimiento de tu tienda (${dateRangeLabel} · ${activeMonthName} ${config.year}):`,
      ``,
      `*1. PRESUPUESTO, VENTA Y VARIACIÓN ${prevYear}*`,
      `• Ppto Mes: *${fmtMillions(st.monthPptoStore, 1)}*`,
      `• Ppto Rango (${dateRangeLabel}): *${fmtMillions(st.ppto, 1)}*`,
      `• Venta Rango: *${fmtMillions(st.sales, 1)}*`,
      `• % Cumplimiento: *${fmtPct(st.compliance, 1)}*`,
      `• ${st.debt < 0 ? 'Deuda' : 'Colchón'} vs Ppto: *${fmtMillions(
        st.debt,
        2,
        true
      )}*`,
      `• Día de corte (${cutoffDateFormatted}): Venta *${fmtCOP(
        st.cutoffSales
      )}* vs Ppto *${fmtCOP(st.cutoffPpto)}*`,
      yoyLine,
      ``,
      `*2. TUS KPIs COMERCIALES*`,
      ...(convLine ? [convLine] : []),
      `• APF (Art./Fact.): *${fmtDec(st.apf, 2)}* (Meta: ${fmtDec(
        config.targetAPF,
        2
      )})`,
      `• PPF (Ticket Prom.): *${fmtCOP(st.ppf)}* (Meta: ${fmtCOP(
        config.targetPPF
      )})`,
      `• PPA (Precio/Art.): *${fmtCOP(st.ppa)}* (Meta: ${fmtCOP(
        analytics.ppaTarget
      )})`,
      `• Facturas: *${fmtInt(st.tickets)}* | Unidades: *${fmtInt(st.units)}*`,
      ``,
      `*3. VENTA PERDIDA REAL / OPORTUNIDAD*`,
      ...(lostConvLine ? [lostConvLine] : []),
      `• Por APF: *${fmtMillions(st.impactAPF, 2, true)}*`,
      `• Por PPF: *${fmtMillions(st.impactPPF, 2, true)}*`,
      `• Neto tienda: *${fmtMillions(st.impactNet, 2, true)}*`,
      ``,
      focusLine,
      `Vamos con toda por ese cumplimiento.`,
    ];

    return lines.join('\n');
  };

  const handleCopyText = async (text, keyLabel, toastMsg) => {
    let copied = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (e) {
      copied = false;
    }

    if (!copied) {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textArea);
      } catch (e) {
        copied = false;
      }
    }

    if (copied) {
      setCopiedKey(keyLabel);
      showToast(toastMsg || 'Mensaje copiado al portapapeles.');
      setTimeout(() => setCopiedKey(null), 2200);
    } else {
      showToast('No se pudo copiar automáticamente.');
    }
  };

  const handleSendWhatsApp = (targetKey, rawPhone, messageText, targetLabel) => {
    const url = buildWhatsAppUrl(rawPhone, messageText);
    window.open(url, '_blank', 'noopener,noreferrer');
    setSentWhatsAppIds((prev) => ({ ...prev, [targetKey]: true }));
    if (!normalizeWhatsAppPhone(rawPhone)) {
      showToast(
        `Abriendo WhatsApp para ${targetLabel} (sin número guardado; elige el contacto en WhatsApp).`
      );
    } else {
      showToast(`Abriendo chat de WhatsApp con ${targetLabel}.`);
    }
  };

  // ============================================================================
  // DATOS ORDENABLES PARA TODAS LAS TABLAS
  // ============================================================================

  const storesSummaryRanked = useMemo(() => {
    const sorted = [...analytics.storesList].sort((a, b) => b.sales - a.sales);
    return sorted.map((s, idx) => ({ ...s, rank: idx + 1 }));
  }, [analytics.storesList]);

  const capturaStoreCanal = config.storeCanals?.[capturaStore] || 'Q';
  const capturaIsFQ = capturaStoreCanal === 'FQ';

  const capturaStoreRows = useMemo(() => {
    const stRows = records.stores[capturaStore] || [];
    return Array.from({ length: daysCount }, (_, idx) => {
      const day = idx + 1;
      const meta = getDayMetadata(
        day,
        config.year,
        config.monthNum,
        config.holidays,
        eventsMap
      );
      const r = stRows[idx] || {
        day,
        operated: true,
        ppto: 0,
        sales: 0,
        units: 0,
        tickets: 0,
        traffic: 0,
        salesLY: 0,
        unitsLY: 0,
        ticketsLY: 0,
        trafficLY: 0,
      };
      const complianceDay = r.ppto > 0 ? (r.sales / r.ppto) * 100 : 0;
      const varYoY =
        r.salesLY > 0 ? ((r.sales - r.salesLY) / r.salesLY) * 100 : 0;
      return {
        ...meta,
        ...r,
        idx,
        complianceDay,
        varYoY,
      };
    }).filter((row) => matchesEventFilter(row, activationFilter));
  }, [records.stores, capturaStore, daysCount, config, eventsMap, activationFilter]);

  const storeDetailFlatRows = useMemo(() => {
    return visibleStores
      .filter((st) => storeTabFilter === 'ALL' || storeTabFilter === st.id)
      .flatMap((st) => {
        const stCanal = config.storeCanals?.[st.id] || st.canal;
        const hasSensor = stCanal !== 'FQ';
        return (records.stores[st.id] || [])
          .map((r, idx) => {
            const meta = getDayMetadata(
              r.day,
              config.year,
              config.monthNum,
              config.holidays,
              eventsMap
            );
            const comp = r.ppto > 0 ? (r.sales / r.ppto) * 100 : 0;
            const conv =
              hasSensor && r.traffic > 0 ? (r.tickets / r.traffic) * 100 : null;
            const apf = r.tickets > 0 ? r.units / r.tickets : 0;
            const ppf = r.tickets > 0 ? r.sales / r.tickets : 0;
            const ppa = r.units > 0 ? r.sales / r.units : 0;
            const debt = r.sales - r.ppto;
            return {
              ...r,
              idx,
              storeId: st.id,
              canal: stCanal,
              hasSensor,
              storeName: config.storeNames[st.id] || st.name,
              dateStr: meta.dateStr,
              dayName: meta.dayName,
              dayType: meta.dayType,
              isHoliday: meta.isHoliday,
              holidayName: meta.holidayName,
              event: meta.event,
              hasActivation: meta.hasActivation,
              comp,
              conv,
              apf,
              ppf,
              ppa,
              debt,
            };
          })
          .filter(
            (row) =>
              row.day >= effectiveStartDay &&
              row.day <= effectiveCutoffDay &&
              matchesEventFilter(row, activationFilter)
          );
      });
  }, [
    visibleStores,
    storeTabFilter,
    records.stores,
    config,
    eventsMap,
    activationFilter,
    effectiveStartDay,
    effectiveCutoffDay,
  ]);

  const semaforoSort = useSortableRows(analytics.levers);
  const weeklySort = useSortableRows(analytics.weeklySummary);
  const eventSort = useSortableRows(analytics.eventSummary);
  const quincenaSort = useSortableRows(analytics.quincenaSummary);
  const dayTypeSort = useSortableRows(analytics.dayTypeSummary);
  const capturaSort = useSortableRows(capturaStoreRows, 'day', 'asc');
  const storesSummarySort = useSortableRows(storesSummaryRanked, 'rank', 'asc');
  const storeDetailSort = useSortableRows(storeDetailFlatRows);
  const leversDetailSort = useSortableRows(analytics.levers);
  const dailyLostSort = useSortableRows(analytics.daily, 'day', 'asc');
  const paramsCalendarSort = useSortableRows(analytics.dailyAll, 'day', 'asc');

  // ============================================================================
  // HANDLERS DE EDICIÓN
  // ============================================================================

  const handleStoreCellEdit = (storeId, dayIdx, field, value) => {
    setRecords((prev) => {
      const copy = [...(prev.stores[storeId] || [])];
      copy[dayIdx] = {
        ...copy[dayIdx],
        [field]:
          field === 'operated' ? Boolean(value) : Math.max(0, Number(value) || 0),
      };
      return {
        ...prev,
        stores: {
          ...prev.stores,
          [storeId]: copy,
        },
      };
    });
  };

  const handleQuickSave = (e) => {
    e.preventDefault();
    setRecords((prev) => {
      const copy = [...(prev.stores[quickStore] || [])];
      copy[quickDay - 1] = {
        ...copy[quickDay - 1],
        operated: quickOperated,
        sales: Math.max(0, Number(quickSales) || 0),
        units: Math.max(0, Number(quickUnits) || 0),
        tickets: Math.max(0, Number(quickTickets) || 0),
        traffic: Math.max(0, Number(quickTraffic) || 0),
        salesLY: Math.max(0, Number(quickSalesLY) || 0),
        unitsLY: Math.max(0, Number(quickUnitsLY) || 0),
        ticketsLY: Math.max(0, Number(quickTicketsLY) || 0),
        trafficLY: Math.max(0, Number(quickTrafficLY) || 0),
      };
      return {
        ...prev,
        stores: {
          ...prev.stores,
          [quickStore]: copy,
        },
      };
    });
    const label = config.storeNames[quickStore] || quickStore;
    showToast(
      `Guardado y sincronizado: ${label} · ${String(quickDay).padStart(
        2,
        '0'
      )}/${String(config.monthNum).padStart(2, '0')}/${config.year}`
    );
  };

  const handleManualSyncClick = async () => {
    const ok = await forceSyncNow();
    if (ok) {
      showToast('Base sincronizada correctamente con Firebase en todos los dispositivos.');
    } else {
      showToast(
        syncError?.short
          ? `Error Firebase: ${syncError.short}`
          : 'No se pudo conectar con Firebase.'
      );
    }
  };

  // ============================================================================
  // BARRA DE FILTROS REUTILIZABLE (CANAL + TIENDA + ACTIVACIONES + DESDE/HASTA)
  // ============================================================================

  const activeCanalTitle = CANAL_LABELS[canalFilter] || canalFilter;
  const activeStoreTitleSuffix =
    storeFilter !== 'ALL'
      ? ` · ${config.storeNames[storeFilter] || storeFilter}`
      : ` · ${activeCanalTitle}`;

  const activeScopeLabel =
    storeFilter === 'ALL'
      ? `${activeCanalTitle} (${visibleStores.length} tiendas)`
      : config.storeNames[storeFilter] || storeFilter;

  const renderScopeFilterBar = () => (
    <div className="border-t border-slate-200 bg-slate-50">
      <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-2 bg-[#0F172A] text-white px-3 sm:px-4 py-1.5 sm:py-2.5 flex items-center font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
          CANAL (FQ / Q):
        </div>
        <div className="md:col-span-3 bg-sky-50 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
          <select
            value={canalFilter}
            onChange={(e) => setCanalFilter(e.target.value)}
            className="w-full bg-transparent text-slate-950 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
          >
            <option value="ALL">
              Todos (FQ + Q · {activeCatalogStores.length} tiendas)
            </option>
            <option value="FQ">FQ · Franquicia Quest (Sin sensor tráfico)</option>
            <option value="Q">Q · Quest (Con sensor tráfico)</option>
          </select>
        </div>

        <div className="md:col-span-2 bg-[#1E293B] text-white px-3 sm:px-4 py-1.5 sm:py-2.5 flex items-center font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
          FILTRAR TIENDA:
        </div>
        <div className="md:col-span-5 bg-sky-50 px-3 py-1.5 flex items-center border-t md:border-t-0 md:border-l border-slate-200">
          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            className="w-full bg-transparent text-slate-950 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
          >
            <option value="ALL">
              Todas ({visibleStores.length} tiendas · {activeCanalTitle})
            </option>
            {visibleStores.map((st) => (
              <option key={st.id} value={st.id}>
                [{config.storeCanals?.[st.id] || st.canal}]{' '}
                {config.storeNames[st.id] || st.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* FILA 2: FILTRO DE ACTIVACIONES COMERCIALES */}
      <div className="grid grid-cols-1 md:grid-cols-12 items-stretch border-t border-slate-200">
        <div className="md:col-span-2 bg-[#0D9488] text-white px-3 sm:px-4 py-1.5 sm:py-2.5 flex items-center gap-1.5 font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span>ACTIVACIONES:</span>
        </div>
        <div className="md:col-span-7 bg-teal-50/70 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
          <select
            value={activationFilter}
            onChange={(e) => setActivationFilter(e.target.value)}
            className="w-full bg-transparent text-slate-950 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
          >
            <option value="ALL">
              Todos los días del rango ({analytics.daily.length} días)
            </option>
            <option value="WITH_ACT">
              ⚡ Solo días CON Activación ({analytics.activationComparison.con.dias} días)
            </option>
            <option value="WITHOUT_ACT">
              📅 Solo días SIN Activación / Base ({analytics.activationComparison.sin.dias} días)
            </option>

            {monthUniqueEvents.activations.length > 0 && (
              <optgroup label="Activaciones Manuales del Mes">
                {monthUniqueEvents.activations.map((ev) => (
                  <option key={ev} value={`EVENT:${ev}`}>
                    🏷️ {ev}
                  </option>
                ))}
              </optgroup>
            )}

            {monthUniqueEvents.baseEvents.length > 0 && (
              <optgroup label="Días Base (Sin Activación)">
                {monthUniqueEvents.baseEvents.map((ev) => (
                  <option key={ev} value={`EVENT:${ev}`}>
                    • {ev}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        <div className="md:col-span-3 px-3 py-1.5 flex items-center justify-between gap-2 bg-white">
          <span className="text-[11px] font-bold text-slate-700 truncate">
            {activationFilter === 'ALL'
              ? 'Sin filtro de evento'
              : `Activo: ${getActivationFilterLabel()}`}
          </span>
          {activationFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setActivationFilter('ALL')}
              className="px-2.5 py-1 rounded-md bg-teal-100 hover:bg-teal-200 text-teal-900 font-extrabold text-[11px] shrink-0 cursor-pointer"
            >
              Ver todos
            </button>
          )}
        </div>
      </div>

      {/* FILA 3: RANGO DE FECHAS DESDE — HASTA */}
      <div className="grid grid-cols-1 md:grid-cols-12 items-stretch border-t border-slate-200">
        <div className="md:col-span-2 bg-[#334155] text-white px-3 sm:px-4 py-1.5 sm:py-2.5 flex items-center gap-1.5 font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>FECHAS:</span>
        </div>

        <div className="md:col-span-3 bg-white px-3 py-1.5 flex items-center gap-2 border-y md:border-y-0 md:border-x border-slate-200">
          <span className="text-[11px] font-extrabold text-slate-600 uppercase shrink-0">
            Desde:
          </span>
          <select
            value={effectiveStartDay}
            onChange={(e) => handleStartDayChange(e.target.value)}
            className="w-full bg-sky-50 border border-sky-200 rounded-md px-2 py-1 text-slate-950 font-extrabold text-xs focus:outline-none cursor-pointer"
          >
            {Array.from({ length: daysCount }, (_, i) => {
              const d = i + 1;
              const m = getDayMetadata(
                d,
                config.year,
                config.monthNum,
                config.holidays,
                eventsMap
              );
              return (
                <option key={d} value={d}>
                  {m.dateStr} ({m.dayType})
                </option>
              );
            })}
          </select>
        </div>

        <div className="md:col-span-4 bg-white px-3 py-1.5 flex items-center gap-2 border-b md:border-b-0 md:border-r border-slate-200">
          <span className="text-[11px] font-extrabold text-slate-600 uppercase shrink-0">
            Hasta:
          </span>
          <select
            value={effectiveCutoffDay}
            onChange={(e) => handleCutoffDayChange(e.target.value)}
            className="w-full bg-sky-50 border border-sky-200 rounded-md px-2 py-1 text-slate-950 font-extrabold text-xs focus:outline-none cursor-pointer"
          >
            {Array.from({ length: daysCount }, (_, i) => {
              const d = i + 1;
              const m = getDayMetadata(
                d,
                config.year,
                config.monthNum,
                config.holidays,
                eventsMap
              );
              return (
                <option key={d} value={d}>
                  {m.dateStr} ({m.dayType})
                </option>
              );
            })}
          </select>
        </div>

        <div className="md:col-span-3 px-3 py-1.5 flex items-center justify-between gap-2 bg-slate-50">
          <span className="text-[11px] font-bold text-slate-700">
            {effectiveCutoffDay - effectiveStartDay + 1} día(s) en vista
          </span>
          {effectiveStartDay > 1 && (
            <button
              type="button"
              onClick={() => setStartDay(1)}
              className="px-2 py-1 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-900 font-extrabold text-[11px] shrink-0 cursor-pointer"
            >
              Desde día 1
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderActivationComparisonCard = () => {
    const { con, sin, deltas } = analytics.activationComparison;
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-slate-900 text-white px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span>ACTIVACIONES VS. BASE ({dateRangeLabel})</span>
          </div>
          <span className="text-[10.5px] sm:text-[11px] text-slate-300 font-semibold">
            Prom. diario · {activeScopeLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 text-xs">
          <div className="p-3 bg-teal-50/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-teal-900 uppercase">
                CON ACTIVACIONES
              </span>
              <span className="px-2 py-0.5 rounded-full bg-teal-600 text-white font-extrabold text-[10px]">
                {con.dias} días
              </span>
            </div>
            <div className="text-base sm:text-lg font-black text-slate-950">
              {fmtMillions(con.ventaDiaria, 2)}{' '}
              <span className="text-[11px] font-semibold text-slate-600">/ día</span>
            </div>
            <div className="grid grid-cols-4 gap-1 pt-1 text-[11px]">
              <div>
                <span className="block text-slate-500">Cumpl.</span>
                <strong className="text-slate-950">{fmtPct(con.compliance, 1)}</strong>
              </div>
              <div>
                <span className="block text-slate-500">Conv.</span>
                <strong className="text-slate-950">
                  {analytics.hasTrafficScope ? fmtPct(con.conversion, 1) : 'N/A'}
                </strong>
              </div>
              <div>
                <span className="block text-slate-500">APF</span>
                <strong className="text-slate-950">{fmtDec(con.apf, 2)}</strong>
              </div>
              <div>
                <span className="block text-slate-500">PPF</span>
                <strong className="text-slate-950">{fmtThousandsK(con.ppf)}</strong>
              </div>
            </div>
          </div>

          <div className="p-3 bg-slate-50/70 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-800 uppercase">
                SIN ACTIVACIONES (BASE)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-700 text-white font-extrabold text-[10px]">
                {sin.dias} días
              </span>
            </div>
            <div className="text-base sm:text-lg font-black text-slate-950">
              {fmtMillions(sin.ventaDiaria, 2)}{' '}
              <span className="text-[11px] font-semibold text-slate-600">/ día</span>
            </div>
            <div className="grid grid-cols-4 gap-1 pt-1 text-[11px]">
              <div>
                <span className="block text-slate-500">Cumpl.</span>
                <strong className="text-slate-950">{fmtPct(sin.compliance, 1)}</strong>
              </div>
              <div>
                <span className="block text-slate-500">Conv.</span>
                <strong className="text-slate-950">
                  {analytics.hasTrafficScope ? fmtPct(sin.conversion, 1) : 'N/A'}
                </strong>
              </div>
              <div>
                <span className="block text-slate-500">APF</span>
                <strong className="text-slate-950">{fmtDec(sin.apf, 2)}</strong>
              </div>
              <div>
                <span className="block text-slate-500">PPF</span>
                <strong className="text-slate-950">{fmtThousandsK(sin.ppf)}</strong>
              </div>
            </div>
          </div>

          <div className="p-3 bg-white space-y-1.5">
            <div className="font-extrabold text-slate-950 uppercase">
              IMPACTO ACTIVACIÓN VS. BASE
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">Venta prom. diaria:</span>
                <strong
                  className={
                    deltas.ventaDiariaPct !== null
                      ? getSignedTextColor(deltas.ventaDiariaPct)
                      : 'text-slate-950'
                  }
                >
                  {deltas.ventaDiariaPct !== null
                    ? fmtPct(deltas.ventaDiariaPct, 1, true)
                    : 'N/A'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">Cumplimiento Ppto:</span>
                <strong
                  className={
                    deltas.compliancePts !== null
                      ? getSignedTextColor(deltas.compliancePts)
                      : 'text-slate-950'
                  }
                >
                  {deltas.compliancePts !== null
                    ? `${deltas.compliancePts > 0 ? '+' : ''}${fmtDec(
                        deltas.compliancePts,
                        1
                      )} pp`
                    : 'N/A'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">Conversión (Q):</span>
                <strong
                  className={
                    deltas.conversionPts !== null
                      ? getSignedTextColor(deltas.conversionPts)
                      : 'text-slate-950'
                  }
                >
                  {deltas.conversionPts !== null
                    ? `${deltas.conversionPts > 0 ? '+' : ''}${fmtDec(
                        deltas.conversionPts,
                        1
                      )} pp`
                    : 'N/A'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 font-semibold">APF / PPF:</span>
                <strong className="text-slate-950">
                  <span
                    className={
                      deltas.apfPct !== null
                        ? getSignedTextColor(deltas.apfPct)
                        : 'text-slate-950'
                    }
                  >
                    {deltas.apfPct !== null ? fmtPct(deltas.apfPct, 1, true) : 'N/A'}
                  </span>
                  {' · '}
                  <span
                    className={
                      deltas.ppfPct !== null
                        ? getSignedTextColor(deltas.ppfPct)
                        : 'text-slate-950'
                    }
                  >
                    {deltas.ppfPct !== null ? fmtPct(deltas.ppfPct, 1, true) : 'N/A'}
                  </span>
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Datos preparados para curvas suaves en el rango Desde — Hasta
  const dailyAreaSalesData = useMemo(
    () =>
      analytics.daily.map((d) => ({
        ...d,
        dayLabel: String(d.day).padStart(2, '0'),
        salesPlot: d.hasData || d.day <= effectiveCutoffDay ? d.sales : null,
        salesLYPlot: d.salesLY > 0 || d.day <= effectiveCutoffDay ? d.salesLY : null,
      })),
    [analytics.daily, effectiveCutoffDay]
  );

  const dailyTrendData = useMemo(
    () =>
      analytics.daily.map((d) => {
        const activeDay = d.hasData && d.day <= effectiveCutoffDay;
        return {
          day: String(d.day).padStart(2, '0'),
          event: d.event,
          conv:
            activeDay && d.sensorTraffic > 0
              ? Number(d.conversion.toFixed(1))
              : null,
          apf: activeDay && d.tickets > 0 ? Number(d.apf.toFixed(2)) : null,
          ppf: activeDay && d.tickets > 0 ? Math.round(d.ppf) : null,
        };
      }),
    [analytics.daily, effectiveCutoffDay]
  );

  // Reproductores individuales de avance mensual por gráfico (Opción 1)
  const salesReplay = useChartReplay(effectiveStartDay, effectiveCutoffDay, 380);
  const convReplay = useChartReplay(effectiveStartDay, effectiveCutoffDay, 380);
  const apfReplay = useChartReplay(effectiveStartDay, effectiveCutoffDay, 380);
  const ppfReplay = useChartReplay(effectiveStartDay, effectiveCutoffDay, 380);
  const yoyReplay = useChartReplay(effectiveStartDay, effectiveCutoffDay, 380);
  const rankingReplay = useChartReplay(effectiveStartDay, effectiveCutoffDay, 1650);

  const salesChartPlotData = useMemo(
    () =>
      salesReplay.isActive
        ? maskDailySeries(dailyAreaSalesData, salesReplay.activeEndDay, ['salesPlot'])
        : dailyAreaSalesData,
    [dailyAreaSalesData, salesReplay.isActive, salesReplay.activeEndDay]
  );

  const salesYDomain = useMemo(
    () => computeFixedMaxDomain(dailyAreaSalesData, ['ppto', 'salesPlot'], 1.12),
    [dailyAreaSalesData]
  );

  const convChartPlotData = useMemo(
    () =>
      convReplay.isActive
        ? maskDailySeries(dailyTrendData, convReplay.activeEndDay, ['conv'])
        : dailyTrendData,
    [dailyTrendData, convReplay.isActive, convReplay.activeEndDay]
  );
  const convYDomain = useMemo(
    () => computeFixedMaxDomain(dailyTrendData, ['conv'], 1.15),
    [dailyTrendData]
  );

  const apfChartPlotData = useMemo(
    () =>
      apfReplay.isActive
        ? maskDailySeries(dailyTrendData, apfReplay.activeEndDay, ['apf'])
        : dailyTrendData,
    [dailyTrendData, apfReplay.isActive, apfReplay.activeEndDay]
  );
  const apfYDomain = useMemo(
    () => computeFixedMaxDomain(dailyTrendData, ['apf'], 1.15),
    [dailyTrendData]
  );

  const ppfChartPlotData = useMemo(
    () =>
      ppfReplay.isActive
        ? maskDailySeries(dailyTrendData, ppfReplay.activeEndDay, ['ppf'])
        : dailyTrendData,
    [dailyTrendData, ppfReplay.isActive, ppfReplay.activeEndDay]
  );
  const ppfYDomain = useMemo(
    () => computeFixedMaxDomain(dailyTrendData, ['ppf'], 1.15),
    [dailyTrendData]
  );

  const yoyChartPlotData = useMemo(
    () =>
      yoyReplay.isActive
        ? maskDailySeries(dailyAreaSalesData, yoyReplay.activeEndDay, [
            'salesPlot',
            'salesLYPlot',
          ])
        : dailyAreaSalesData,
    [dailyAreaSalesData, yoyReplay.isActive, yoyReplay.activeEndDay]
  );
  const yoyYDomain = useMemo(
    () => computeFixedMaxDomain(dailyAreaSalesData, ['salesPlot', 'salesLYPlot'], 1.12),
    [dailyAreaSalesData]
  );

  const sentStoresCount = useMemo(
    () =>
      analytics.allStoresMetrics.filter((st) => Boolean(sentWhatsAppIds[st.id]))
        .length,
    [analytics.allStoresMetrics, sentWhatsAppIds]
  );

  // ============================================================================
  // RENDERIZADO PRINCIPAL
  // ============================================================================

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-950 font-sans pb-24 tabular-nums">
      {/* TOAST DE NOTIFICACIÓN */}
      {toast && (
        <div className="fixed bottom-4 left-3 right-20 sm:left-5 sm:right-auto sm:bottom-5 z-50 flex items-center gap-2.5 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-2xl border border-sky-400/40 max-w-md">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs sm:text-sm font-medium">{toast}</span>
        </div>
      )}

      {/* MODAL: PREGÚNTALE A LA IA (COACH COMERCIAL SERVICE 360° + HISTORIA DEL MES) */}
      <AiAnalystModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        analytics={analytics}
        config={config}
        records={records}
        eventsMap={eventsMap}
        dateRangeLabel={dateRangeLabel}
        activeScopeLabel={activeScopeLabel}
        activeMonthName={activeMonthName}
        effectiveStartDay={effectiveStartDay}
        effectiveCutoffDay={effectiveCutoffDay}
        daysCount={daysCount}
        activationFilterLabel={getActivationFilterLabel()}
      />

      {/* MODAL DE CONFIRMACIÓN GENERAL (QUITAR TIENDAS EN PARÁMETROS) */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  confirmModal.type === 'danger'
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-sky-50 text-sky-700'
                }`}
              >
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  {confirmModal.title}
                </h3>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                  {confirmModal.message}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 mt-6">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className={`px-4 py-2 text-sm font-bold text-white rounded-xl transition-colors cursor-pointer ${
                  confirmModal.type === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#0284C7] hover:bg-sky-700'
                }`}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BLINDADO: LIMPIAR VENTAS CON 3 CONFIRMACIONES (TIENDA + FECHA) */}
      {clearModalOpen && (() => {
        const { storeTxt, dateTxt } = getClearSummaryText();
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-rose-200 overflow-hidden">
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide">
                      Limpiar Ventas · Confirmación {clearStep} de 3
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      Borrado protegido en Firebase · Presupuestos y activaciones se conservan
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setClearModalOpen(false);
                    setClearStep(1);
                  }}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* BARRA DE PROGRESO DE 3 PASOS */}
              <div className="grid grid-cols-3 gap-1.5 px-5 pt-3.5 bg-slate-50">
                {[1, 2, 3].map((stepNum) => (
                  <div
                    key={stepNum}
                    className={`h-1.5 rounded-full transition-colors ${
                      clearStep >= stepNum ? 'bg-[#E11D48]' : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>

              <div className="p-5 space-y-4">
                {clearStep === 1 && (
                  <>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-extrabold text-slate-950 mb-1">
                          1. ¿Qué tienda deseas limpiar?
                        </label>
                        <select
                          value={clearStoreId}
                          onChange={(e) => setClearStoreId(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-950 cursor-pointer"
                        >
                          <option value="ALL">
                            Todas las tiendas ({activeCatalogStores.length} tiendas)
                          </option>
                          {activeCatalogStores.map((st) => (
                            <option key={st.id} value={st.id}>
                              [{config.storeCanals?.[st.id] || st.canal}]{' '}
                              {config.storeNames?.[st.id] || st.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-extrabold text-slate-950 mb-1.5">
                          2. ¿Qué fecha(s) de {activeMonthName} {config.year} deseas limpiar?
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: 'single', label: 'Un solo día' },
                            { id: 'range', label: 'Rango de días' },
                            { id: 'month', label: 'Todo el mes' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setClearDateMode(opt.id)}
                              className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                                clearDateMode === opt.id
                                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {clearDateMode === 'single' && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Selecciona el día exacto:
                          </label>
                          <select
                            value={clearSingleDay}
                            onChange={(e) => setClearSingleDay(Number(e.target.value))}
                            className="w-full px-3 py-2 bg-sky-50 border border-sky-200 rounded-xl text-xs sm:text-sm font-extrabold text-slate-950 cursor-pointer"
                          >
                            {Array.from({ length: daysCount }, (_, i) => {
                              const d = i + 1;
                              const m = getDayMetadata(
                                d,
                                config.year,
                                config.monthNum,
                                config.holidays,
                                eventsMap
                              );
                              return (
                                <option key={d} value={d}>
                                  {m.dateStr} ({m.dayType})
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      )}

                      {clearDateMode === 'range' && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Desde el día:
                            </label>
                            <select
                              value={clearRangeStart}
                              onChange={(e) => setClearRangeStart(Number(e.target.value))}
                              className="w-full px-2.5 py-2 bg-sky-50 border border-sky-200 rounded-xl text-xs font-extrabold text-slate-950 cursor-pointer"
                            >
                              {Array.from({ length: daysCount }, (_, i) => (
                                <option key={i + 1} value={i + 1}>
                                  Día {String(i + 1).padStart(2, '0')} {activeMonthShort}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Hasta el día:
                            </label>
                            <select
                              value={clearRangeEnd}
                              onChange={(e) => setClearRangeEnd(Number(e.target.value))}
                              className="w-full px-2.5 py-2 bg-sky-50 border border-sky-200 rounded-xl text-xs font-extrabold text-slate-950 cursor-pointer"
                            >
                              {Array.from({ length: daysCount }, (_, i) => (
                                <option key={i + 1} value={i + 1}>
                                  Día {String(i + 1).padStart(2, '0')} {activeMonthShort}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                      <strong>Paso 1 de 3:</strong> Se dejarán en cero las ventas, unidades, facturas, tráfico y base LY de <strong>{storeTxt}</strong> en <strong>{dateTxt}</strong>. Los presupuestos y activaciones no se borran.
                    </div>
                  </>
                )}

                {clearStep === 2 && (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs sm:text-sm text-slate-900">
                    <div className="font-extrabold text-[#E11D48] flex items-center gap-1.5 uppercase">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Segunda verificación (2 de 3)</span>
                    </div>
                    <p>
                      Verifica que realmente quieres borrar las ventas registradas en:
                    </p>
                    <ul className="list-disc pl-5 space-y-1 font-bold text-slate-950">
                      <li>Tienda: {storeTxt}</li>
                      <li>Fechas: {dateTxt}</li>
                    </ul>
                    <p className="text-xs text-slate-700 pt-1">
                      Este cambio se sincronizará de inmediato con Firebase en todos tus dispositivos.
                    </p>
                  </div>
                )}

                {clearStep === 3 && (
                  <div className="p-4 rounded-xl bg-rose-600 text-white space-y-2 text-xs sm:text-sm shadow-inner">
                    <div className="font-black flex items-center gap-1.5 uppercase tracking-wide">
                      <ShieldAlert className="w-5 h-5 shrink-0" />
                      <span>Confirmación final irreversible (3 de 3)</span>
                    </div>
                    <p className="leading-relaxed">
                      Al pulsar el botón rojo abajo se borrarán definitivamente las ventas de{' '}
                      <strong className="underline">{storeTxt}</strong> correspondientes a{' '}
                      <strong className="underline">{dateTxt}</strong>.
                    </p>
                    <p className="text-xs text-rose-100">
                      Si tienes dudas, pulsa Cancelar y no se modificará ningún dato.
                    </p>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (clearStep > 1) {
                      setClearStep((s) => s - 1);
                    } else {
                      setClearModalOpen(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  {clearStep > 1 ? '← Volver' : 'Cancelar'}
                </button>

                <div className="flex items-center gap-2">
                  {clearStep > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setClearModalOpen(false);
                        setClearStep(1);
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-950 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}

                  {clearStep === 1 && (
                    <button
                      type="button"
                      onClick={() => setClearStep(2)}
                      className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#0F172A] hover:bg-slate-800 text-white cursor-pointer"
                    >
                      Continuar (1 de 3) →
                    </button>
                  )}

                  {clearStep === 2 && (
                    <button
                      type="button"
                      onClick={() => setClearStep(3)}
                      className="px-4 py-2 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                    >
                      Sí, pasar a confirmación final (2 de 3) →
                    </button>
                  )}

                  {clearStep === 3 && (
                    <button
                      type="button"
                      onClick={handleExecuteClearSales}
                      className="px-4 py-2 rounded-xl text-xs font-black bg-[#E11D48] hover:bg-rose-800 text-white shadow-md cursor-pointer"
                    >
                      BORRAR DEFINITIVAMENTE (3 de 3)
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: CENTRO DE ENVÍO WHATSAPP (JEFE CLARA + CADA TIENDA PERSONALIZADA) */}
      {whatsappModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide">
                    Centro de Envío WhatsApp · {dateRangeLabel}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-300">
                    Envía en 1 clic el informe directivo Top 3 a {config.managerName || 'Clara'} y el reporte personalizado a cada tienda.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setWhatsappModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              {/* TARJETA DIRECTA PARA JEFE / CLARA */}
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-[11px] font-extrabold uppercase">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Jefe / Gerencia</span>
                    </span>
                    <span className="text-sm sm:text-base font-black text-slate-950">
                      {config.managerName || 'Clara'}
                    </span>
                    {sentWhatsAppIds.MANAGER && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                        Enviado ✓
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-emerald-700" />
                    {config.managerPhone
                      ? config.managerPhone
                      : 'Sin número guardado'}
                  </span>
                </div>

                <p className="text-xs text-slate-700">
                  Reporte directivo resumido ({activeScopeLabel}): cumplimiento, variación vs año anterior, <strong>Venta Perdida Real</strong> y los 4 bloques <strong>Top 3</strong> (mejor/menor cumplimiento, mayor decrecimiento y mayor oportunidad por indicador).
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleSendWhatsApp(
                        'MANAGER',
                        config.managerPhone,
                        buildExecutiveWhatsAppMessage(),
                        config.managerName || 'Clara'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar WhatsApp a {config.managerName || 'Clara'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        buildExecutiveWhatsAppMessage(),
                        'MANAGER',
                        `Reporte ejecutivo para ${config.managerName || 'Clara'} copiado.`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-100 text-slate-950 border border-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    {copiedKey === 'MANAGER' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        <span>¡Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar mensaje</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* LISTADO DE ENVÍO INDIVIDUAL POR TIENDA */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase text-slate-950">
                    Reporte personalizado por tienda ({sentStoresCount}/
                    {analytics.allStoresMetrics.length} enviadas)
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWhatsappModalOpen(false);
                        setActiveTab('parametros');
                      }}
                      className="text-[11px] font-bold text-[#0284C7] underline hover:text-sky-800 cursor-pointer"
                    >
                      Editar números en Parámetros
                    </button>
                    {Object.keys(sentWhatsAppIds).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSentWhatsAppIds({})}
                        className="text-[11px] font-bold text-slate-600 hover:text-rose-700 underline cursor-pointer"
                      >
                        Reiniciar marcas
                      </button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {analytics.allStoresMetrics.map((st) => {
                    const isSent = Boolean(sentWhatsAppIds[st.id]);
                    const hasPhone = Boolean(normalizeWhatsAppPhone(st.phone));
                    return (
                      <div
                        key={st.id}
                        className={`p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${
                          isSent ? 'bg-emerald-50/40' : 'bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-slate-900 text-white">
                              {st.canal}
                            </span>
                            <span className="font-extrabold text-xs sm:text-sm text-slate-950 truncate">
                              {st.name}
                            </span>
                            {isSent && (
                              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                                Enviado ✓
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-700">
                            <span>
                              Venta: <strong className="text-slate-950">{fmtMillions(st.sales, 1)}</strong>{' '}
                              ({fmtPct(st.compliance, 1)})
                            </span>
                            <span className={getSignedTextColor(st.debt)}>
                              <strong>{fmtMillions(st.debt, 1, true)}</strong>
                            </span>
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <Phone className="w-3 h-3" />
                              {hasPhone ? st.phone : 'Sin número'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                buildStoreWhatsAppMessage(st),
                                st.id,
                                `Reporte de ${st.name} copiado.`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold cursor-pointer"
                            title="Copiar mensaje de esta tienda"
                          >
                            {copiedKey === st.id ? (
                              <Check className="w-3.5 h-3.5 text-[#059669]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Copiar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleSendWhatsApp(
                                st.id,
                                st.phone,
                                buildStoreWhatsAppMessage(st),
                                st.name
                              )
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold text-white shadow-xs cursor-pointer ${
                              isSent
                                ? 'bg-teal-600 hover:bg-teal-700'
                                : 'bg-[#059669] hover:bg-emerald-700'
                            }`}
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{isSent ? 'Reenviar' : 'Enviar'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setWhatsappModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#0F172A] text-white hover:bg-slate-800 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CARGUE MASIVO DESDE EXCEL (INFORME DIARIO 2026 + MATRIZ MENSUAL) */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="bg-[#0F172A] text-white px-5 py-4 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide">
                  Cargue Masivo desde Excel · {activeMonthName} {config.year} ({daysCount} días)
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Pega tu "Informe de ventas diario.xlsx" para cargar Ventas 2026 al instante, o usa la Matriz Mensual para todo el mes.
                </p>
              </div>
              <button
                onClick={() => setBulkModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* SELECTOR DE MODO */}
            <div className="px-5 pt-3.5 pb-2 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setBulkMode('daily_report');
                  setBulkRawText('');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  bulkMode === 'daily_report'
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                1. Informe de Ventas Diario 2026 (Formato Excel)
              </button>
              <button
                type="button"
                onClick={() => {
                  setBulkMode('matrix');
                  setBulkRawText('');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  bulkMode === 'matrix'
                    ? 'bg-[#0F172A] text-white shadow-xs'
                    : 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                2. Matriz Mensual (Tiendas × Días 1 al {daysCount})
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {bulkMode === 'daily_report' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-teal-50/50 border border-teal-200 rounded-xl p-3.5">
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-extrabold text-slate-950 mb-1">
                        ¿A qué día de {activeMonthName} {config.year} corresponde el informe?
                      </label>
                      <select
                        value={bulkTargetDay}
                        onChange={(e) => setBulkTargetDay(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-white border border-teal-300 rounded-lg text-xs sm:text-sm font-extrabold text-slate-950 cursor-pointer"
                      >
                        {Array.from({ length: daysCount }, (_, i) => {
                          const d = i + 1;
                          const m = getDayMetadata(
                            d,
                            config.year,
                            config.monthNum,
                            config.holidays,
                            eventsMap
                          );
                          return (
                            <option key={d} value={d}>
                              {m.dateStr} ({m.dayType})
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="sm:col-span-8 flex flex-col gap-1.5 text-xs font-semibold text-slate-900">
                      <div className="text-[11px] font-extrabold text-teal-900 uppercase">
                        Se cargan automático: Venta 2026 + Unidades 2026 + Facturas 2026
                      </div>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bulkDailyIncludeLY}
                          onChange={(e) => setBulkDailyIncludeLY(e.target.checked)}
                          className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        <span>
                          Incluir también <strong>Año Anterior (Venta LY, Unidades LY y Facturas LY)</strong> del mismo informe
                        </span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bulkDailyIncludePpto}
                          onChange={(e) => setBulkDailyIncludePpto(e.target.checked)}
                          className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        <span>
                          Sobrescribir también <strong>Ppto del día</strong> con la columna "Ppto (Año actual)"
                        </span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">
                      Abre tu archivo "Informe de ventas diario.xlsx" → selecciona todo (`Ctrl + A`) → copia (`Ctrl + C`) → pega aquí (`Ctrl + V`):
                    </label>
                    <textarea
                      rows={6}
                      value={bulkRawText}
                      onChange={(e) => setBulkRawText(e.target.value)}
                      placeholder={`Pega aquí las filas de tu Excel (con o sin encabezado):\nFQ93 - Sogamoso - Boyacá\t17743300\t15303867\t...\nQ155 - Bogota - CC Outlet las Americas\t35791339\t45728785\t...`}
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                    />
                  </div>

                  {bulkRawText.trim().length > 0 && dailyReportPreview && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs space-y-3 ${
                        dailyReportPreview.ok
                          ? 'bg-emerald-50/70 border-emerald-200 text-slate-950'
                          : 'bg-rose-50 border-rose-200 text-[#E11D48]'
                      }`}
                    >
                      {dailyReportPreview.ok ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-extrabold text-[#059669] flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>
                                Lectura exitosa: {dailyReportPreview.matchedRows.length} tiendas reconocidas para el día{' '}
                                {String(bulkTargetDay).padStart(2, '0')}/
                                {String(config.monthNum).padStart(2, '0')}/{config.year}
                              </span>
                            </div>
                            <div className="text-[11px] font-extrabold text-slate-950">
                              Venta 2026: {fmtCOP(dailyReportPreview.totals.sales)} · Unds:{' '}
                              {fmtInt(dailyReportPreview.totals.units)} · Fact:{' '}
                              {fmtInt(dailyReportPreview.totals.tickets)}
                            </div>
                          </div>

                          <div className="overflow-x-auto max-h-48 rounded-lg border border-emerald-200 bg-white">
                            <table className="w-full text-[11px] border-collapse">
                              <thead className="sticky top-0 bg-slate-100 text-slate-950 font-extrabold border-b border-slate-200">
                                <tr>
                                  <th className="py-1.5 px-2 text-left">Tienda (App)</th>
                                  <th className="py-1.5 px-2 text-right">Venta 2026</th>
                                  <th className="py-1.5 px-2 text-right">Unds</th>
                                  <th className="py-1.5 px-2 text-right">Fact.</th>
                                  {bulkDailyIncludeLY && (
                                    <th className="py-1.5 px-2 text-right">Venta LY</th>
                                  )}
                                  {bulkDailyIncludePpto && (
                                    <th className="py-1.5 px-2 text-right">Ppto</th>
                                  )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {dailyReportPreview.matchedRows.map((row) => (
                                  <tr key={row.storeId}>
                                    <td className="py-1 px-2 font-bold text-slate-950 whitespace-nowrap">
                                      {row.storeName}
                                    </td>
                                    <td className="py-1 px-2 text-right font-extrabold text-slate-950 whitespace-nowrap">
                                      {fmtCOP(row.sales)}
                                    </td>
                                    <td className="py-1 px-2 text-right text-slate-950">
                                      {fmtInt(row.units)}
                                    </td>
                                    <td className="py-1 px-2 text-right text-slate-950">
                                      {fmtInt(row.tickets)}
                                    </td>
                                    {bulkDailyIncludeLY && (
                                      <td className="py-1 px-2 text-right text-slate-700 whitespace-nowrap">
                                        {fmtCOP(row.salesLY)}
                                      </td>
                                    )}
                                    {bulkDailyIncludePpto && (
                                      <td className="py-1 px-2 text-right text-slate-700 whitespace-nowrap">
                                        {fmtCOP(row.ppto)}
                                      </td>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {dailyReportPreview.unmatchedLabels?.length > 0 && (
                            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-[11px]">
                              <strong>No emparejadas ({dailyReportPreview.unmatchedLabels.length}):</strong>{' '}
                              {dailyReportPreview.unmatchedLabels.join(', ')}. Verifica que su código exista en Parámetros.
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="font-bold">{dailyReportPreview.error}</div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-950 mb-1">
                        ¿Qué base mensual vas a cargar para {activeMonthName} {config.year}?
                      </label>
                      <select
                        value={bulkField}
                        onChange={(e) => setBulkField(e.target.value)}
                        className="w-full px-3 py-2 bg-sky-50 border border-sky-200 rounded-lg text-xs sm:text-sm font-extrabold text-slate-950"
                      >
                        <option value="ppto">1. Presupuesto Diario del Mes ($)</option>
                        <option value="sales">2. Ventas 2026 ($)</option>
                        <option value="units">3. Unidades 2026 (#)</option>
                        <option value="tickets">4. Facturas 2026 (#)</option>
                        <option value="traffic">5. Tráfico 2026 (# · Solo Q)</option>
                        <option value="salesLY">6. Venta Año Pasado LY ($)</option>
                        <option value="unitsLY">7. Unidades Año Pasado LY (#)</option>
                        <option value="ticketsLY">8. Facturas Año Pasado LY (#)</option>
                        <option value="trafficLY">9. Tráfico Año Pasado LY (# · Solo Q)</option>
                      </select>
                    </div>

                    <div className="flex justify-start sm:justify-end">
                      <button
                        type="button"
                        onClick={handleDownloadBulkTemplate}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-950 border border-slate-300 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Descargar Plantilla Excel ({daysCount} días)</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">
                      Pega aquí las celdas copiadas desde Excel (`Ctrl + V`):
                    </label>
                    <textarea
                      rows={8}
                      value={bulkRawText}
                      onChange={(e) => setBulkRawText(e.target.value)}
                      placeholder={`Ejemplo:\nFQ043\t3.450.000\t3.820.000\t2.950.000...\nQ155\t4.600.000\t4.350.000\t3.780.000...`}
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  {bulkRawText.trim().length > 0 && bulkPreview && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs ${
                        bulkPreview.ok
                          ? 'bg-emerald-50 border-emerald-200 text-slate-950'
                          : 'bg-rose-50 border-rose-200 text-[#E11D48]'
                      }`}
                    >
                      {bulkPreview.ok ? (
                        <div className="space-y-1.5">
                          <div className="font-extrabold text-[#059669] flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              Lectura exitosa: {bulkPreview.matchedStores.length} tiendas reconocidas
                            </span>
                          </div>
                          <div className="font-semibold text-slate-950">
                            Total acumulado detectado:{' '}
                            <strong>
                              {['ppto', 'sales', 'salesLY'].includes(bulkField)
                                ? fmtCOP(bulkPreview.totalAmount)
                                : fmtInt(bulkPreview.totalAmount)}
                            </strong>
                          </div>
                          <div className="text-[11px] text-slate-700">
                            Tiendas: {bulkPreview.matchedStores.join(', ')}
                          </div>
                        </div>
                      ) : (
                        <div className="font-bold">{bulkPreview.error}</div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  bulkMode === 'daily_report'
                    ? !dailyReportPreview?.ok
                    : !bulkPreview?.ok
                }
                onClick={handleApplyBulkUpload}
                className="px-4 py-2 text-xs font-extrabold text-white bg-[#0D9488] hover:bg-teal-700 disabled:opacity-40 rounded-xl shadow-xs cursor-pointer"
              >
                {bulkMode === 'daily_report'
                  ? `Cargar Ventas del ${String(bulkTargetDay).padStart(
                      2,
                      '0'
                    )}/${String(config.monthNum).padStart(2, '0')}/${config.year}`
                  : `Aplicar a la base de ${activeMonthName} ${config.year}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          BARRA SUPERIOR LIMPIA (MES/AÑO + NUBE | CARGUE EXCEL + LIMPIAR + CARPETA)
         ====================================================================== */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6">
          <div className="py-2 flex items-center justify-between gap-2 border-b border-slate-200">
            {/* IZQUIERDA: MES/AÑO + ESTADO NUBE */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <div className="inline-flex items-center gap-1 bg-sky-50 border border-sky-200 rounded-lg px-2 py-1 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-[#0284C7] hidden sm:block" />
                <select
                  value={config.monthNum}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      monthNum: Number(e.target.value),
                    }))
                  }
                  className="bg-transparent text-xs font-extrabold text-slate-950 focus:outline-none cursor-pointer"
                  title="Cambiar mes de operación"
                >
                  {MONTHS_CATALOG.map((m) => (
                    <option key={m.num} value={m.num}>
                      {isMobile ? m.short : m.name}
                    </option>
                  ))}
                </select>
                <select
                  value={config.year}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      year: Number(e.target.value),
                    }))
                  }
                  className="bg-transparent text-xs font-extrabold text-slate-950 focus:outline-none cursor-pointer"
                  title="Cambiar año"
                >
                  {[2025, 2026, 2027, 2028].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleManualSyncClick}
                title={
                  syncError?.detail
                    ? `${syncError.short}: ${syncError.detail}`
                    : 'Conectado en tiempo real con Firebase Firestore. Clic para verificar.'
                }
                className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                  syncStatus === 'synced'
                    ? 'bg-emerald-50 text-[#059669] border-emerald-200 hover:bg-emerald-100'
                    : syncStatus === 'saving' || syncStatus === 'connecting'
                    ? 'bg-sky-50 text-slate-950 border-sky-200'
                    : 'bg-rose-50 text-[#E11D48] border-rose-200 hover:bg-rose-100'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    syncStatus === 'synced'
                      ? 'bg-[#059669]'
                      : syncStatus === 'saving' || syncStatus === 'connecting'
                      ? 'bg-[#0284C7] animate-pulse'
                      : 'bg-[#E11D48]'
                  }`}
                />
                <span className="hidden sm:inline">
                  {syncStatus === 'synced'
                    ? `Nube sincronizada${
                        lastSyncTime
                          ? ` · ${lastSyncTime.toLocaleTimeString('es-CO', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : ''
                      }`
                    : syncStatus === 'saving'
                    ? 'Guardando...'
                    : syncStatus === 'connecting'
                    ? 'Conectando...'
                    : syncError?.short || 'Sin conexión'}
                </span>
                <span className="sm:hidden">
                  {syncStatus === 'synced'
                    ? 'Nube OK'
                    : syncStatus === 'saving'
                    ? 'Guard.'
                    : syncStatus === 'connecting'
                    ? 'Conect.'
                    : 'Error'}
                </span>
                <RefreshCw className="w-3 h-3 opacity-70" />
              </button>
            </div>

            {/* DERECHA: CARGUE EXCEL + LIMPIAR BLINDADO + CARPETA DE RESPALDOS */}
            <div className="flex items-center gap-1.5 relative">
              <button
                type="button"
                onClick={() => {
                  setFilesMenuOpen(false);
                  setBulkModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#4F46E5] hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer"
                title="Cargar Ventas 2026, Presupuesto o Año Pasado desde Excel"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cargue Masivo (Excel)</span>
                <span className="sm:hidden">Excel</span>
              </button>

              <button
                type="button"
                onClick={handleOpenClearModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-rose-50 text-slate-900 hover:text-[#E11D48] border border-slate-300 transition-colors cursor-pointer"
                title="Limpiar ventas seleccionando tienda y fechas (requiere 3 confirmaciones)"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpiar</span>
              </button>

              <button
                type="button"
                onClick={() => setFilesMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  filesMenuOpen
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                }`}
                title="Carpeta de exportaciones y respaldos (CSV / JSON)"
              >
                <Folder className="w-4 h-4" />
              </button>

              {filesMenuOpen && (
                <div className="absolute right-0 top-10 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 z-50 text-xs font-bold text-slate-900">
                  <div className="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    Archivos y Respaldos
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="w-full px-3.5 py-2.5 text-left flex items-center gap-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#0F172A]" />
                    <span>Exportar sábana CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJSON}
                    className="w-full px-3.5 py-2.5 text-left flex items-center gap-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4 text-[#0284C7]" />
                    <span>Guardar respaldo JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFilesMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2.5 text-left flex items-center gap-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-slate-700" />
                    <span>Restaurar respaldo JSON</span>
                  </button>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJSON}
              className="hidden"
            />
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto pt-1.5 no-scrollbar">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'resumen', label: 'Resumen Zona', icon: FileSpreadsheet },
              { id: 'captura', label: 'Captura', icon: Table2 },
              { id: 'tiendas', label: 'Tiendas', icon: Store },
              { id: 'perdida', label: 'Venta Perdida', icon: Target },
              { id: 'parametros', label: 'Parámetros', icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setFilesMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold rounded-t-lg border-t border-x transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                      : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200/70 hover:text-slate-950'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* BANNER DE DIAGNÓSTICO FIREBASE */}
      {syncStatus === 'error' && syncError && (
        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6 mt-3">
          <div className="bg-rose-50 border border-rose-300 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2">
              <CloudOff className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold text-[#E11D48]">
                  Alerta Nube Firebase: {syncError.short}
                </div>
                <div className="text-slate-950 mt-0.5">{syncError.detail}</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {syncError.code === 'permission-denied' && (
                <button
                  type="button"
                  onClick={handleCopyFirestoreRules}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-extrabold bg-white text-slate-950 border border-rose-300 hover:bg-rose-100 cursor-pointer"
                >
                  {copiedRules ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#059669]" />
                      <span>¡Copiadas!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar reglas</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleManualSyncClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-extrabold bg-[#E11D48] text-white hover:bg-rose-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reintentar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONTENEDOR CENTRAL */}
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6 mt-3 sm:mt-4">
        {/* ====================================================================
            PESTAÑA 1: DASHBOARD EJECUTIVO
           ==================================================================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-4 sm:space-y-5">
            <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 bg-white">
              <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3">
                <h1 className="text-sm sm:text-2xl font-extrabold tracking-wide uppercase">
                  DASHBOARD EJECUTIVO · {config.zoneCode}
                  {activeStoreTitleSuffix}
                </h1>
              </div>

              <div className="bg-[#1E293B] text-slate-100 px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="font-medium tracking-wide">
                  <span className="font-bold text-white">
                    {activeMonthName} {config.year}
                  </span>{' '}
                  · Líder: <span className="font-semibold text-white">{config.leader}</span> ·
                  Rango: <span className="font-bold text-sky-300">{dateRangeLabel}</span>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="cutoff-select" className="text-xs font-semibold text-slate-200">
                    Hasta:
                  </label>
                  <select
                    id="cutoff-select"
                    value={effectiveCutoffDay}
                    onChange={(e) => handleCutoffDayChange(e.target.value)}
                    className="bg-white text-slate-950 font-bold text-xs px-2 py-1 rounded border border-slate-300 focus:outline-none cursor-pointer"
                  >
                    {Array.from({ length: daysCount }, (_, i) => {
                      const d = i + 1;
                      const meta = getDayMetadata(
                        d,
                        config.year,
                        config.monthNum,
                        config.holidays,
                        eventsMap
                      );
                      return (
                        <option key={d} value={d}>
                          {meta.dateStr} ({meta.dayType})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div
                className={`px-4 sm:px-5 py-1.5 text-[11px] sm:text-xs font-bold flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 ${
                  analytics.warnings.length === 0
                    ? 'bg-emerald-50 text-[#059669]'
                    : 'bg-rose-50 text-[#E11D48]'
                }`}
              >
                <span>
                  {analytics.warnings.length === 0
                    ? 'Controles: OK (FQ sin tráfico admitido)'
                    : `Controles: ${analytics.warnings.length} alerta(s) de captura`}
                </span>
                <span className="text-[10.5px] sm:text-[11px] font-semibold text-slate-950">
                  Vista: {startDateFormatted} al {cutoffDateFormatted}
                </span>
              </div>

              {renderScopeFilterBar()}
            </div>

            {renderActivationComparisonCard()}

            {/* BLOQUE 1 DE 6 KPI CARDS */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  PPTO RANGO
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {fmtMillions(analytics.cumPptoCutoff, 1)}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium">
                  Mes:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtMillions(analytics.monthPpto, 1)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  VENTA RANGO
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {fmtMillions(analytics.cumSalesCutoff, 1)}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium">
                  Día corte:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtMillions(analytics.cutoffRow?.sales || 0, 2)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  % CUMPLIMIENTO
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {fmtPct(analytics.cumCompliance, 1)}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium">
                  Del día:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtPct(analytics.cutoffRow?.complianceDay || 0, 1)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  DEUDA / COLCHÓN
                </div>
                <div
                  className={`text-lg sm:text-2xl font-black mt-1 ${getSignedTextColor(
                    analytics.cumDebt
                  )}`}
                >
                  {fmtMillions(analytics.cumDebt, 1, true)}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium">
                  Día:{' '}
                  <span
                    className={`font-bold ${getSignedTextColor(analytics.cutoffRow?.debtDay || 0)}`}
                  >
                    {fmtMillions(analytics.cutoffRow?.debtDay || 0, 1, true)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  VENTA PERDIDA REAL
                </div>
                <div
                  className={`text-lg sm:text-2xl font-black mt-1 ${getSignedTextColor(
                    analytics.impactAllThree
                  )}`}
                >
                  {fmtMillions(analytics.impactAllThree, 1, true)}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium truncate">
                  {analytics.hasTrafficScope
                    ? 'Neto Conv. + APF + PPF'
                    : 'Neto APF + PPF (FQ)'}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  MAYOR PALANCA
                </div>
                <div
                  className={`text-base sm:text-2xl font-black mt-1 truncate ${
                    analytics.topLosingLever ? 'text-[#E11D48]' : 'text-slate-950'
                  }`}
                >
                  {analytics.topLosingLever ? analytics.topLosingLever.name : 'En meta'}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium truncate">
                  {analytics.topLosingLever ? (
                    <strong className="text-[#E11D48]">
                      {fmtMillions(analytics.topLosingLever.impact, 1)}
                    </strong>
                  ) : (
                    'Sin pérdida'
                  )}
                </div>
              </div>
            </div>

            {/* BLOQUE 2 DE 6 KPI CARDS */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  CONVERSIÓN {canalFilter === 'ALL' && storeFilter === 'ALL' ? '(Q)' : ''}
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {analytics.hasTrafficScope ? fmtPct(analytics.cumConversion, 1) : 'N/A'}
                </div>
                <div className="text-[11px] sm:text-xs mt-1 font-semibold truncate">
                  {!analytics.hasTrafficScope ? (
                    <span className="text-slate-600">FQ sin sensor</span>
                  ) : analytics.cumTrafficCutoff > 0 && analytics.cumTicketsCutoff > 0 ? (
                    <span className={getSignedTextColor(analytics.impactConv)}>
                      {analytics.impactConv < 0 ? '▼ ' : '▲ '}
                      {fmtMillions(analytics.impactConv, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-950">
                      Meta: {fmtPct(config.targetConversion, 1)}
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  APF (ART./FACT.)
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {fmtDec(analytics.cumAPF, 2)}
                </div>
                <div className="text-[11px] sm:text-xs mt-1 font-semibold truncate">
                  {analytics.cumTicketsCutoff > 0 && analytics.cumUnitsCutoff > 0 ? (
                    <span className={getSignedTextColor(analytics.impactAPF)}>
                      {analytics.impactAPF < 0 ? '▼ ' : '▲ '}
                      {fmtMillions(analytics.impactAPF, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-950">Meta: {fmtDec(config.targetAPF, 2)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  PPF (TICKET PROM.)
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {analytics.cumTicketsCutoff > 0 ? fmtCOP(analytics.cumPPF) : '-'}
                </div>
                <div className="text-[11px] sm:text-xs mt-1 font-semibold truncate">
                  {analytics.cumTicketsCutoff > 0 && analytics.cumSalesCutoff > 0 ? (
                    <span className={getSignedTextColor(analytics.impactPPF)}>
                      {analytics.impactPPF < 0 ? '▼ ' : '▲ '}
                      {fmtMillions(analytics.impactPPF, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-950">Meta: {fmtCOP(config.targetPPF)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  PPA (PRECIO/ART.)
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {analytics.cumUnitsCutoff > 0 ? fmtCOP(analytics.cumPPA) : '-'}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium">
                  Meta:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtThousandsK(analytics.ppaTarget)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  TRÁFICO RANGO
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {analytics.hasTrafficScope
                    ? fmtInt(analytics.cumTrafficCutoff, true)
                    : 'N/A'}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium truncate">
                  {analytics.hasTrafficScope ? 'Visitas (Q)' : 'Sin sensor FQ'}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  FACTURAS RANGO
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-950 mt-1">
                  {fmtInt(analytics.cumTicketsCutoff, true)}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-950 mt-1 font-medium">
                  Unds:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtInt(analytics.cumUnitsCutoff, true)}
                  </span>
                </div>
              </div>
            </div>

            {/* EVOLUCIÓN DIARIA: CURVA SUAVE CON BOTÓN VER AVANCE */}
            <div className="space-y-2.5 sm:space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-3.5 sm:px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                EVOLUCIÓN DIARIA: PRESUPUESTO VS VENTA ({dateRangeLabel})
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm sm:text-lg font-extrabold text-slate-950">
                    Ppto vs Venta por día ($M) · {activeMonthName} {config.year}
                  </h3>
                  <ChartReplayButton
                    replay={salesReplay}
                    monthShort={activeMonthShort}
                    endDay={effectiveCutoffDay}
                  />
                </div>
                <div className="h-72 sm:h-[400px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={salesChartPlotData}
                      margin={{
                        top: isMobile ? 14 : 28,
                        right: isMobile ? 10 : 20,
                        left: isMobile ? -4 : 8,
                        bottom: 12,
                      }}
                    >
                      <defs>
                        <linearGradient id="gradPptoArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#64748B" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#94A3B8" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="gradSalesArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0D9488" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#0284C7" stopOpacity={0.03} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="dayLabel"
                        interval={isMobile && salesChartPlotData.length > 10 ? 4 : 0}
                        tick={{
                          fill: '#09090B',
                          fontSize: isMobile ? 10 : 11,
                          fontWeight: 700,
                        }}
                      />
                      <YAxis
                        domain={salesReplay.isActive ? salesYDomain : [0, 'auto']}
                        tickFormatter={(v) => `$${Math.round(v / 1_000_000)}M`}
                        tick={{
                          fill: '#09090B',
                          fontSize: isMobile ? 10 : 11,
                          fontWeight: 600,
                        }}
                        width={isMobile ? 44 : 54}
                      />
                      <Tooltip
                        formatter={(val, name) => [fmtCOP(val), name]}
                        labelFormatter={(d) => {
                          const m = getDayMetadata(
                            Number(d),
                            config.year,
                            config.monthNum,
                            config.holidays,
                            eventsMap
                          );
                          return `Día ${m.dateStr} (${m.dayType}) · ${m.event}`;
                        }}
                        contentStyle={MODERN_TOOLTIP_STYLE}
                      />
                      <Legend
                        wrapperStyle={{
                          fontSize: isMobile ? '11px' : '12px',
                          paddingTop: '8px',
                          fontWeight: 700,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="ppto"
                        name="Ppto del día"
                        stroke="#64748B"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        fill="url(#gradPptoArea)"
                        dot={false}
                        isAnimationActive={!salesReplay.isActive}
                      />
                      <Area
                        type="monotone"
                        dataKey="salesPlot"
                        name="Venta real"
                        stroke="#0D9488"
                        strokeWidth={3}
                        fill="url(#gradSalesArea)"
                        connectNulls={false}
                        isAnimationActive={!salesReplay.isActive}
                        dot={
                          isMobile
                            ? { r: 2.5, fill: '#0D9488', strokeWidth: 0 }
                            : { r: 3.5, fill: '#0D9488', strokeWidth: 2, stroke: '#fff' }
                        }
                        activeDot={{ r: 6, strokeWidth: 2, stroke: '#fff' }}
                      >
                        {!isMobile && (
                          <LabelList
                            dataKey="salesPlot"
                            position="top"
                            offset={8}
                            formatter={(v) =>
                              v && v > 0 ? `${(v / 1_000_000).toFixed(1)}` : ''
                            }
                            style={{ fill: '#0F172A', fontSize: 10, fontWeight: 800 }}
                          />
                        )}
                      </Area>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* CUMPLIMIENTO POR SEMANA Y POR ACTIVACIÓN / EVENTO */}
            <div className="space-y-2.5 sm:space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-3.5 sm:px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                CUMPLIMIENTO POR SEMANA Y POR ACTIVACIÓN / EVENTO ({dateRangeLabel})
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-950 mb-3">
                    Ppto vs Venta por semana ($M)
                  </h3>
                  <div className="h-72 sm:h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.weeklySummary}
                        margin={{ top: 24, right: 12, left: isMobile ? -6 : 4, bottom: 12 }}
                        barGap={6}
                      >
                        <defs>
                          <linearGradient id="gradWeekPpto" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#475569" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#94A3B8" stopOpacity={0.8} />
                          </linearGradient>
                          <linearGradient id="gradWeekSales" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#0284C7" stopOpacity={1} />
                            <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.85} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 9.5 : 11,
                            fontWeight: 700,
                          }}
                          interval={0}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${v.toFixed(0)}M`}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 600,
                          }}
                          width={isMobile ? 44 : 50}
                        />
                        <Tooltip
                          formatter={(val, name) => [`$${Number(val).toFixed(1)}M`, name]}
                          contentStyle={MODERN_TOOLTIP_STYLE}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px', fontWeight: 700 }} />
                        <Bar
                          dataKey="pptoM"
                          name="Ppto ($M)"
                          fill="url(#gradWeekPpto)"
                          maxBarSize={42}
                          radius={[6, 6, 0, 0]}
                        >
                          {!isMobile && (
                            <LabelList
                              dataKey="pptoM"
                              position="top"
                              offset={6}
                              formatter={(v) => (v > 0 ? `$${v}M` : '')}
                              style={{ fill: '#09090B', fontSize: 10.5, fontWeight: 700 }}
                            />
                          )}
                        </Bar>
                        <Bar
                          dataKey="salesM"
                          name="Venta ($M)"
                          fill="url(#gradWeekSales)"
                          maxBarSize={42}
                          radius={[6, 6, 0, 0]}
                        >
                          <LabelList
                            dataKey="salesM"
                            position="top"
                            offset={5}
                            formatter={(v) => (v > 0 ? `$${v}M` : '')}
                            style={{
                              fill: '#0284C7',
                              fontSize: isMobile ? 9.5 : 11,
                              fontWeight: 800,
                            }}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* PPTO VS VENTA POR ACTIVACIÓN / EVENTO ($M) — TODAS LAS ETIQUETAS Y NOMBRES LIMPIOS */}
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-950 mb-1">
                    Ppto vs Venta por activación / evento ($M)
                  </h3>
                  <div className="h-72 sm:h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.eventSummary}
                        margin={{ top: 10, right: 16, left: isMobile ? -4 : 8, bottom: 18 }}
                        barGap={10}
                        barCategoryGap="24%"
                      >
                        <defs>
                          <linearGradient id="gradEvPpto" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#475569" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#94A3B8" stopOpacity={0.8} />
                          </linearGradient>
                          <linearGradient id="gradEvSales" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#0D9488" stopOpacity={1} />
                            <stop offset="100%" stopColor="#2DD4BF" stopOpacity={0.85} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="event"
                          interval={0}
                          height={40}
                          tickLine={false}
                          tick={createEventAxisTick(isMobile)}
                        />
                        <YAxis
                          domain={[0, (dataMax) => Math.ceil((dataMax || 10) * 1.16)]}
                          tickFormatter={(v) => `$${v.toFixed(0)}M`}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 600,
                          }}
                          width={isMobile ? 44 : 52}
                        />
                        <Tooltip
                          formatter={(val, name) => [`$${Number(val).toFixed(1)}M`, name]}
                          contentStyle={MODERN_TOOLTIP_STYLE}
                        />
                        <Legend
                          verticalAlign="top"
                          align="center"
                          height={34}
                          wrapperStyle={{ fontSize: '11.5px', fontWeight: 700 }}
                        />
                        <Bar
                          dataKey="pptoM"
                          name="Ppto ($M)"
                          fill="url(#gradEvPpto)"
                          maxBarSize={44}
                          radius={[6, 6, 0, 0]}
                        >
                          <LabelList
                            dataKey="pptoM"
                            position="top"
                            offset={6}
                            formatter={(v) => (v > 0 ? `$${v}M` : '')}
                            style={{
                              fill: '#475569',
                              fontSize: isMobile ? 9.5 : 11,
                              fontWeight: 800,
                            }}
                          />
                        </Bar>
                        <Bar
                          dataKey="salesM"
                          name="Venta ($M)"
                          fill="url(#gradEvSales)"
                          maxBarSize={44}
                          radius={[6, 6, 0, 0]}
                        >
                          <LabelList
                            dataKey="salesM"
                            position="top"
                            offset={6}
                            formatter={(v) => (v > 0 ? `$${v}M` : '')}
                            style={{
                              fill: '#0D9488',
                              fontSize: isMobile ? 9.5 : 11,
                              fontWeight: 800,
                            }}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* CURVAS DE TENDENCIA DIARIA CON BOTÓN VER AVANCE */}
            <div className="space-y-3 sm:space-y-4">
              <div className="bg-slate-200/80 text-[#0F172A] px-3.5 sm:px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                COMPORTAMIENTO DIARIO DE KPIs (CURVA DE TENDENCIA)
              </div>

              <div className="grid grid-cols-1 gap-4">
                {/* 1. CONVERSIÓN (%) */}
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-950">
                        Tendencia diaria: Conversión (%)
                      </h3>
                      {!analytics.hasTrafficScope && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                          FQ sin sensor de tráfico
                        </span>
                      )}
                    </div>
                    {analytics.hasTrafficScope && (
                      <ChartReplayButton
                        replay={convReplay}
                        monthShort={activeMonthShort}
                        endDay={effectiveCutoffDay}
                      />
                    )}
                  </div>
                  <div className="h-64 sm:h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={convChartPlotData}
                        margin={{
                          top: isMobile ? 12 : 26,
                          right: isMobile ? 10 : 20,
                          left: isMobile ? -6 : 4,
                          bottom: 10,
                        }}
                      >
                        <defs>
                          <linearGradient id="gradConvArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0F172A" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#0F172A" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="day"
                          interval={isMobile && convChartPlotData.length > 10 ? 4 : 0}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 700,
                          }}
                        />
                        <YAxis
                          domain={convReplay.isActive ? convYDomain : [0, 'auto']}
                          tickFormatter={(v) => `${v}%`}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 600,
                          }}
                          width={42}
                        />
                        <Tooltip
                          formatter={(v) => [`${v}%`, 'Conversión']}
                          labelFormatter={(d) => `Día ${d} ${activeMonthShort}`}
                          contentStyle={MODERN_TOOLTIP_STYLE}
                        />
                        <Area
                          type="monotone"
                          dataKey="conv"
                          name="Conversión (%)"
                          stroke="#0F172A"
                          strokeWidth={3}
                          fill="url(#gradConvArea)"
                          connectNulls={false}
                          isAnimationActive={!convReplay.isActive}
                          dot={
                            isMobile
                              ? { r: 2.5, fill: '#0F172A' }
                              : { r: 4, fill: '#0F172A', strokeWidth: 2, stroke: '#fff' }
                          }
                          activeDot={{ r: 6, strokeWidth: 3, stroke: '#fff' }}
                        >
                          {!isMobile && (
                            <LabelList
                              dataKey="conv"
                              position="top"
                              offset={8}
                              formatter={(v) => (v !== null && v > 0 ? `${v}%` : '')}
                              style={{ fill: '#09090B', fontSize: 10.5, fontWeight: 800 }}
                            />
                          )}
                        </Area>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 2. APF */}
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-950">
                      Tendencia diaria: APF (Artículos por factura)
                    </h3>
                    <ChartReplayButton
                      replay={apfReplay}
                      monthShort={activeMonthShort}
                      endDay={effectiveCutoffDay}
                    />
                  </div>
                  <div className="h-64 sm:h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={apfChartPlotData}
                        margin={{
                          top: isMobile ? 12 : 26,
                          right: isMobile ? 10 : 20,
                          left: isMobile ? -8 : 4,
                          bottom: 10,
                        }}
                      >
                        <defs>
                          <linearGradient id="gradApfArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0284C7" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#0284C7" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="day"
                          interval={isMobile && apfChartPlotData.length > 10 ? 4 : 0}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 700,
                          }}
                        />
                        <YAxis
                          domain={apfReplay.isActive ? apfYDomain : [0, 'auto']}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 600,
                          }}
                          width={40}
                        />
                        <Tooltip
                          formatter={(v) => [v, 'APF']}
                          labelFormatter={(d) => `Día ${d} ${activeMonthShort}`}
                          contentStyle={MODERN_TOOLTIP_STYLE}
                        />
                        <Area
                          type="monotone"
                          dataKey="apf"
                          name="APF"
                          stroke="#0284C7"
                          strokeWidth={3}
                          fill="url(#gradApfArea)"
                          connectNulls={false}
                          isAnimationActive={!apfReplay.isActive}
                          dot={
                            isMobile
                              ? { r: 2.5, fill: '#0284C7' }
                              : { r: 4, fill: '#0284C7', strokeWidth: 2, stroke: '#fff' }
                          }
                          activeDot={{ r: 6, strokeWidth: 3, stroke: '#fff' }}
                        >
                          {!isMobile && (
                            <LabelList
                              dataKey="apf"
                              position="top"
                              offset={8}
                              formatter={(v) => (v !== null && v > 0 ? v : '')}
                              style={{ fill: '#09090B', fontSize: 10.5, fontWeight: 800 }}
                            />
                          )}
                        </Area>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 3. PPF */}
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-950">
                      Tendencia diaria: PPF (Promedio por factura $)
                    </h3>
                    <ChartReplayButton
                      replay={ppfReplay}
                      monthShort={activeMonthShort}
                      endDay={effectiveCutoffDay}
                    />
                  </div>
                  <div className="h-64 sm:h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={ppfChartPlotData}
                        margin={{
                          top: isMobile ? 12 : 26,
                          right: isMobile ? 10 : 20,
                          left: isMobile ? -2 : 8,
                          bottom: 10,
                        }}
                      >
                        <defs>
                          <linearGradient id="gradPpfArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="day"
                          interval={isMobile && ppfChartPlotData.length > 10 ? 4 : 0}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 700,
                          }}
                        />
                        <YAxis
                          domain={ppfReplay.isActive ? ppfYDomain : [0, 'auto']}
                          tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 600,
                          }}
                          width={isMobile ? 48 : 54}
                        />
                        <Tooltip
                          formatter={(v) => [fmtCOP(v), 'PPF']}
                          labelFormatter={(d) => `Día ${d} ${activeMonthShort}`}
                          contentStyle={MODERN_TOOLTIP_STYLE}
                        />
                        <Area
                          type="monotone"
                          dataKey="ppf"
                          name="PPF ($)"
                          stroke="#4F46E5"
                          strokeWidth={3}
                          fill="url(#gradPpfArea)"
                          connectNulls={false}
                          isAnimationActive={!ppfReplay.isActive}
                          dot={
                            isMobile
                              ? { r: 2.5, fill: '#4F46E5' }
                              : { r: 4, fill: '#4F46E5', strokeWidth: 2, stroke: '#fff' }
                          }
                          activeDot={{ r: 6, strokeWidth: 3, stroke: '#fff' }}
                        >
                          {!isMobile && (
                            <LabelList
                              dataKey="ppf"
                              position="top"
                              offset={8}
                              formatter={(v) =>
                                v !== null && v > 0 ? `$${Math.round(v / 1000)}k` : ''
                              }
                              style={{ fill: '#09090B', fontSize: 10.5, fontWeight: 800 }}
                            />
                          )}
                        </Area>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* VENTA PERDIDA REAL POR PALANCA Y SEMÁFORO */}
            <div className="space-y-2.5 sm:space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-3.5 sm:px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                VENTA PERDIDA REAL POR PALANCA Y SEMÁFORO DE ZONA
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-950 mb-3">
                    Venta perdida (−) / a favor (+) por palanca ($M)
                  </h3>
                  <div className="h-72 w-full">
                    {(() => {
                      const leverBars = [
                        {
                          name: 'Neto',
                          val: Number((analytics.impactAllThree / 1_000_000).toFixed(2)),
                        },
                        {
                          name: 'PPF',
                          val: Number((analytics.impactPPF / 1_000_000).toFixed(2)),
                        },
                        {
                          name: 'APF',
                          val: Number((analytics.impactAPF / 1_000_000).toFixed(2)),
                        },
                        {
                          name: analytics.hasTrafficScope ? 'Conv. (Q)' : 'Conv. N/A',
                          val: Number((analytics.impactConv / 1_000_000).toFixed(2)),
                        },
                      ];
                      const domainX = getSignedDomain(
                        leverBars.map((b) => b.val),
                        4
                      );
                      return (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            layout="vertical"
                            data={leverBars}
                            margin={{ top: 10, right: 16, left: 6, bottom: 10 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                            <XAxis
                              type="number"
                              domain={domainX}
                              tickFormatter={(v) => `${v}M`}
                              tick={{ fill: '#09090B', fontSize: 10.5, fontWeight: 600 }}
                            />
                            <YAxis
                              type="category"
                              dataKey="name"
                              tick={{
                                fontSize: isMobile ? 10.5 : 11.5,
                                fontWeight: 700,
                                fill: '#09090B',
                              }}
                              width={isMobile ? 74 : 88}
                            />
                            <ReferenceLine x={0} stroke="#09090B" />
                            <Tooltip
                              formatter={(v) => [`$${Number(v).toFixed(2)}M`, 'Impacto ($M)']}
                              contentStyle={MODERN_TOOLTIP_STYLE}
                            />
                            <Bar dataKey="val" barSize={24} radius={[4, 4, 4, 4]}>
                              <LabelList
                                dataKey="val"
                                content={createSignedBarLabelRenderer('M', 1, isMobile)}
                              />
                              {leverBars.map((b, idx) => (
                                <Cell
                                  key={idx}
                                  fill={
                                    b.val < -0.01
                                      ? '#E11D48'
                                      : b.val > 0.01
                                      ? '#059669'
                                      : '#09090B'
                                  }
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      );
                    })()}
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0F172A] text-white">
                          <SortTh
                            label="Indicador"
                            sortKey="name"
                            sortCfg={semaforoSort.sortCfg}
                            onSort={semaforoSort.toggleSort}
                            align="left"
                            className="hover:bg-slate-800"
                          />
                          <SortTh
                            label="Venta perdida / A favor"
                            sortKey="impact"
                            sortCfg={semaforoSort.sortCfg}
                            onSort={semaforoSort.toggleSort}
                            align="right"
                            className="hover:bg-slate-800"
                          />
                          <th className="py-2.5 px-3 text-center font-bold">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {semaforoSort.sortedRows.map((lev) => (
                          <tr key={lev.key}>
                            <td className="py-2.5 px-3 font-bold text-slate-950">{lev.name}</td>
                            <td
                              className={`py-2.5 px-3 text-right font-extrabold ${
                                lev.status.tone === 'neutral'
                                  ? 'text-slate-950'
                                  : getSignedTextColor(lev.impact)
                              }`}
                            >
                              {lev.status.tone === 'neutral'
                                ? '-'
                                : fmtMillions(lev.impact, 2, true)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-extrabold tracking-wide ${
                                  lev.status.tone === 'red'
                                    ? 'bg-rose-50 text-[#E11D48] border border-rose-200'
                                    : lev.status.tone === 'green'
                                    ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                                    : 'bg-slate-100 text-slate-950 border border-slate-300'
                                }`}
                              >
                                {lev.status.label}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-950">
                    {analytics.topLosingLever ? (
                      <span>
                        Foco:{' '}
                        <span className="text-[#E11D48]">{analytics.topLosingLever.name}</span>{' '}
                        concentra la mayor venta perdida (
                        <span className="text-[#E11D48]">
                          {fmtMillions(analytics.topLosingLever.impact, 1)}
                        </span>
                        ).
                      </span>
                    ) : (
                      <span className="text-[#059669]">
                        Foco: ningún indicador pierde venta por ahora (todos en meta).
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-slate-950">
                    <span>Detalle diario y efecto PPA:</span>
                    <button
                      onClick={() => setActiveTab('perdida')}
                      className="text-[#0284C7] font-bold underline hover:text-sky-800 cursor-pointer"
                    >
                      hoja Venta Perdida →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ESTE AÑO VS AÑO PASADO */}
            <div className="space-y-2.5 sm:space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-3.5 sm:px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                ESTE AÑO VS AÑO PASADO ({dateRangeLabel} · {activeScopeLabel})
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    VENTA VS LY
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black mt-1 ${getSignedTextColor(
                      analytics.varSalesYoY
                    )}`}
                  >
                    {fmtPct(analytics.varSalesYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1 truncate">
                    {fmtMillions(analytics.cumSalesCutoff, 1)} vs{' '}
                    {fmtMillions(analytics.lySalesCutoff, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    FACTURAS VS LY
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black mt-1 ${getSignedTextColor(
                      analytics.varTicketsYoY
                    )}`}
                  >
                    {fmtPct(analytics.varTicketsYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1 truncate">
                    {fmtInt(analytics.cumTicketsCutoff, true)} vs{' '}
                    {fmtInt(analytics.lyTicketsCutoff, true)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    TRÁFICO VS LY
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black mt-1 ${
                      analytics.hasTrafficScope
                        ? getSignedTextColor(analytics.varTrafficYoY)
                        : 'text-slate-600'
                    }`}
                  >
                    {analytics.hasTrafficScope
                      ? fmtPct(analytics.varTrafficYoY, 1, true)
                      : 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1 truncate">
                    {analytics.hasTrafficScope
                      ? `${fmtInt(analytics.cumTrafficCutoff, true)} vs ${fmtInt(
                          analytics.lyTrafficCutoff,
                          true
                        )}`
                      : 'FQ sin sensor'}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    CONVERSIÓN VS LY
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black mt-1 ${
                      analytics.hasTrafficScope
                        ? getSignedTextColor(analytics.varConvPP)
                        : 'text-slate-600'
                    }`}
                  >
                    {analytics.hasTrafficScope
                      ? `${analytics.varConvPP > 0 ? '+' : ''}${fmtDec(
                          analytics.varConvPP,
                          1
                        )} pp`
                      : 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1 truncate">
                    {analytics.hasTrafficScope
                      ? `${fmtPct(analytics.cumConversion, 1)} vs ${fmtPct(
                          analytics.lyConvCutoff,
                          1
                        )}`
                      : 'FQ sin sensor'}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    PPF VS LY
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black mt-1 ${getSignedTextColor(
                      analytics.varPPFYoY
                    )}`}
                  >
                    {fmtPct(analytics.varPPFYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1 truncate">
                    {fmtThousandsK(analytics.cumPPF)} vs {fmtThousandsK(analytics.lyPPFCutoff)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    APF VS LY
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-black mt-1 ${getSignedTextColor(
                      analytics.varAPFYoY
                    )}`}
                  >
                    {fmtPct(analytics.varAPFYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1 truncate">
                    {fmtDec(analytics.cumAPF, 2)} vs {fmtDec(analytics.lyAPFCutoff, 2)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-950">
                      Venta diaria: este año vs año pasado ($)
                    </h3>
                    <ChartReplayButton
                      replay={yoyReplay}
                      monthShort={activeMonthShort}
                      endDay={effectiveCutoffDay}
                    />
                  </div>
                  <div className="h-72 sm:h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={yoyChartPlotData}
                        margin={{ top: 14, right: 12, left: isMobile ? -4 : 8, bottom: 12 }}
                      >
                        <defs>
                          <linearGradient id="gradYoYCur" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0F172A" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#0F172A" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="gradYoYLY" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#94A3B8" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#94A3B8" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="dayLabel"
                          interval={isMobile && yoyChartPlotData.length > 10 ? 4 : 1}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 700,
                          }}
                        />
                        <YAxis
                          domain={yoyReplay.isActive ? yoyYDomain : [0, 'auto']}
                          tickFormatter={(v) => `$${Math.round(v / 1_000_000)}M`}
                          tick={{
                            fill: '#09090B',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 600,
                          }}
                          width={isMobile ? 44 : 50}
                        />
                        <Tooltip
                          formatter={(v, n) => [fmtCOP(v), n]}
                          labelFormatter={(d) => `Día ${d} ${activeMonthShort}`}
                          contentStyle={MODERN_TOOLTIP_STYLE}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                        <Area
                          type="monotone"
                          dataKey="salesLYPlot"
                          name="Venta LY"
                          stroke="#94A3B8"
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          fill="url(#gradYoYLY)"
                          connectNulls={false}
                          dot={false}
                          isAnimationActive={!yoyReplay.isActive}
                        />
                        <Area
                          type="monotone"
                          dataKey="salesPlot"
                          name="Venta Actual"
                          stroke="#0F172A"
                          strokeWidth={2.8}
                          fill="url(#gradYoYCur)"
                          connectNulls={false}
                          isAnimationActive={!yoyReplay.isActive}
                          dot={isMobile ? false : { r: 3, fill: '#0F172A' }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-950 mb-3">
                    Variación % vs año pasado por indicador
                  </h3>
                  <div className="h-72 sm:h-80 w-full">
                    {(() => {
                      const yoyData = [
                        { name: 'PPA', val: Number(analytics.varPPAYoY.toFixed(1)) },
                        { name: 'PPF', val: Number(analytics.varPPFYoY.toFixed(1)) },
                        { name: 'APF', val: Number(analytics.varAPFYoY.toFixed(1)) },
                        ...(analytics.hasTrafficScope
                          ? [
                              {
                                name: 'Conversión',
                                val: Number(analytics.varConvPP.toFixed(1)),
                              },
                              {
                                name: 'Tráfico',
                                val: Number(analytics.varTrafficYoY.toFixed(1)),
                              },
                            ]
                          : []),
                        { name: 'Facturas', val: Number(analytics.varTicketsYoY.toFixed(1)) },
                        { name: 'Unidades', val: Number(analytics.varUnitsYoY.toFixed(1)) },
                        { name: 'Venta', val: Number(analytics.varSalesYoY.toFixed(1)) },
                      ];
                      const yoyDomain = getSignedDomain(
                        yoyData.map((d) => d.val),
                        20
                      );
                      return (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            layout="vertical"
                            data={yoyData}
                            margin={{ top: 10, right: 16, left: 4, bottom: 10 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#E2E8F0"
                              horizontal={false}
                            />
                            <XAxis
                              type="number"
                              domain={yoyDomain}
                              tickFormatter={(v) => `${v}%`}
                              tick={{ fill: '#09090B', fontSize: 10, fontWeight: 600 }}
                            />
                            <YAxis
                              type="category"
                              dataKey="name"
                              tick={{
                                fontSize: isMobile ? 10.5 : 11.5,
                                fontWeight: 700,
                                fill: '#09090B',
                              }}
                              width={isMobile ? 74 : 84}
                            />
                            <ReferenceLine x={0} stroke="#09090B" />
                            <Tooltip
                              formatter={(v) => [`${v}%`, 'Var. %']}
                              contentStyle={MODERN_TOOLTIP_STYLE}
                            />
                            <Bar dataKey="val" name="Var. %" barSize={18} radius={[4, 4, 4, 4]}>
                              <LabelList
                                dataKey="val"
                                content={createSignedBarLabelRenderer('%', 1, isMobile)}
                              />
                              {yoyData.map((item, idx) => (
                                <Cell
                                  key={idx}
                                  fill={
                                    item.val < -0.01
                                      ? '#E11D48'
                                      : item.val > 0.01
                                      ? '#059669'
                                      : '#09090B'
                                  }
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>

            {/* DESEMPEÑO POR TIENDA + RANKING CON MODO CARRERA */}
            <div className="space-y-3 sm:space-y-4">
              <div className="bg-slate-200/80 text-[#0F172A] px-3.5 sm:px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                DESEMPEÑO POR TIENDA · {activeCanalTitle} ({dateRangeLabel})
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MEJOR VENTA
                  </div>
                  <div className="text-xs sm:text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestSalesStore ? analytics.bestSalesStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    {fmtMillions(analytics.bestSalesStore?.sales || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MEJOR CUMPL.
                  </div>
                  <div className="text-xs sm:text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestCompStore ? analytics.bestCompStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    {fmtPct(analytics.bestCompStore?.compliance || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MAYOR CONV. (Q)
                  </div>
                  <div className="text-xs sm:text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestConvStore ? analytics.bestConvStore.name : 'N/A (FQ)'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    {analytics.bestConvStore
                      ? fmtPct(analytics.bestConvStore.conversion, 1)
                      : 'Sin sensor'}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MAYOR PPF
                  </div>
                  <div className="text-xs sm:text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestPPFStore ? analytics.bestPPFStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    {fmtCOP(analytics.bestPPFStore?.ppf || 0)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    CON VENTA
                  </div>
                  <div className="text-lg sm:text-xl font-black text-slate-950 mt-1">
                    {analytics.storesWithSales.length}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    de {visibleStores.length} tiendas
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    PROM. / TIENDA
                  </div>
                  <div className="text-lg sm:text-xl font-black text-slate-950 mt-1">
                    {fmtMillions(analytics.avgSalesPerStore, 1)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">En rango</div>
                </div>
              </div>

              {/* PPTO VS VENTA POR TIENDA ($M) — TODAS LAS ETIQUETAS Y NOMBRES EN 2 LÍNEAS LIMPIAS */}
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-950 mb-1">
                  Ppto vs Venta por tienda ($M)
                </h3>
                <div className="h-80 sm:h-[430px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.storesList.map((s) => ({
                        name: s.name,
                        pptoM: Number((s.ppto / 1_000_000).toFixed(1)),
                        salesM: Number((s.sales / 1_000_000).toFixed(1)),
                      }))}
                      margin={{
                        top: 10,
                        right: 16,
                        left: isMobile ? -4 : 10,
                        bottom: isMobile ? 16 : 12,
                      }}
                      barGap={4}
                      barCategoryGap="16%"
                    >
                      <defs>
                        <linearGradient id="gradStorePpto" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#475569" stopOpacity={0.95} />
                          <stop offset="100%" stopColor="#94A3B8" stopOpacity={0.8} />
                        </linearGradient>
                        <linearGradient id="gradStoreSales" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0284C7" stopOpacity={1} />
                          <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.85} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="name"
                        interval={0}
                        height={isMobile ? 48 : 44}
                        tickLine={false}
                        tick={createStoreAxisTick(isMobile)}
                      />
                      <YAxis
                        domain={[0, (dataMax) => Math.ceil((dataMax || 10) * 1.15)]}
                        tickFormatter={(v) => `$${v}M`}
                        tick={{
                          fontSize: isMobile ? 10 : 11,
                          fill: '#09090B',
                          fontWeight: 600,
                        }}
                        width={isMobile ? 44 : 52}
                      />
                      <Tooltip
                        formatter={(v, n) => [`$${Number(v).toFixed(1)}M`, n]}
                        contentStyle={MODERN_TOOLTIP_STYLE}
                      />
                      <Legend
                        verticalAlign="top"
                        align="center"
                        height={34}
                        wrapperStyle={{ fontSize: '11.5px', fontWeight: 700 }}
                      />
                      <Bar
                        dataKey="pptoM"
                        name="Ppto rango ($M)"
                        fill="url(#gradStorePpto)"
                        maxBarSize={32}
                        radius={[6, 6, 0, 0]}
                      >
                        <LabelList
                          dataKey="pptoM"
                          position="top"
                          offset={5}
                          formatter={(v) =>
                            v > 0 ? (isMobile ? `${Math.round(v)}` : `$${v}M`) : ''
                          }
                          style={{
                            fill: '#475569',
                            fontSize: isMobile ? 8 : 9.5,
                            fontWeight: 700,
                          }}
                        />
                      </Bar>
                      <Bar
                        dataKey="salesM"
                        name="Venta rango ($M)"
                        fill="url(#gradStoreSales)"
                        maxBarSize={32}
                        radius={[6, 6, 0, 0]}
                      >
                        <LabelList
                          dataKey="salesM"
                          position="top"
                          offset={5}
                          formatter={(v) =>
                            v > 0 ? (isMobile ? `${Math.round(v)}` : `$${v}M`) : ''
                          }
                          style={{
                            fill: '#0284C7',
                            fontSize: isMobile ? 8 : 9.5,
                            fontWeight: 800,
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-950">
                      Ranking de tiendas por indicador
                    </h3>
                    <ChartReplayButton
                      replay={rankingReplay}
                      monthShort={activeMonthShort}
                      endDay={effectiveCutoffDay}
                      label="Ver carrera"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-950">Indicador ►</span>
                    <div className="bg-sky-50 border border-sky-200 rounded-lg px-2.5 py-1">
                      <select
                        value={rankingIndicator}
                        onChange={(e) => setRankingIndicator(e.target.value)}
                        className="bg-transparent text-xs sm:text-sm font-extrabold text-slate-950 focus:outline-none cursor-pointer"
                      >
                        <option value="sales">Venta ($M)</option>
                        <option value="compliance">% cumplimiento</option>
                        <option value="varSalesYoY">Crec. vs Año Pasado (%)</option>
                        <option value="conversion">Conversión (% · Solo Q)</option>
                        <option value="apf">APF</option>
                        <option value="ppf">PPF ($k)</option>
                        <option value="ppa">PPA ($k)</option>
                        <option value="debt">Deuda / Colchón ($M)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="h-[420px] sm:h-[460px] w-full">
                  {(() => {
                    const {
                      rows: rankingData,
                      domain: rankDomain,
                      isSignedMetric,
                    } = computeRankingReplayData({
                      visibleStores,
                      recordsStores: records.stores,
                      config,
                      dailyAll: analytics.dailyAll,
                      startDay: effectiveStartDay,
                      activeEndDay: rankingReplay.activeEndDay,
                      fullEndDay: effectiveCutoffDay,
                      rankingIndicator,
                      isMobile,
                      isReplayActive: rankingReplay.isActive,
                    });

                    return (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          layout="vertical"
                          data={rankingData}
                          margin={{
                            top: 8,
                            right: isSignedMetric ? 18 : 48,
                            left: 4,
                            bottom: 8,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#E2E8F0"
                            horizontal={false}
                          />
                          <XAxis
                            type="number"
                            domain={rankDomain}
                            tick={{ fontSize: 10.5, fill: '#09090B', fontWeight: 600 }}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={isMobile ? 92 : 175}
                            interval={0}
                            tick={{
                              fontSize: isMobile ? 10 : 11,
                              fontWeight: 700,
                              fill: '#09090B',
                            }}
                          />
                          {isSignedMetric && <ReferenceLine x={0} stroke="#09090B" />}
                          <Tooltip contentStyle={MODERN_TOOLTIP_STYLE} />
                          <Bar
                            dataKey="valor"
                            name={`Valor · ${rankingIndicator.toUpperCase()}`}
                            barSize={18}
                            radius={[4, 4, 4, 4]}
                            animationDuration={rankingReplay.isActive ? 700 : 500}
                          >
                            {isSignedMetric ? (
                              <LabelList
                                dataKey="valor"
                                content={createSignedBarLabelRenderer(
                                  rankingIndicator === 'debt' ? 'M' : '%',
                                  1,
                                  isMobile
                                )}
                              />
                            ) : (
                              <LabelList
                                dataKey="valor"
                                position="right"
                                offset={6}
                                style={{
                                  fill: '#09090B',
                                  fontSize: isMobile ? 10 : 11,
                                  fontWeight: 800,
                                }}
                              />
                            )}
                            {rankingData.map((row, idx) => (
                              <Cell
                                key={row.id || idx}
                                fill={
                                  isSignedMetric
                                    ? row.valor < 0
                                      ? '#E11D48'
                                      : row.valor > 0
                                      ? '#059669'
                                      : '#09090B'
                                    : '#0F172A'
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 2: RESUMEN ZONA (RESÚMENES AL RANGO DESDE — HASTA)
           ==================================================================== */}
        {activeTab === 'resumen' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs">
              <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold uppercase">
                    RESUMEN ZONA · {activeMonthName} {config.year}
                    {activeStoreTitleSuffix}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-200">
                    Rango: {dateRangeLabel} · Vista: {activeScopeLabel} ·{' '}
                    {getActivationFilterLabel()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-200">Hasta:</span>
                  <select
                    value={effectiveCutoffDay}
                    onChange={(e) => handleCutoffDayChange(e.target.value)}
                    className="bg-white text-slate-950 font-bold text-xs px-2.5 py-1 rounded cursor-pointer"
                  >
                    {Array.from({ length: daysCount }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Día {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {renderScopeFilterBar()}
            </div>

            {renderActivationComparisonCard()}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  CORTE Y ACUMULADO ({dateRangeLabel} · {activeScopeLabel})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <tbody className="divide-y divide-slate-200">
                      {[
                        { label: 'Ppto total del mes ($)', val: fmtCOP(analytics.monthPpto), cls: 'text-slate-950' },
                        { label: `Ppto rango (${dateRangeLabel}) ($)`, val: fmtCOP(analytics.cumPptoCutoff), cls: 'text-slate-950' },
                        { label: `Venta rango (${dateRangeLabel}) ($)`, val: fmtCOP(analytics.cumSalesCutoff), cls: 'text-slate-950' },
                        { label: '% Cumplimiento en rango', val: fmtPct(analytics.cumCompliance, 1), cls: 'text-slate-950' },
                        {
                          label: 'Deuda (−) / Colchón (+) en rango ($)',
                          val: fmtCOP(analytics.cumDebt),
                          cls: getSignedTextColor(analytics.cumDebt),
                        },
                        { label: 'Ppto del día final ($)', val: fmtCOP(analytics.cutoffRow?.ppto || 0), cls: 'text-slate-950' },
                        { label: 'Venta del día final ($)', val: fmtCOP(analytics.cutoffRow?.sales || 0), cls: 'text-slate-950' },
                        { label: 'Unidades en rango', val: fmtInt(analytics.cumUnitsCutoff), cls: 'text-slate-950' },
                        { label: 'Facturas en rango', val: fmtInt(analytics.cumTicketsCutoff), cls: 'text-slate-950' },
                        {
                          label: 'Tráfico en rango',
                          val: analytics.hasTrafficScope
                            ? fmtInt(analytics.cumTrafficCutoff)
                            : 'N/A (FQ sin sensor)',
                          cls: 'text-slate-950',
                        },
                        {
                          label: 'Conversión (%)',
                          val: analytics.hasTrafficScope
                            ? fmtPct(analytics.cumConversion, 2)
                            : 'N/A (FQ sin sensor)',
                          cls: 'text-slate-950',
                        },
                        { label: 'APF (Artículos por factura)', val: fmtDec(analytics.cumAPF, 2), cls: 'text-slate-950' },
                        { label: 'PPF (Promedio por factura)', val: fmtCOP(analytics.cumPPF), cls: 'text-slate-950' },
                        { label: 'PPA (Precio por artículo)', val: fmtCOP(analytics.cumPPA), cls: 'text-slate-950' },
                        {
                          label: 'Venta perdida (−) / A favor (+) (Neto Palancas)',
                          val: fmtCOP(analytics.impactAllThree),
                          cls: getSignedTextColor(analytics.impactAllThree),
                        },
                      ].map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 sm:px-4 font-semibold text-slate-950">{row.label}</td>
                          <td className={`py-2 px-3 sm:px-4 text-right font-extrabold whitespace-nowrap ${row.cls}`}>
                            {row.val}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  ESTE AÑO VS AÑO PASADO ({dateRangeLabel})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-xs font-bold text-slate-950 border-b border-slate-200">
                        <th className="py-2 px-3 sm:px-4 text-left">Indicador</th>
                        <th className="py-2 px-2.5 text-right">Este Año</th>
                        <th className="py-2 px-2.5 text-right">Año Pasado</th>
                        <th className="py-2 px-3 sm:px-4 text-right">Var.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">Venta ($)</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(analytics.cumSalesCutoff)}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950 whitespace-nowrap">{fmtCOP(analytics.lySalesCutoff)}</td>
                        <td className={`py-2.5 px-3 sm:px-4 text-right font-extrabold whitespace-nowrap ${getSignedTextColor(analytics.varSalesYoY)}`}>{fmtPct(analytics.varSalesYoY, 1, true)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">Unidades (#)</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950">{fmtInt(analytics.cumUnitsCutoff)}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950">{fmtInt(analytics.lyUnitsCutoff)}</td>
                        <td className={`py-2.5 px-3 sm:px-4 text-right font-extrabold ${getSignedTextColor(analytics.varUnitsYoY)}`}>{fmtPct(analytics.varUnitsYoY, 1, true)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">Facturas (#)</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950">{fmtInt(analytics.cumTicketsCutoff)}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950">{fmtInt(analytics.lyTicketsCutoff)}</td>
                        <td className={`py-2.5 px-3 sm:px-4 text-right font-extrabold ${getSignedTextColor(analytics.varTicketsYoY)}`}>{fmtPct(analytics.varTicketsYoY, 1, true)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">Tráfico (#)</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950">
                          {analytics.hasTrafficScope ? fmtInt(analytics.cumTrafficCutoff) : 'N/A'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950">
                          {analytics.hasTrafficScope ? fmtInt(analytics.lyTrafficCutoff) : 'N/A'}
                        </td>
                        <td
                          className={`py-2.5 px-3 sm:px-4 text-right font-extrabold ${
                            analytics.hasTrafficScope
                              ? getSignedTextColor(analytics.varTrafficYoY)
                              : 'text-slate-600'
                          }`}
                        >
                          {analytics.hasTrafficScope ? fmtPct(analytics.varTrafficYoY, 1, true) : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">Conversión (%)</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950">
                          {analytics.hasTrafficScope ? fmtPct(analytics.cumConversion, 1) : 'N/A'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950">
                          {analytics.hasTrafficScope ? fmtPct(analytics.lyConvCutoff, 1) : 'N/A'}
                        </td>
                        <td
                          className={`py-2.5 px-3 sm:px-4 text-right font-extrabold whitespace-nowrap ${
                            analytics.hasTrafficScope
                              ? getSignedTextColor(analytics.varConvPP)
                              : 'text-slate-600'
                          }`}
                        >
                          {analytics.hasTrafficScope
                            ? `${analytics.varConvPP > 0 ? '+' : ''}${fmtDec(analytics.varConvPP, 1)} pp`
                            : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">APF</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950">{fmtDec(analytics.cumAPF, 2)}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950">{fmtDec(analytics.lyAPFCutoff, 2)}</td>
                        <td className={`py-2.5 px-3 sm:px-4 text-right font-extrabold ${getSignedTextColor(analytics.varAPFYoY)}`}>{fmtPct(analytics.varAPFYoY, 1, true)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">PPF ($)</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(analytics.cumPPF)}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950 whitespace-nowrap">{fmtCOP(analytics.lyPPFCutoff)}</td>
                        <td className={`py-2.5 px-3 sm:px-4 text-right font-extrabold ${getSignedTextColor(analytics.varPPFYoY)}`}>{fmtPct(analytics.varPPFYoY, 1, true)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 sm:px-4 font-semibold text-slate-950">PPA ($)</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(analytics.cumPPA)}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-950 whitespace-nowrap">{fmtCOP(analytics.lyPPACutoff)}</td>
                        <td className={`py-2.5 px-3 sm:px-4 text-right font-extrabold ${getSignedTextColor(analytics.varPPAYoY)}`}>{fmtPct(analytics.varPPAYoY, 1, true)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase flex justify-between">
                  <span>RESUMEN POR SEMANA ({dateRangeLabel})</span>
                  <span className="text-[11px] font-normal text-sky-300 hidden sm:inline">Cierre en domingo</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-950 font-bold border-b border-slate-200">
                        <SortTh label="Semana" sortKey="label" sortCfg={weeklySort.sortCfg} onSort={weeklySort.toggleSort} align="left" />
                        <SortTh label="Ppto ($)" sortKey="ppto" sortCfg={weeklySort.sortCfg} onSort={weeklySort.toggleSort} />
                        <SortTh label="Venta ($)" sortKey="sales" sortCfg={weeklySort.sortCfg} onSort={weeklySort.toggleSort} />
                        <SortTh label="% Cumpl." sortKey="compliance" sortCfg={weeklySort.sortCfg} onSort={weeklySort.toggleSort} />
                        <SortTh label="Deuda/Colchón" sortKey="debt" sortCfg={weeklySort.sortCfg} onSort={weeklySort.toggleSort} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {weeklySort.sortedRows.map((w) => (
                        <tr key={w.week} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-bold text-slate-950 whitespace-nowrap">{w.label}</td>
                          <td className="py-2 px-3 text-right text-slate-950 whitespace-nowrap">{fmtCOP(w.ppto)}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(w.sales)}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-950">{fmtPct(w.compliance, 1)}</td>
                          <td className={`py-2 px-3 text-right font-bold whitespace-nowrap ${getSignedTextColor(w.debt)}`}>
                            {fmtCOP(w.debt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase flex justify-between">
                  <span>RESUMEN POR ACTIVACIÓN / EVENTO ({dateRangeLabel})</span>
                  <span className="text-[11px] font-normal text-sky-300 hidden sm:inline">Clic para ordenar</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-950 font-bold border-b border-slate-200">
                        <SortTh label="Activación / Evento" sortKey="event" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} align="left" />
                        <SortTh label="Días" sortKey="daysCount" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} align="center" />
                        <SortTh label="Ppto ($)" sortKey="ppto" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} />
                        <SortTh label="Venta ($)" sortKey="sales" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} />
                        <SortTh label="% Cumpl." sortKey="compliance" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {eventSort.sortedRows.map((ev, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-semibold text-slate-950 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              {ev.isActivation && (
                                <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-900 text-[10px] font-extrabold">
                                  ACT
                                </span>
                              )}
                              <span>{ev.event}</span>
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center text-slate-950">{ev.daysCount}</td>
                          <td className="py-2 px-3 text-right text-slate-950 whitespace-nowrap">{fmtCOP(ev.ppto)}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(ev.sales)}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-950 whitespace-nowrap">
                            {fmtPct(ev.compliance, 1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase">
                  RESUMEN POR QUINCENA ({dateRangeLabel})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-950 font-bold border-b border-slate-200">
                        <SortTh label="Quincena" sortKey="label" sortCfg={quincenaSort.sortCfg} onSort={quincenaSort.toggleSort} align="left" />
                        <SortTh label="Ppto ($)" sortKey="ppto" sortCfg={quincenaSort.sortCfg} onSort={quincenaSort.toggleSort} />
                        <SortTh label="Venta ($)" sortKey="sales" sortCfg={quincenaSort.sortCfg} onSort={quincenaSort.toggleSort} />
                        <SortTh label="% Cumpl." sortKey="compliance" sortCfg={quincenaSort.sortCfg} onSort={quincenaSort.toggleSort} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {quincenaSort.sortedRows.map((q, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-bold text-slate-950 whitespace-nowrap">{q.label}</td>
                          <td className="py-2.5 px-3 text-right text-slate-950 whitespace-nowrap">{fmtCOP(q.ppto)}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(q.sales)}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtPct(q.compliance, 1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase flex justify-between">
                  <span>RESUMEN POR DÍA DE LA SEMANA ({dateRangeLabel})</span>
                  <span className="text-[11px] font-normal text-sky-300 hidden sm:inline">Festivos Colombia</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-950 font-bold border-b border-slate-200">
                        <SortTh label="Día de la semana" sortKey="dayType" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} align="left" />
                        <SortTh label="Días" sortKey="count" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} align="center" />
                        <SortTh label="Ppto ($)" sortKey="ppto" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} />
                        <SortTh label="Venta ($)" sortKey="sales" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} />
                        <SortTh label="% Cumpl." sortKey="compliance" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {dayTypeSort.sortedRows.map((dt, i) => (
                        <tr
                          key={i}
                          className={`hover:bg-slate-50 ${
                            dt.isHoliday ? 'bg-amber-50/60' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 font-bold text-slate-950 whitespace-nowrap">
                            {dt.isHoliday ? (
                              <span className="inline-flex items-center gap-1.5 text-amber-950">
                                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                                <span>{dt.dayType}</span>
                              </span>
                            ) : (
                              dt.dayType
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-950">{dt.count}</td>
                          <td className="py-2.5 px-3 text-right text-slate-950 whitespace-nowrap">{fmtCOP(dt.ppto)}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(dt.sales)}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtPct(dt.compliance, 1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 3: CAPTURA POR TIENDA Y DÍA (MES COMPLETO PARA CARGUE)
           ==================================================================== */}
        {activeTab === 'captura' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h2 className="text-sm sm:text-lg font-extrabold uppercase">
                  CAPTURA DIARIA POR TIENDA · {activeMonthName} {config.year} ({daysCount} DÍAS)
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-200 mt-0.5">
                  {capturaIsFQ
                    ? 'Tienda FQ: sin sensor de tráfico (deja Tráf. y Tráf. LY en 0).'
                    : 'Tienda Q: registra venta, unidades, facturas, tráfico y Año Pasado (LY).'}
                </p>
              </div>

              <button
                onClick={() => setBulkModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold bg-[#4F46E5] hover:bg-indigo-700 text-white cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Pegar Ventas / Ppto Excel</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch bg-slate-50 border-t border-slate-200">
              <div className="md:col-span-2 bg-[#0F172A] text-white px-3 sm:px-4 py-1.5 sm:py-2.5 flex items-center font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
                CANAL (FQ / Q):
              </div>
              <div className="md:col-span-3 bg-sky-50 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
                <select
                  value={canalFilter}
                  onChange={(e) => setCanalFilter(e.target.value)}
                  className="w-full bg-transparent text-slate-950 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
                >
                  <option value="ALL">
                    Todos (FQ + Q · {activeCatalogStores.length} tiendas)
                  </option>
                  <option value="FQ">FQ · Franquicia Quest (Sin sensor tráfico)</option>
                  <option value="Q">Q · Quest (Con sensor tráfico)</option>
                </select>
              </div>

              <div className="md:col-span-2 bg-[#0284C7] text-white px-3 sm:px-4 py-1.5 sm:py-2.5 flex items-center font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
                TIENDA A CAPTURAR:
              </div>
              <div className="md:col-span-5 bg-sky-100/70 px-3 py-1.5 flex items-center border-t md:border-t-0 md:border-l border-slate-200">
                <select
                  value={capturaStore}
                  onChange={(e) => setCapturaStore(e.target.value)}
                  className="w-full bg-transparent text-slate-950 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
                >
                  {visibleStores.map((st) => (
                    <option key={st.id} value={st.id}>
                      [{config.storeCanals?.[st.id] || st.canal}]{' '}
                      {config.storeNames[st.id] || st.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch border-y border-slate-200 bg-slate-50">
              <div className="md:col-span-2 bg-[#0D9488] text-white px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-1.5 font-extrabold text-[11px] sm:text-xs uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>FILTRAR DÍAS:</span>
              </div>
              <div className="md:col-span-7 bg-teal-50/70 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
                <select
                  value={activationFilter}
                  onChange={(e) => setActivationFilter(e.target.value)}
                  className="w-full bg-transparent text-slate-950 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
                >
                  <option value="ALL">Todos los días del mes ({daysCount} días)</option>
                  <option value="WITH_ACT">⚡ Solo días CON Activación</option>
                  <option value="WITHOUT_ACT">📅 Solo días SIN Activación (Base)</option>
                  {monthUniqueEvents.activations.length > 0 && (
                    <optgroup label="Activaciones Manuales del Mes">
                      {monthUniqueEvents.activations.map((ev) => (
                        <option key={ev} value={`EVENT:${ev}`}>
                          🏷️ {ev}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {monthUniqueEvents.baseEvents.length > 0 && (
                    <optgroup label="Días Base">
                      {monthUniqueEvents.baseEvents.map((ev) => (
                        <option key={ev} value={`EVENT:${ev}`}>
                          • {ev}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              <div className="md:col-span-3 px-3 py-1.5 flex items-center justify-between bg-white text-[11px] font-bold text-slate-700">
                <span>Mostrando {capturaSort.sortedRows.length} días</span>
                {activationFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setActivationFilter('ALL')}
                    className="px-2 py-0.5 rounded bg-teal-100 hover:bg-teal-200 text-teal-900 font-extrabold cursor-pointer"
                  >
                    Ver todos
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto max-h-[700px]">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-950 font-extrabold uppercase border-b border-slate-300 shadow-xs">
                  <tr>
                    <SortTh label="Fecha" sortKey="day" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" />
                    <SortTh label="Día semana" sortKey="dayType" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" />
                    <SortTh label="Sem" sortKey="week" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" />
                    <SortTh label="Activación / Evento" sortKey="event" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="left" className="min-w-[155px]" />
                    <SortTh label="¿Operó?" sortKey="operated" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" className="bg-sky-50" />
                    <SortTh label="Ppto Día ($)" sortKey="ppto" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                    <SortTh label="Venta ($)" sortKey="sales" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                    <SortTh label="% Cumpl." sortKey="complianceDay" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="Unds" sortKey="units" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                    <SortTh label="Fact." sortKey="tickets" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                    <SortTh
                      label={capturaIsFQ ? 'Tráf. (0 FQ)' : 'Tráf.'}
                      sortKey="traffic"
                      sortCfg={capturaSort.sortCfg}
                      onSort={capturaSort.toggleSort}
                      className="bg-sky-50"
                    />
                    <SortTh label="Venta LY ($)" sortKey="salesLY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-indigo-50" />
                    <SortTh label="Var. LY" sortKey="varYoY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="Unds LY" sortKey="unitsLY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-indigo-50" />
                    <SortTh label="Fact. LY" sortKey="ticketsLY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-indigo-50" />
                    <SortTh
                      label={capturaIsFQ ? 'Tráf. LY (0)' : 'Tráf. LY'}
                      sortKey="trafficLY"
                      sortCfg={capturaSort.sortCfg}
                      onSort={capturaSort.toggleSort}
                      className="bg-indigo-50"
                    />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {capturaSort.sortedRows.map((d) => (
                    <tr
                      key={d.day}
                      className={`hover:bg-slate-50 ${
                        !d.operated
                          ? 'opacity-60 bg-slate-100'
                          : d.isHoliday
                          ? 'bg-amber-50/40'
                          : ''
                      }`}
                    >
                      <td className="py-1.5 px-2 text-center font-bold text-slate-950 whitespace-nowrap">
                        {d.dateStr}
                      </td>
                      <td
                        className={`py-1.5 px-2 text-center whitespace-nowrap ${
                          d.isHoliday ? 'font-extrabold text-amber-900' : 'text-slate-950'
                        }`}
                        title={d.holidayName || d.dayType}
                      >
                        {d.dayType}
                      </td>
                      <td className="py-1.5 px-2 text-center text-slate-950">{d.week}</td>
                      <td className="py-1.5 px-2 text-slate-950 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          {d.hasActivation && (
                            <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-900 text-[9px] font-extrabold">
                              ACT
                            </span>
                          )}
                          <span>{d.event}</span>
                        </span>
                      </td>

                      <td className="py-1.5 px-1.5 text-center bg-sky-50/40">
                        <select
                          value={d.operated ? 'SI' : 'NO'}
                          onChange={(e) =>
                            handleStoreCellEdit(
                              capturaStore,
                              d.idx,
                              'operated',
                              e.target.value === 'SI'
                            )
                          }
                          className="bg-sky-50/80 border border-sky-200 rounded px-1 py-1 font-bold text-slate-950"
                        >
                          <option value="SI">Sí</option>
                          <option value="NO">No</option>
                        </select>
                      </td>

                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.ppto || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'ppto', e.target.value)
                          }
                          className="w-24 text-right px-1.5 py-1 bg-sky-50/80 border border-sky-200 rounded font-medium text-slate-950"
                        />
                      </td>

                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.sales || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'sales', e.target.value)
                          }
                          className="w-24 text-right px-1.5 py-1 bg-sky-50/80 border border-sky-200 rounded font-extrabold text-slate-950"
                        />
                      </td>

                      <td className="py-1.5 px-2 text-right font-bold text-slate-950 whitespace-nowrap">
                        {fmtPct(d.complianceDay, 1)}
                      </td>

                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.units || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'units', e.target.value)
                          }
                          className="w-16 text-right px-1.5 py-1 bg-sky-50/80 border border-sky-200 rounded font-bold text-slate-950"
                        />
                      </td>

                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.tickets || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'tickets', e.target.value)
                          }
                          className="w-16 text-right px-1.5 py-1 bg-sky-50/80 border border-sky-200 rounded font-bold text-slate-950"
                        />
                      </td>

                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.traffic || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'traffic', e.target.value)
                          }
                          className={`w-16 text-right px-1.5 py-1 rounded font-bold text-slate-950 ${
                            capturaIsFQ
                              ? 'bg-slate-100 border border-slate-200 opacity-75'
                              : 'bg-sky-50/80 border border-sky-200'
                          }`}
                        />
                      </td>

                      <td className="py-1.5 px-1.5 bg-indigo-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.salesLY || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'salesLY', e.target.value)
                          }
                          className="w-24 text-right px-1.5 py-1 bg-indigo-50/80 border border-indigo-200 rounded font-bold text-slate-950"
                        />
                      </td>

                      <td
                        className={`py-1.5 px-2 text-right font-bold whitespace-nowrap ${
                          d.salesLY > 0 ? getSignedTextColor(d.varYoY) : 'text-slate-950'
                        }`}
                      >
                        {d.salesLY > 0 ? fmtPct(d.varYoY, 1, true) : '-'}
                      </td>

                      <td className="py-1.5 px-1.5 bg-indigo-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.unitsLY || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'unitsLY', e.target.value)
                          }
                          className="w-16 text-right px-1.5 py-1 bg-indigo-50/80 border border-indigo-200 rounded font-bold text-slate-950"
                        />
                      </td>

                      <td className="py-1.5 px-1.5 bg-indigo-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.ticketsLY || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'ticketsLY', e.target.value)
                          }
                          className="w-16 text-right px-1.5 py-1 bg-indigo-50/80 border border-indigo-200 rounded font-bold text-slate-950"
                        />
                      </td>

                      <td className="py-1.5 px-1.5 bg-indigo-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.trafficLY || ''}
                          placeholder="0"
                          onChange={(e) =>
                            handleStoreCellEdit(capturaStore, d.idx, 'trafficLY', e.target.value)
                          }
                          className={`w-16 text-right px-1.5 py-1 rounded font-bold text-slate-950 ${
                            capturaIsFQ
                              ? 'bg-slate-100 border border-slate-200 opacity-75'
                              : 'bg-indigo-50/80 border border-indigo-200'
                          }`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 4: VENTA POR TIENDA (FILTRADA DESDE — HASTA + WHATSAPP)
           ==================================================================== */}
        {activeTab === 'tiendas' && (
          <div className="space-y-4 sm:space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold uppercase">
                  RESUMEN COMPARATIVO POR TIENDA · {activeCanalTitle} ({dateRangeLabel})
                </h2>
                <span className="text-[11px] sm:text-xs text-sky-300 font-semibold">
                  {getActivationFilterLabel()} · Clic en columna para ordenar
                </span>
              </div>

              {renderScopeFilterBar()}

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-950 font-extrabold uppercase border-b border-slate-300">
                      <SortTh label="Canal" sortKey="canal" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="center" />
                      <SortTh label="Tienda" sortKey="name" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="left" />
                      <SortTh label="Días" sortKey="operatedDays" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="center" />
                      <SortTh label="Ppto Rango" sortKey="ppto" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Venta Rango" sortKey="sales" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="% Cumpl." sortKey="compliance" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Deuda/Colchón" sortKey="debt" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Venta LY" sortKey="salesLY" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Crec. LY" sortKey="varSalesYoY" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="% Part." sortKey="share" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Conv. %" sortKey="conversion" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="APF" sortKey="apf" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="PPF" sortKey="ppf" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="PPA" sortKey="ppa" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Rank" sortKey="rank" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="center" />
                      <th className="py-2.5 px-2 text-center">WA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {storesSummarySort.sortedRows.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2 text-center">
                          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-900 text-white">
                            {s.canal}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-extrabold text-slate-950 whitespace-nowrap">
                          {s.name}
                        </td>
                        <td className="py-2.5 px-2 text-center text-slate-950">{s.operatedDays}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(s.ppto)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-extrabold text-slate-950 whitespace-nowrap">
                          {fmtCOP(s.sales)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-slate-950">
                          {fmtPct(s.compliance, 1)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-bold whitespace-nowrap ${getSignedTextColor(
                            s.debt
                          )}`}
                        >
                          {fmtCOP(s.debt)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(s.salesLY)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-bold whitespace-nowrap ${
                            s.salesLY > 0 ? getSignedTextColor(s.varSalesYoY) : 'text-slate-950'
                          }`}
                        >
                          {s.salesLY > 0 ? fmtPct(s.varSalesYoY, 1, true) : '-'}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtPct(s.share, 1)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950">
                          {s.hasSensor && s.conversion !== null ? (
                            fmtPct(s.conversion, 1)
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-500">N/A</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtDec(s.apf, 2)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(s.ppf)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(s.ppa)}
                        </td>
                        <td className="py-2.5 px-2 text-center font-extrabold text-slate-950">
                          #{s.rank}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              handleSendWhatsApp(
                                s.id,
                                s.phone,
                                buildStoreWhatsAppMessage(s),
                                s.name
                              )
                            }
                            title={`Enviar reporte por WhatsApp a ${s.name}`}
                            className={`inline-flex items-center justify-center p-1.5 rounded-lg text-white cursor-pointer ${
                              sentWhatsAppIds[s.id]
                                ? 'bg-teal-600 hover:bg-teal-700'
                                : 'bg-[#059669] hover:bg-emerald-700'
                            }`}
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {renderActivationComparisonCard()}

            <form
              onSubmit={handleQuickSave}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold uppercase text-[#0F172A]">
                  Diligenciamiento Rápido por Tienda y Fecha (Real + Año Pasado LY)
                </h3>
                <span className="text-xs text-slate-950">
                  Ppto asignado:{' '}
                  <strong className="text-slate-950">
                    {fmtCOPDecimals(
                      (records.stores[quickStore] || [])[quickDay - 1]?.ppto || 0
                    )}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3 items-end">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Tienda</label>
                  <select
                    value={quickStore}
                    onChange={(e) => setQuickStore(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-950"
                  >
                    {visibleStores.map((st) => (
                      <option key={st.id} value={st.id}>
                        [{config.storeCanals?.[st.id] || st.canal}]{' '}
                        {config.storeNames[st.id] || st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">
                    Día {activeMonthShort}
                  </label>
                  <select
                    value={quickDay}
                    onChange={(e) => setQuickDay(Number(e.target.value))}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-950"
                  >
                    {Array.from({ length: daysCount }, (_, i) => {
                      const m = getDayMetadata(
                        i + 1,
                        config.year,
                        config.monthNum,
                        config.holidays,
                        eventsMap
                      );
                      return (
                        <option key={i + 1} value={i + 1}>
                          {m.dateStr} ({m.dayType})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">¿Operó?</label>
                  <select
                    value={quickOperated ? 'SI' : 'NO'}
                    onChange={(e) => setQuickOperated(e.target.value === 'SI')}
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-slate-950"
                  >
                    <option value="SI">Sí</option>
                    <option value="NO">No</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Venta ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={quickSales}
                    onChange={(e) => setQuickSales(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right text-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Unidades</label>
                  <input
                    type="number"
                    min="0"
                    value={quickUnits}
                    onChange={(e) => setQuickUnits(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right text-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Facturas</label>
                  <input
                    type="number"
                    min="0"
                    value={quickTickets}
                    onChange={(e) => setQuickTickets(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right text-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">
                    Tráfico {(config.storeCanals?.[quickStore] || 'Q') === 'FQ' ? '(0 FQ)' : ''}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quickTraffic}
                    onChange={(e) => setQuickTraffic(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right text-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Venta LY ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={quickSalesLY}
                    onChange={(e) => setQuickSalesLY(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs font-bold text-right text-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Unds LY</label>
                  <input
                    type="number"
                    min="0"
                    value={quickUnitsLY}
                    onChange={(e) => setQuickUnitsLY(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs font-bold text-right text-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Fact. LY</label>
                  <input
                    type="number"
                    min="0"
                    value={quickTicketsLY}
                    onChange={(e) => setQuickTicketsLY(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs font-bold text-right text-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Tráf. LY</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={quickTrafficLY}
                      onChange={(e) => setQuickTrafficLY(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-2 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs font-bold text-right text-slate-950"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 bg-[#0284C7] hover:bg-sky-700 text-white rounded-lg font-bold text-xs shrink-0 cursor-pointer"
                      title="Guardar registro"
                    >
                      <Save className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase text-slate-950">
                  DETALLE DIARIO POR TIENDA ({storeDetailFlatRows.length} REGISTROS · {dateRangeLabel})
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setStoreTabFilter('ALL')}
                    className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                      storeTabFilter === 'ALL'
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white text-slate-950 border border-slate-300'
                    }`}
                  >
                    Todas
                  </button>
                  {visibleStores.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setStoreTabFilter(st.id)}
                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                        storeTabFilter === st.id
                          ? 'bg-[#0F172A] text-white'
                          : 'bg-white text-slate-950 border border-slate-300'
                      }`}
                    >
                      {st.id}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto max-h-[650px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-950 font-extrabold uppercase border-b border-slate-300 shadow-xs">
                    <tr>
                      <SortTh label="Canal" sortKey="canal" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} align="center" />
                      <SortTh label="Tienda" sortKey="storeName" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} align="left" />
                      <SortTh label="Fecha" sortKey="day" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} align="center" />
                      <SortTh label="Día semana" sortKey="dayType" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} align="center" />
                      <SortTh label="Evento" sortKey="event" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} align="left" />
                      <SortTh label="Ppto ($)" sortKey="ppto" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Venta ($)" sortKey="sales" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Unds" sortKey="units" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Fact." sortKey="tickets" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Tráf." sortKey="traffic" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Venta LY ($)" sortKey="salesLY" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-indigo-50" />
                      <SortTh label="% Cumpl." sortKey="comp" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="Conv." sortKey="conv" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="APF" sortKey="apf" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="PPF" sortKey="ppf" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="Deuda/Colchón" sortKey="debt" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {storeDetailSort.sortedRows.map((row) => (
                      <tr
                        key={`${row.storeId}-${row.day}`}
                        className={`hover:bg-slate-50 ${
                          !row.operated ? 'opacity-60 bg-slate-100' : ''
                        }`}
                      >
                        <td className="py-1.5 px-2 text-center font-extrabold text-slate-950">
                          {row.canal}
                        </td>
                        <td className="py-1.5 px-2 font-bold text-slate-950 whitespace-nowrap">
                          {row.storeName}
                        </td>
                        <td className="py-1.5 px-2 text-center text-slate-950 whitespace-nowrap">
                          {row.dateStr}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-center whitespace-nowrap ${
                            row.isHoliday ? 'font-extrabold text-amber-900' : 'text-slate-950'
                          }`}
                        >
                          {row.dayType}
                        </td>
                        <td className="py-1.5 px-2 text-slate-950 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            {row.hasActivation && (
                              <span className="px-1 py-0.5 rounded bg-teal-100 text-teal-900 text-[9px] font-extrabold">
                                ACT
                              </span>
                            )}
                            <span>{row.event}</span>
                          </span>
                        </td>
                        <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                          <input
                            type="number"
                            value={row.ppto}
                            onChange={(e) =>
                              handleStoreCellEdit(row.storeId, row.idx, 'ppto', e.target.value)
                            }
                            className="w-24 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-medium text-slate-950"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={row.sales || ''}
                            placeholder="0"
                            onChange={(e) =>
                              handleStoreCellEdit(row.storeId, row.idx, 'sales', e.target.value)
                            }
                            className="w-24 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-extrabold text-slate-950"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={row.units || ''}
                            placeholder="0"
                            onChange={(e) =>
                              handleStoreCellEdit(row.storeId, row.idx, 'units', e.target.value)
                            }
                            className="w-16 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-950"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={row.tickets || ''}
                            placeholder="0"
                            onChange={(e) =>
                              handleStoreCellEdit(row.storeId, row.idx, 'tickets', e.target.value)
                            }
                            className="w-16 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-950"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={row.traffic || ''}
                            placeholder="0"
                            onChange={(e) =>
                              handleStoreCellEdit(row.storeId, row.idx, 'traffic', e.target.value)
                            }
                            className="w-16 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-950"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 text-right bg-indigo-50/40">
                          <input
                            type="number"
                            min="0"
                            value={row.salesLY || ''}
                            placeholder="0"
                            onChange={(e) =>
                              handleStoreCellEdit(row.storeId, row.idx, 'salesLY', e.target.value)
                            }
                            className="w-24 text-right px-1.5 py-0.5 bg-indigo-50/60 border border-indigo-200 rounded font-bold text-slate-950"
                          />
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold text-slate-950">{fmtPct(row.comp, 1)}</td>
                        <td className="py-1.5 px-2 text-right text-slate-950">
                          {row.hasSensor && row.conv !== null ? fmtPct(row.conv, 1) : 'N/A'}
                        </td>
                        <td className="py-1.5 px-2 text-right text-slate-950">{fmtDec(row.apf, 2)}</td>
                        <td className="py-1.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(row.ppf)}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-right font-bold whitespace-nowrap ${getSignedTextColor(
                            row.debt
                          )}`}
                        >
                          {fmtCOP(row.debt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 5: VENTA PERDIDA REAL (FILTRADA DESDE — HASTA)
           ==================================================================== */}
        {activeTab === 'perdida' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs">
              <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-lg font-extrabold uppercase">
                    VENTA PERDIDA (−) / A FAVOR (+) REAL · PALANCAS COMERCIALES
                    {activeStoreTitleSuffix}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-200 mt-0.5">
                    En tiendas FQ (sin sensor) se calcula sobre APF y PPF. En tiendas Q se incluyen las 3 palancas.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-200">Hasta:</span>
                  <select
                    value={effectiveCutoffDay}
                    onChange={(e) => handleCutoffDayChange(e.target.value)}
                    className="bg-white text-slate-950 font-bold text-xs px-2.5 py-1 rounded cursor-pointer"
                  >
                    {Array.from({ length: daysCount }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Día {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {renderScopeFilterBar()}
            </div>

            {renderActivationComparisonCard()}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  KPIs DESEADOS (EDITABLES)
                </div>
                <div className="p-4 space-y-4 text-sm">
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">
                      Conversión deseada (% · Tiendas Q)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={config.targetConversion}
                      onChange={(e) =>
                        setConfig({ ...config, targetConversion: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-extrabold text-slate-950"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">
                      APF deseado (Artículos por factura)
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={config.targetAPF}
                      onChange={(e) =>
                        setConfig({ ...config, targetAPF: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-extrabold text-slate-950"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">
                      PPF deseado ($ Promedio por factura)
                    </label>
                    <input
                      type="number"
                      step="1000"
                      min="0"
                      value={config.targetPPF}
                      onChange={(e) =>
                        setConfig({ ...config, targetPPF: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-extrabold text-slate-950"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-950">
                      PPA deseado (PPF / APF):
                    </span>
                    <span className="text-sm font-black text-slate-950">
                      {fmtCOP(analytics.ppaTarget)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  VENTA PERDIDA (−) / A FAVOR (+) REAL · ({dateRangeLabel})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-950 font-bold border-b border-slate-200">
                        <SortTh label="Palanca / Escenario" sortKey="name" sortCfg={leversDetailSort.sortCfg} onSort={leversDetailSort.toggleSort} align="left" />
                        <SortTh label="Real Actual" sortKey="actual" sortCfg={leversDetailSort.sortCfg} onSort={leversDetailSort.toggleSort} />
                        <SortTh label="Deseado" sortKey="target" sortCfg={leversDetailSort.sortCfg} onSort={leversDetailSort.toggleSort} />
                        <SortTh label="Venta Simulada ($)" sortKey="simulatedSales" sortCfg={leversDetailSort.sortCfg} onSort={leversDetailSort.toggleSort} />
                        <SortTh label="Venta Perdida / A Favor ($)" sortKey="impact" sortCfg={leversDetailSort.sortCfg} onSort={leversDetailSort.toggleSort} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {leversDetailSort.sortedRows.map((lev) => (
                        <tr key={lev.key}>
                          <td className="py-3 px-4 font-bold text-slate-950 whitespace-nowrap">{lev.name} a la meta</td>
                          <td className="py-3 px-3 text-right text-slate-950 whitespace-nowrap">
                            {lev.notApplicable
                              ? 'N/A (FQ)'
                              : lev.key === 'conv'
                              ? fmtPct(lev.actual, 1)
                              : lev.key === 'apf'
                              ? fmtDec(lev.actual, 2)
                              : fmtCOP(lev.actual)}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-950 whitespace-nowrap">
                            {lev.key === 'conv'
                              ? fmtPct(lev.target, 1)
                              : lev.key === 'apf'
                              ? fmtDec(lev.target, 2)
                              : fmtCOP(lev.target)}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-950 whitespace-nowrap">
                            {lev.notApplicable ? '-' : fmtCOP(lev.simulatedSales)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-extrabold whitespace-nowrap ${
                              lev.notApplicable
                                ? 'text-slate-600'
                                : getSignedTextColor(lev.impact)
                            }`}
                          >
                            {lev.notApplicable ? 'N/A (Sin sensor)' : fmtCOP(lev.impact)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50">
                        <td className="py-2.5 px-4 font-semibold text-slate-950 whitespace-nowrap">
                          Efecto PPA (Precio promedio por artículo)
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(analytics.cumPPA)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(analytics.ppaTarget)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(analytics.cumSalesCutoff - analytics.impactPPA)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-bold whitespace-nowrap ${getSignedTextColor(
                            analytics.impactPPA
                          )}`}
                        >
                          {fmtCOP(analytics.impactPPA)}
                        </td>
                      </tr>
                      <tr className="bg-[#0F172A] text-white font-extrabold">
                        <td className="py-3 px-4 whitespace-nowrap">Neto Palancas Activas a la Meta</td>
                        <td className="py-3 px-3 text-right">-</td>
                        <td className="py-3 px-3 text-right">-</td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {fmtCOP(analytics.cumSalesCutoff - analytics.impactAllThree)}
                        </td>
                        <td className="py-3 px-4 text-right text-sky-300 whitespace-nowrap">
                          {fmtCOP(analytics.impactAllThree)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase flex justify-between">
                <span>
                  DETALLE DIARIO DE VENTA PERDIDA REAL ({dailyLostSort.sortedRows.length} DÍAS · {dateRangeLabel})
                </span>
                <span className="text-[11px] font-normal text-sky-300 hidden sm:inline">Clic para ordenar</span>
              </div>
              <div className="overflow-x-auto max-h-[520px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-950 font-extrabold uppercase border-b border-slate-300">
                    <tr>
                      <SortTh label="Fecha" sortKey="day" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} align="center" />
                      <SortTh label="Día semana" sortKey="dayType" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} align="center" />
                      <SortTh label="Evento" sortKey="event" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} align="left" />
                      <SortTh label="Venta ($)" sortKey="sales" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Conv. %" sortKey="conversion" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="APF" sortKey="apf" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="PPF ($)" sortKey="ppf" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Impacto Conv." sortKey="lostConv" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Impacto APF" sortKey="lostAPF" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Impacto PPF" sortKey="lostPPF" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Neto Palancas" sortKey="lostAllThree" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {dailyLostSort.sortedRows.map((d) => (
                      <tr key={d.day} className="hover:bg-slate-50">
                        <td className="py-2 px-3 text-center font-bold text-slate-950 whitespace-nowrap">{d.dateStr}</td>
                        <td
                          className={`py-2 px-2 text-center whitespace-nowrap ${
                            d.isHoliday ? 'font-extrabold text-amber-900' : 'text-slate-950'
                          }`}
                        >
                          {d.dayType}
                        </td>
                        <td className="py-2 px-2 text-slate-950 whitespace-nowrap">
                          {d.hasActivation && (
                            <span className="mr-1 px-1 py-0.5 rounded bg-teal-100 text-teal-900 text-[9px] font-extrabold">
                              ACT
                            </span>
                          )}
                          {d.event}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-950 whitespace-nowrap">{fmtCOP(d.sales)}</td>
                        <td className="py-2 px-2 text-right text-slate-950">
                          {analytics.hasTrafficScope ? fmtPct(d.conversion, 1) : 'N/A'}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-950">{fmtDec(d.apf, 2)}</td>
                        <td className="py-2 px-3 text-right text-slate-950 whitespace-nowrap">{fmtCOP(d.ppf)}</td>
                        <td
                          className={`py-2 px-3 text-right font-bold whitespace-nowrap ${
                            d.hasData && analytics.hasTrafficScope
                              ? getSignedTextColor(d.lostConv)
                              : 'text-slate-950'
                          }`}
                        >
                          {d.hasData && analytics.hasTrafficScope ? fmtCOP(d.lostConv) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold whitespace-nowrap ${
                            d.hasData ? getSignedTextColor(d.lostAPF) : 'text-slate-950'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostAPF) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold whitespace-nowrap ${
                            d.hasData ? getSignedTextColor(d.lostPPF) : 'text-slate-950'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostPPF) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-extrabold whitespace-nowrap ${
                            d.hasData ? getSignedTextColor(d.lostAllThree) : 'text-slate-950'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostAllThree) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 6: PARÁMETROS (GERENCIA CLARA, TIENDAS + FESTIVOS COLOMBIA)
           ==================================================================== */}
        {activeTab === 'parametros' && (
          <div className="space-y-5 sm:space-y-6">
            <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-4 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-lg font-extrabold uppercase">
                  PARÁMETROS · TIENDAS, WHATSAPP (CLARA Y PDV) Y ACTIVACIONES
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">
                  Configura los números de WhatsApp de tu jefe y de cada tienda, edita tiendas y gestiona las activaciones semanales con festivos oficiales de Colombia.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSaveAllParams}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold text-white shadow-md transition-all cursor-pointer ${
                  hasUnsavedParams
                    ? 'bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-300'
                    : 'bg-[#0284C7] hover:bg-sky-700'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>
                  {hasUnsavedParams
                    ? 'Guardar cambios pendientes'
                    : 'Guardar cambios'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
              {/* COLUMNA IZQUIERDA: ZONA, JEFE CLARA Y DIRECTORIO DE TIENDAS */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="text-xs sm:text-sm font-extrabold uppercase text-[#0F172A]">
                    Zona, Gerencia y Tiendas ({activeCatalogStores.length})
                  </h3>
                  {hasUnsavedParams && (
                    <span className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                      Sin guardar
                    </span>
                  )}
                </div>

                {/* CONTACTO DE GERENCIA / JEFE CLARA */}
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-900">
                    <UserCheck className="w-4 h-4 text-[#059669]" />
                    <span>WhatsApp de Gerencia / Jefe (Reporte Venta Perdida)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-950 mb-1">
                        Nombre Jefe
                      </label>
                      <input
                        type="text"
                        value={config.managerName ?? 'Clara'}
                        onChange={(e) => {
                          setConfig({ ...config, managerName: e.target.value });
                          setHasUnsavedParams(true);
                        }}
                        placeholder="Ej. Clara"
                        className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-lg text-xs font-bold text-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-950 mb-1">
                        Número WhatsApp (10 dígitos o 57...)
                      </label>
                      <input
                        type="tel"
                        value={config.managerPhone || ''}
                        onChange={(e) => {
                          setConfig({ ...config, managerPhone: e.target.value });
                          setHasUnsavedParams(true);
                        }}
                        placeholder="Ej. 3001234567"
                        className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-lg text-xs font-bold text-slate-950"
                      />
                    </div>
                  </div>
                </div>

                {/* DATOS GENERALES DE ZONA */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Código Zona</label>
                    <input
                      type="text"
                      value={config.zoneCode}
                      onChange={(e) => {
                        setConfig({ ...config, zoneCode: e.target.value });
                        setHasUnsavedParams(true);
                      }}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Nombre Zona</label>
                    <input
                      type="text"
                      value={config.zoneName}
                      onChange={(e) => {
                        setConfig({ ...config, zoneName: e.target.value });
                        setHasUnsavedParams(true);
                      }}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Canal</label>
                    <input
                      type="text"
                      value={config.channel}
                      onChange={(e) => {
                        setConfig({ ...config, channel: e.target.value });
                        setHasUnsavedParams(true);
                      }}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Líder</label>
                    <input
                      type="text"
                      value={config.leader}
                      onChange={(e) => {
                        setConfig({ ...config, leader: e.target.value });
                        setHasUnsavedParams(true);
                      }}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                    />
                  </div>
                </div>

                {/* FORMULARIO PARA AGREGAR NUEVA TIENDA CON WHATSAPP */}
                <form
                  onSubmit={handleAddStore}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                >
                  <div className="text-xs font-extrabold uppercase text-[#0F172A]">
                    + Agregar Nueva Tienda a la Zona
                  </div>
                  <div className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-6 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-950 mb-1">
                        Canal
                      </label>
                      <select
                        value={newStoreCanal}
                        onChange={(e) => setNewStoreCanal(e.target.value)}
                        className="w-full px-2 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-950"
                      >
                        <option value="FQ">FQ (Franquicia)</option>
                        <option value="Q">Q (Quest)</option>
                      </select>
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-950 mb-1">
                        Código
                      </label>
                      <input
                        type="text"
                        value={newStoreCode}
                        onChange={(e) => setNewStoreCode(e.target.value)}
                        placeholder="Ej. Q003"
                        className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold uppercase text-slate-950"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-950 mb-1">
                        Nombre Tienda
                      </label>
                      <input
                        type="text"
                        value={newStoreName}
                        onChange={(e) => setNewStoreName(e.target.value)}
                        placeholder="Ej. Q180"
                        className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-950"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-950 mb-1">
                        WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={newStorePhone}
                        onChange={(e) => setNewStorePhone(e.target.value)}
                        placeholder="300..."
                        className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-950"
                      />
                    </div>
                    <div className="col-span-12 flex justify-end">
                      <button
                        type="submit"
                        className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Agregar tienda</span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* LISTADO EDITABLE DE TIENDAS ACTIVAS + NÚMERO WHATSAPP */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-extrabold uppercase text-slate-700 px-1">
                    <span>Tiendas activas ({activeCatalogStores.length})</span>
                    <span className="hidden sm:inline">Canal · Código · Nombre · WhatsApp</span>
                  </div>

                  <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
                    {activeCatalogStores.map((st, idx) => {
                      const codeInputVal =
                        codeDrafts[st.id] !== undefined ? codeDrafts[st.id] : st.id;
                      const phoneVal =
                        config.storePhones?.[st.id] !== undefined
                          ? config.storePhones[st.id]
                          : st.phone || '';
                      return (
                        <div
                          key={st.id}
                          className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50/80 border border-slate-200"
                        >
                          <div className="col-span-5 sm:col-span-2">
                            <select
                              value={config.storeCanals?.[st.id] || st.canal}
                              onChange={(e) =>
                                handleUpdateStoreCanal(st.id, e.target.value)
                              }
                              className="w-full px-1.5 py-1.5 bg-sky-50 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                            >
                              <option value="FQ">FQ</option>
                              <option value="Q">Q</option>
                            </select>
                          </div>

                          <div className="col-span-5 sm:col-span-2">
                            <input
                              type="text"
                              value={codeInputVal}
                              onChange={(e) =>
                                setCodeDrafts((prev) => ({
                                  ...prev,
                                  [st.id]: e.target.value,
                                }))
                              }
                              onBlur={() => handleCommitStoreCodeRename(st.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleCommitStoreCodeRename(st.id);
                                }
                              }}
                              title={`Tienda #${idx + 1}: edita código y sal del campo`}
                              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-extrabold text-xs uppercase text-slate-950"
                            />
                          </div>

                          <div className="col-span-2 sm:col-span-1 sm:order-last flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveStore(st.id)}
                              title={`Quitar tienda ${config.storeNames[st.id] || st.id}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#E11D48] hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="col-span-6 sm:col-span-3">
                            <input
                              type="text"
                              value={config.storeNames[st.id] ?? st.name}
                              onChange={(e) =>
                                handleUpdateStoreName(st.id, e.target.value)
                              }
                              placeholder="Nombre tienda"
                              className="w-full px-2 py-1.5 bg-sky-50 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                            />
                          </div>

                          <div className="col-span-6 sm:col-span-4 relative">
                            <Phone className="w-3 h-3 text-emerald-700 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="tel"
                              value={phoneVal}
                              onChange={(e) =>
                                handleUpdateStorePhone(st.id, e.target.value)
                              }
                              placeholder="WhatsApp (300...)"
                              className="w-full pl-6 pr-2 py-1.5 bg-emerald-50/50 border border-emerald-200 rounded-lg font-bold text-xs text-slate-950"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveAllParams}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#0F172A] hover:bg-slate-800 text-white cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Guardar tiendas y WhatsApp</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* COLUMNA DERECHA: CALENDARIO MANUAL DE ACTIVACIONES + FESTIVOS COLOMBIA */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase flex items-center justify-between">
                  <span>
                    CALENDARIO MANUAL DE ACTIVACIONES ({activeMonthName} {config.year})
                  </span>
                  <span className="text-[11px] font-bold text-teal-800">
                    {monthUniqueEvents.activations.length} activación(es)
                  </span>
                </div>

                {/* RESUMEN DE FESTIVOS OFICIALES DE COLOMBIA DEL MES */}
                <div className="px-3.5 py-2 bg-amber-50/70 border-b border-amber-200 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-extrabold text-amber-950 uppercase inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-amber-700" />
                    <span>Festivos Colombia ({activeMonthShort} {config.year}):</span>
                  </span>
                  {activeMonthHolidaysList.length > 0 ? (
                    activeMonthHolidaysList.map((h) => (
                      <span
                        key={h.day}
                        className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 font-bold"
                      >
                        {h.day} {activeMonthShort} · {h.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-700 font-semibold">
                      Sin festivos oficiales este mes
                    </span>
                  )}
                </div>

                <form
                  onSubmit={handleApplyWeeklyActivation}
                  className="p-3.5 bg-teal-50/50 border-b border-slate-200 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase text-teal-900 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" />
                      <span>Aplicar activación a una semana o rango</span>
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {getWeekDefinitions(config.year, config.monthNum).map((w) => (
                        <button
                          key={w.week}
                          type="button"
                          onClick={() => handleSelectWeekShortcut(w)}
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold border cursor-pointer ${
                            Number(weekStartDay) === w.start && Number(weekEndDay) === w.end
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-white text-slate-800 border-slate-300 hover:bg-teal-50'
                          }`}
                        >
                          S{w.week} ({w.start}-{w.end})
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-12 sm:col-span-6">
                      <label className="block text-[10px] font-bold text-slate-800 mb-0.5">
                        Nombre de la activación de la semana
                      </label>
                      <input
                        type="text"
                        list="eventos-comerciales-sugeridos"
                        value={weeklyEventText}
                        onChange={(e) => setWeeklyEventText(e.target.value)}
                        placeholder="Ej: 2x1 Jeans, Black Days..."
                        className="w-full px-2.5 py-1.5 bg-white border border-teal-300 rounded-lg text-xs font-bold text-slate-950 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-800 mb-0.5">
                        Desde día
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={daysCount}
                        value={weekStartDay}
                        onChange={(e) => setWeekStartDay(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-center text-slate-950"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-800 mb-0.5">
                        Hasta día
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={daysCount}
                        value={weekEndDay}
                        onChange={(e) => setWeekEndDay(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-center text-slate-950"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2 flex gap-1">
                      <button
                        type="submit"
                        className="w-full py-1.5 px-2 rounded-lg bg-[#0D9488] hover:bg-teal-700 text-white font-extrabold text-xs cursor-pointer"
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-600">
                    <span>
                      Todo texto distinto a <strong>Día Regular / Fin de Semana / Festivo</strong> cuenta como <strong>Activación</strong>.
                    </span>
                    <button
                      type="button"
                      onClick={handleResetRangeToBase}
                      className="text-slate-700 hover:text-rose-700 font-bold underline cursor-pointer"
                    >
                      Quitar activación del rango
                    </button>
                  </div>
                </form>

                <datalist id="eventos-comerciales-sugeridos">
                  {eventSuggestions.map((ev) => (
                    <option key={ev} value={ev} />
                  ))}
                </datalist>

                <div className="overflow-y-auto max-h-[560px]">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-100 font-bold text-slate-950 border-b border-slate-200 z-10">
                      <tr>
                        <SortTh label="Día" sortKey="day" sortCfg={paramsCalendarSort.sortCfg} onSort={paramsCalendarSort.toggleSort} align="center" />
                        <SortTh label="Día de la semana" sortKey="dayType" sortCfg={paramsCalendarSort.sortCfg} onSort={paramsCalendarSort.toggleSort} align="left" />
                        <SortTh label="Activación / Evento (Manual)" sortKey="event" sortCfg={paramsCalendarSort.sortCfg} onSort={paramsCalendarSort.toggleSort} align="left" />
                        <th className="py-2 px-2 text-center">Clasif.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {paramsCalendarSort.sortedRows.map((d) => (
                        <tr
                          key={d.day}
                          className={
                            d.isHoliday
                              ? 'bg-amber-50/55'
                              : d.hasActivation
                              ? 'bg-teal-50/35'
                              : 'bg-white'
                          }
                        >
                          <td className="py-1.5 px-2 text-center font-bold text-slate-950 whitespace-nowrap">
                            {d.shortLabel}
                          </td>
                          <td className="py-1.5 px-2 whitespace-nowrap">
                            {d.isHoliday ? (
                              <div className="leading-tight">
                                <span className="inline-block px-2 py-0.5 rounded bg-amber-200/80 text-amber-950 font-extrabold text-[10.5px]">
                                  {d.dayType}
                                </span>
                                {d.holidayName && (
                                  <div className="text-[10px] text-amber-900 font-semibold mt-0.5">
                                    {d.holidayName}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="font-semibold text-slate-900">
                                {d.dayType}
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              list="eventos-comerciales-sugeridos"
                              value={
                                eventsMap[d.day] !== undefined
                                  ? eventsMap[d.day]
                                  : d.event
                              }
                              onChange={(e) => {
                                setEventsMap({
                                  ...eventsMap,
                                  [d.day]: e.target.value,
                                });
                                setHasUnsavedParams(true);
                              }}
                              placeholder="Escribe la activación o deja base..."
                              className="w-full px-2.5 py-1 bg-white border border-sky-200 focus:border-teal-600 focus:ring-1 focus:ring-teal-600 rounded font-semibold text-slate-950 focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-2 text-center whitespace-nowrap">
                            {d.hasActivation ? (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-extrabold">
                                Activación
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                                Base
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MARCA DE AGUA DISCRETA Y ESTÉTICA */}
      <footer className="max-w-[1440px] mx-auto px-4 pt-8 pb-4 text-center select-none">
        <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-slate-200/80 bg-white/75 text-[10px] sm:text-[11px] font-extrabold tracking-[0.22em] uppercase text-slate-400">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]/65" />
          <span>BY FABIAN FLOREZ · QUEST</span>
        </div>
      </footer>

      {/* BOTONES FLOTANTES: COACH IA (ARRIBA) + SOLO LOGO WHATSAPP (ABAJO) */}
      {!aiModalOpen && !whatsappModalOpen && !bulkModalOpen && !clearModalOpen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3">
          <button
            type="button"
            onClick={() => {
              setFilesMenuOpen(false);
              setAiModalOpen(true);
            }}
            aria-label="Pregúntale a la IA"
            title="Pregúntale a la IA · Coach SERVICE 360° e Historia del mes"
            className="group relative flex items-center justify-center w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#0D9488] hover:bg-teal-700 text-white shadow-xl hover:shadow-2xl ring-4 ring-white/90 transition-all hover:scale-105 cursor-pointer"
          >
            <Sparkles className="w-6 h-6" />
            <span className="pointer-events-none hidden sm:block absolute right-16 whitespace-nowrap px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-extrabold shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
              Pregúntale a la IA
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilesMenuOpen(false);
              setWhatsappModalOpen(true);
            }}
            aria-label="Enviar WhatsApp"
            title="Abrir Centro de Envío WhatsApp"
            className="group relative flex items-center justify-center w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white shadow-xl hover:shadow-2xl ring-4 ring-white/90 transition-all hover:scale-105 cursor-pointer"
          >
            <WhatsAppLogoSvg className="w-7 h-7" />
          </button>
        </div>
      )}
    </div>
  );
}
