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
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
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
  STORAGE_KEY,
  CANAL_LABELS,
  STORES_CATALOG,
  STORE_DAILY_PPTO,
  INITIAL_CONFIG,
  WEEK_DEFINITIONS,
  EVENT_ORDER,
  getDayMetadata,
  createEmptyStoreRecords,
  normalizeStoreRecords,
  fmtCOP,
  fmtCOPDecimals,
  fmtMillions,
  fmtThousandsK,
  fmtPct,
  fmtDec,
  fmtInt,
} from './data';
import { useCloudSync } from './useCloudSync';

// ============================================================================
// UTILIDADES DE COLOR ESTRICTO Y ORDENAMIENTO DE TABLAS
// ============================================================================

function getSignedTextColor(val) {
  const n = Number(val) || 0;
  if (n < -0.0001) return 'text-[#E11D48]'; // Rojo negativo
  if (n > 0.0001) return 'text-[#059669]'; // Verde positivo
  return 'text-slate-950'; // Negro informativo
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

export default function App() {
  const [config, setConfig] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.config) {
        return {
          ...INITIAL_CONFIG,
          ...saved.config,
          storeNames: {
            ...INITIAL_CONFIG.storeNames,
            ...(saved.config.storeNames || {}),
          },
          storeCanals: {
            ...INITIAL_CONFIG.storeCanals,
            ...(saved.config.storeCanals || {}),
          },
        };
      }
    } catch (e) {}
    return INITIAL_CONFIG;
  });

  const [records, setRecords] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.records?.stores) {
        return normalizeStoreRecords(saved.records);
      }
    } catch (e) {}
    return createEmptyStoreRecords();
  });

  const [eventsMap, setEventsMap] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.eventsMap) return saved.eventsMap;
    } catch (e) {}
    return {};
  });

  const setNormalizedRecords = (updater) => {
    setRecords((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return normalizeStoreRecords(next);
    });
  };

  const syncStatus = useCloudSync({
    config,
    setConfig,
    records,
    setRecords: setNormalizedRecords,
    eventsMap,
    setEventsMap,
    initialConfig: INITIAL_CONFIG,
    storesCatalog: STORES_CATALOG,
    storageKey: STORAGE_KEY,
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [cutoffDay, setCutoffDay] = useState(27);
  const [canalFilter, setCanalFilter] = useState('ALL'); // 'ALL' | 'FQ' | 'Q'
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [storeTabFilter, setStoreTabFilter] = useState('ALL');
  const [rankingIndicator, setRankingIndicator] = useState('sales');

  const [quickStore, setQuickStore] = useState(STORES_CATALOG[0].id);
  const [quickDay, setQuickDay] = useState(1);
  const [quickOperated, setQuickOperated] = useState(true);
  const [quickSales, setQuickSales] = useState('');
  const [quickUnits, setQuickUnits] = useState('');
  const [quickTickets, setQuickTickets] = useState('');
  const [quickTraffic, setQuickTraffic] = useState('');

  const [toast, setToast] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const fileInputRef = useRef(null);

  // Tiendas filtradas según Canal FQ (Franquicia Quest) o Q (Quest)
  const visibleStores = useMemo(() => {
    return STORES_CATALOG.filter((st) => {
      const stCanal = config.storeCanals?.[st.id] || st.canal;
      return canalFilter === 'ALL' || stCanal === canalFilter;
    });
  }, [canalFilter, config.storeCanals]);

  useEffect(() => {
    if (storeFilter !== 'ALL') {
      const stillVisible = visibleStores.some((s) => s.id === storeFilter);
      if (!stillVisible) setStoreFilter('ALL');
    }
  }, [visibleStores, storeFilter]);

  useEffect(() => {
    const arr = records.stores[quickStore] || [];
    const row = arr[quickDay - 1];
    if (row) {
      setQuickOperated(row.operated);
      setQuickSales(row.sales > 0 ? String(row.sales) : '');
      setQuickUnits(row.units > 0 ? String(row.units) : '');
      setQuickTickets(row.tickets > 0 ? String(row.tickets) : '');
      setQuickTraffic(row.traffic > 0 ? String(row.traffic) : '');
    }
  }, [quickStore, quickDay, records]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // ============================================================================
  // ACCIONES: SIMULAR DATOS, LIMPIAR, EXPORTAR E IMPORTAR
  // ============================================================================

  const handleSimulateData = () => {
    setConfirmModal({
      title: `Simular datos reales hasta el día ${cutoffDay}/11/2026`,
      message: `Se generarán ventas, unidades, facturas, tráfico y comparativos del Año Pasado (LY) del día 1 al ${cutoffDay} para las ${STORES_CATALOG.length} tiendas (FQ y Q), sincronizándose automáticamente en la nube.`,
      confirmText: 'Simular datos ahora',
      type: 'primary',
      onConfirm: () => {
        const next = createEmptyStoreRecords();
        for (let d = 0; d < cutoffDay; d++) {
          const dayNum = d + 1;
          let totalDaySales = 0;
          let totalDayUnits = 0;
          let totalDayTickets = 0;
          let totalDayTraffic = 0;

          STORES_CATALOG.forEach((st, sIdx) => {
            const pptoDay = STORE_DAILY_PPTO[st.id][d] || 0;
            const baseBias = 0.90 + ((sIdx * 3) % 14) / 100;
            const dailyWave = (((dayNum * (sIdx + 3)) % 11) - 5) / 100;
            const mult = Math.max(0.75, baseBias + dailyWave);

            const sales = Math.round(pptoDay * mult);
            const avgPrice = 96000 + ((sIdx * 2300) % 12000);
            const units = Math.max(1, Math.round(sales / avgPrice));
            const apfSim = 1.82 + ((sIdx * 4) % 28) / 100;
            const tickets = Math.max(1, Math.round(units / apfSim));
            const convSim = 0.185 + ((sIdx * 3) % 35) / 1000;
            const traffic = Math.max(tickets + 8, Math.round(tickets / convSim));

            next.stores[st.id][d] = {
              day: dayNum,
              operated: true,
              ppto: pptoDay,
              sales,
              units,
              tickets,
              traffic,
            };

            totalDaySales += sales;
            totalDayUnits += units;
            totalDayTickets += tickets;
            totalDayTraffic += traffic;
          });

          next.ly[d] = {
            day: dayNum,
            salesLY: Math.round(totalDaySales * 0.92),
            unitsLY: Math.round(totalDayUnits * 0.93),
            ticketsLY: Math.round(totalDayTickets * 0.94),
            trafficLY: Math.round(totalDayTraffic * 0.97),
          };
        }
        setRecords(next);
        setConfirmModal(null);
        showToast(`Datos simulados cargados del 1 al ${cutoffDay} de noviembre.`);
      },
    });
  };

  const handleClearSales = () => {
    setConfirmModal({
      title: 'Limpiar ventas y volver al estado inicial en blanco',
      message:
        'Se dejarán en cero todas las ventas, unidades, facturas, tráfico y datos de año pasado en la nube, conservando intactos los presupuestos oficiales de todas las tiendas FQ y Q.',
      confirmText: 'Limpiar ventas',
      type: 'danger',
      onConfirm: () => {
        setRecords(createEmptyStoreRecords());
        setConfirmModal(null);
        showToast('Ventas limpiadas. Dashboard en estado inicial.');
      },
    });
  };

  const handleExportCSV = () => {
    const storeHeaders = STORES_CATALOG.flatMap((st) => [
      `${st.id} Ppto`,
      `${st.id} Venta`,
      `${st.id} Unidades`,
      `${st.id} Facturas`,
      `${st.id} Trafico`,
    ]);

    const headers = [
      'Fecha',
      'Dia',
      'Semana',
      'Evento Comercial',
      ...storeHeaders,
      'Zona Ppto',
      'Zona Venta',
      'Venta LY',
    ];

    const rows = [headers.join(';')];
    for (let d = 0; d < 30; d++) {
      const meta = getDayMetadata(d + 1, config.holidays, eventsMap);
      let zonePpto = 0;
      let zoneSales = 0;

      const storeCells = STORES_CATALOG.flatMap((st) => {
        const r = records.stores[st.id][d];
        zonePpto += r.ppto;
        zoneSales += r.sales;
        return [
          r.ppto.toFixed(2).replace('.', ','),
          r.sales,
          r.units,
          r.tickets,
          r.traffic,
        ];
      });

      const ly = records.ly[d];
      rows.push(
        [
          meta.dateStr,
          meta.dayName,
          meta.week,
          `"${meta.event}"`,
          ...storeCells,
          zonePpto.toFixed(2).replace('.', ','),
          zoneSales,
          ly.salesLY,
        ].join(';')
      );
    }

    const blob = new Blob(['\uFEFF' + rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Zona_FQ_Q_PPTO_v3_Corte_${cutoffDay}_Nov.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Reporte CSV exportado correctamente.');
  };

  const handleExportJSON = () => {
    const payload = {
      version: 'Zona_FQ_Q_PPTO_v3',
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
    a.download = `Respaldo_Zona_FQ_Q_PPTO_v3.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado.');
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (parsed?.records?.stores) {
          if (parsed.config) {
            setConfig({
              ...INITIAL_CONFIG,
              ...parsed.config,
              storeNames: {
                ...INITIAL_CONFIG.storeNames,
                ...(parsed.config.storeNames || {}),
              },
              storeCanals: {
                ...INITIAL_CONFIG.storeCanals,
                ...(parsed.config.storeCanals || {}),
              },
            });
          }
          setRecords(normalizeStoreRecords(parsed.records));
          if (parsed.eventsMap) setEventsMap(parsed.eventsMap);
          showToast('Respaldo JSON restaurado y sincronizado en la nube.');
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

  const handleCopyWhatsAppReport = async () => {
    const canalTitle = CANAL_LABELS[canalFilter] || canalFilter;
    const scopeTitle =
      storeFilter === 'ALL'
        ? `${canalTitle} (${visibleStores.length} tiendas)`
        : config.storeNames[storeFilter] || storeFilter;

    const cutoffDateStr = `${String(cutoffDay).padStart(2, '0')}/${String(
      config.monthNum
    ).padStart(2, '0')}/${config.year}`;

    const lines = [
      `📊 *REPORTE EJECUTIVO · ${canalTitle}*`,
      `📅 *Mes:* ${config.monthName} ${config.year} | *Corte:* ${cutoffDateStr}`,
      `👤 *Líder:* ${config.leader}`,
      `🏪 *Vista:* ${scopeTitle}`,
      ``,
      `💰 *1. CUMPLIMIENTO & PRESUPUESTO*`,
      `• Ppto Mes: *${fmtMillions(analytics.monthPpto, 1)}*`,
      `• Ppto Acumulado al corte: *${fmtMillions(analytics.cumPptoCutoff, 1)}*`,
      `• Venta Acumulada: *${fmtMillions(analytics.cumSalesCutoff, 1)}*`,
      `• % Cumplimiento Acum.: *${fmtPct(analytics.cumCompliance, 1)}*`,
      `• Deuda (−) / Colchón (+): *${fmtMillions(analytics.cumDebt, 1, true)}*`,
      `• Día de corte (${cutoffDateStr}): Venta *${fmtCOP(
        analytics.cutoffRow.sales
      )}* vs Ppto *${fmtCOP(analytics.cutoffRow.ppto)}* (*${fmtPct(
        analytics.cutoffRow.complianceDay,
        1
      )}*)`,
      ``,
      `🎯 *2. KPIs COMERCIALES (REAL VS DESEADO)*`,
      `• Conversión: *${fmtPct(analytics.cumConversion, 1)}* (Meta: ${fmtPct(
        config.targetConversion,
        1
      )})`,
      `• APF (Art./Fact.): *${fmtDec(analytics.cumAPF, 2)}* (Meta: ${fmtDec(
        config.targetAPF,
        2
      )})`,
      `• PPF (Prom./Fact.): *${
        analytics.cumTicketsCutoff > 0 ? fmtCOP(analytics.cumPPF) : '$0'
      }* (Meta: ${fmtCOP(config.targetPPF)})`,
      `• PPA (Precio/Art.): *${
        analytics.cumUnitsCutoff > 0 ? fmtCOP(analytics.cumPPA) : '$0'
      }* (Meta: ${fmtCOP(analytics.ppaTarget)})`,
      `• Tráfico: *${fmtInt(analytics.cumTrafficCutoff)}* | Facturas: *${fmtInt(
        analytics.cumTicketsCutoff
      )}* | Unidades: *${fmtInt(analytics.cumUnitsCutoff)}*`,
      ``,
      `⚠️ *3. VENTA PERDIDA REAL (−) / A FAVOR (+)*`,
      `• Por Conversión: *${fmtMillions(analytics.impactConv, 2, true)}*`,
      `• Por APF: *${fmtMillions(analytics.impactAPF, 2, true)}*`,
      `• Por PPF: *${fmtMillions(analytics.impactPPF, 2, true)}*`,
      `• Total (3 palancas): *${fmtMillions(analytics.impactAllThree, 1, true)}*`,
      `• Foco principal: *${
        analytics.topLosingLever
          ? `${analytics.topLosingLever.name} (${fmtMillions(
              analytics.topLosingLever.impact,
              1
            )})`
          : 'Todos en meta'
      }*`,
    ];

    if (storeFilter === 'ALL') {
      lines.push(``, `🏬 *4. DESGLOSE POR TIENDA AL CORTE (${visibleStores.length} TIENDAS)*`);
      analytics.storesList.forEach((st) => {
        lines.push(
          `▪️ *[${st.canal}] ${st.name}*: Venta *${fmtMillions(st.sales, 1)}* / Ppto ${fmtMillions(
            st.ppto,
            1
          )} (*${fmtPct(st.compliance, 1)}*) · Conv ${fmtPct(
            st.conversion,
            1
          )} | APF ${fmtDec(st.apf, 2)} | PPF ${fmtCOP(st.ppf)}`
        );
      });
    }

    const reportText = lines.join('\n');

    let copied = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(reportText);
        copied = true;
      }
    } catch (e) {
      copied = false;
    }

    if (!copied) {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = reportText;
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        textArea.style.top = '0';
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
      setCopiedWhatsApp(true);
      showToast('Reporte ejecutivo copiado y listo para pegar en WhatsApp.');
      setTimeout(() => setCopiedWhatsApp(false), 2500);
    } else {
      showToast('No se pudo acceder al portapapeles automáticamente.');
    }
  };

  // ============================================================================
  // MOTOR DE CÁLCULOS FINANCIEROS Y COMERCIALES (FILTRADO POR FQ / Q / TIENDA)
  // ============================================================================

  const analytics = useMemo(() => {
    const convTargetFrac = (Number(config.targetConversion) || 20) / 100;
    const apfTarget = Number(config.targetAPF) || 2.0;
    const ppfTarget = Number(config.targetPPF) || 200000;
    const ppaTarget = apfTarget > 0 ? ppfTarget / apfTarget : 100000;

    const activeStores =
      storeFilter !== 'ALL'
        ? visibleStores.filter((s) => s.id === storeFilter)
        : visibleStores;

    let cumPpto = 0;
    let cumSales = 0;
    let cumPptoScope = 0;
    let cumSalesScope = 0;

    const daily = Array.from({ length: 30 }, (_, idx) => {
      const day = idx + 1;
      const meta = getDayMetadata(day, config.holidays, eventsMap);
      const ly = records.ly[idx];

      // Total consolidado del canal seleccionado (FQ, Q o Todos)
      let scopePpto = 0;
      let scopeSales = 0;
      let scopeUnits = 0;
      let scopeTickets = 0;
      let scopeTraffic = 0;

      visibleStores.forEach((st) => {
        const r = records.stores[st.id]?.[idx] || {
          ppto: 0,
          sales: 0,
          units: 0,
          tickets: 0,
          traffic: 0,
        };
        scopePpto += r.ppto;
        scopeSales += r.sales;
        scopeUnits += r.units;
        scopeTickets += r.tickets;
        scopeTraffic += r.traffic;
      });

      cumPptoScope += scopePpto;
      cumSalesScope += scopeSales;

      // Vista activa (canal completo o tienda específica)
      let ppto = scopePpto;
      let sales = scopeSales;
      let units = scopeUnits;
      let tickets = scopeTickets;
      let traffic = scopeTraffic;

      if (storeFilter !== 'ALL' && records.stores[storeFilter]) {
        const sr = records.stores[storeFilter][idx];
        ppto = sr.ppto;
        sales = sr.sales;
        units = sr.units;
        tickets = sr.tickets;
        traffic = sr.traffic;
      }

      cumPpto += ppto;
      cumSales += sales;

      const complianceDay = ppto > 0 ? (sales / ppto) * 100 : 0;
      const complianceCum = cumPpto > 0 ? (cumSales / cumPpto) * 100 : 0;
      const debtDay = sales - ppto;
      const debtCum = cumSales - cumPpto;

      const conversion = traffic > 0 ? (tickets / traffic) * 100 : 0;
      const apf = tickets > 0 ? units / tickets : 0;
      const ppf = tickets > 0 ? sales / tickets : 0;
      const ppa = units > 0 ? sales / units : 0;

      const hasData = sales > 0 || tickets > 0 || traffic > 0;
      const lostConv =
        traffic > 0 && tickets > 0
          ? (tickets - traffic * convTargetFrac) * ppf
          : 0;
      const lostAPF =
        tickets > 0 && units > 0
          ? (units - tickets * apfTarget) * ppa
          : 0;
      const lostPPF =
        tickets > 0 && sales > 0
          ? sales - tickets * ppfTarget
          : 0;
      const lostAllThree =
        traffic > 0 && hasData
          ? sales - traffic * convTargetFrac * ppfTarget
          : 0;

      return {
        ...meta,
        ly,
        salesLY: ly?.salesLY || 0,
        unitsLY: ly?.unitsLY || 0,
        ticketsLY: ly?.ticketsLY || 0,
        trafficLY: ly?.trafficLY || 0,
        zonePpto: scopePpto,
        zoneSales: scopeSales,
        zoneUnits: scopeUnits,
        zoneTickets: scopeTickets,
        zoneTraffic: scopeTraffic,
        cumPptoAll: cumPptoScope,
        cumSalesAll: cumSalesScope,
        ppto,
        sales,
        pptoM: Number((ppto / 1_000_000).toFixed(2)),
        salesM: Number((sales / 1_000_000).toFixed(2)),
        units,
        tickets,
        traffic,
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
        lostAllThree,
      };
    });

    const sliceToCutoff = daily.slice(0, cutoffDay);
    const cutoffRow = daily[cutoffDay - 1] || daily[0];

    const monthPpto = daily.reduce((acc, d) => acc + d.ppto, 0);
    const monthZonePpto = daily.reduce((acc, d) => acc + d.zonePpto, 0);

    const cumPptoCutoff = sliceToCutoff.reduce((acc, d) => acc + d.ppto, 0);
    const cumSalesCutoff = sliceToCutoff.reduce((acc, d) => acc + d.sales, 0);
    const cumUnitsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.units, 0);
    const cumTicketsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.tickets, 0);
    const cumTrafficCutoff = sliceToCutoff.reduce((acc, d) => acc + d.traffic, 0);

    const cumCompliance = cumPptoCutoff > 0 ? (cumSalesCutoff / cumPptoCutoff) * 100 : 0;
    const cumDebt = cumSalesCutoff - cumPptoCutoff;

    const cumConversion = cumTrafficCutoff > 0 ? (cumTicketsCutoff / cumTrafficCutoff) * 100 : 0;
    const cumAPF = cumTicketsCutoff > 0 ? cumUnitsCutoff / cumTicketsCutoff : 0;
    const cumPPF = cumTicketsCutoff > 0 ? cumSalesCutoff / cumTicketsCutoff : 0;
    const cumPPA = cumUnitsCutoff > 0 ? cumSalesCutoff / cumUnitsCutoff : 0;

    const hasActivityCutoff = cumSalesCutoff > 0 || cumTicketsCutoff > 0 || cumTrafficCutoff > 0;

    const impactConv =
      cumTrafficCutoff > 0 && cumTicketsCutoff > 0
        ? (cumTicketsCutoff - cumTrafficCutoff * convTargetFrac) * cumPPF
        : 0;
    const impactAPF =
      cumTicketsCutoff > 0 && cumUnitsCutoff > 0
        ? (cumUnitsCutoff - cumTicketsCutoff * apfTarget) * cumPPA
        : 0;
    const impactPPF =
      cumTicketsCutoff > 0 && cumSalesCutoff > 0
        ? cumSalesCutoff - cumTicketsCutoff * ppfTarget
        : 0;
    const impactAllThree =
      cumTrafficCutoff > 0 && hasActivityCutoff
        ? cumSalesCutoff - cumTrafficCutoff * convTargetFrac * ppfTarget
        : 0;

    const getLeverStatus = (hasData, impactVal) => {
      if (!hasData) {
        return { label: 'SIN DATOS', tone: 'neutral' };
      }
      if (impactVal >= 0) {
        return { label: 'EN META', tone: 'green' };
      }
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
        status: getLeverStatus(cumTrafficCutoff > 0 && cumTicketsCutoff > 0, impactConv),
      },
      {
        key: 'apf',
        name: 'APF',
        impact: impactAPF,
        actual: cumAPF,
        target: apfTarget,
        simulatedSales: cumSalesCutoff - impactAPF,
        status: getLeverStatus(cumTicketsCutoff > 0 && cumUnitsCutoff > 0, impactAPF),
      },
      {
        key: 'ppf',
        name: 'PPF',
        impact: impactPPF,
        actual: cumPPF,
        target: ppfTarget,
        simulatedSales: cumSalesCutoff - impactPPF,
        status: getLeverStatus(cumTicketsCutoff > 0 && cumSalesCutoff > 0, impactPPF),
      },
    ];

    const losingLevers = levers.filter((l) => l.impact < -1);
    losingLevers.sort((a, b) => a.impact - b.impact);
    const topLosingLever = losingLevers[0] || null;

    const weeklySummary = WEEK_DEFINITIONS.map((w) => {
      const daysInWeek = daily.filter((d) => d.week === w.week);
      const ppto = daysInWeek.reduce((acc, d) => acc + d.ppto, 0);
      const sales = daysInWeek.reduce((acc, d) => acc + d.sales, 0);
      const units = daysInWeek.reduce((acc, d) => acc + d.units, 0);
      const tickets = daysInWeek.reduce((acc, d) => acc + d.tickets, 0);
      const traffic = daysInWeek.reduce((acc, d) => acc + d.traffic, 0);
      return {
        ...w,
        ppto,
        sales,
        pptoM: Number((ppto / 1_000_000).toFixed(1)),
        salesM: Number((sales / 1_000_000).toFixed(1)),
        compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
        debt: sales - ppto,
        units,
        tickets,
        traffic,
      };
    });

    const eventSummary = EVENT_ORDER.map((evName) => {
      const daysInEv = daily.filter((d) => d.event === evName);
      const ppto = daysInEv.reduce((acc, d) => acc + d.ppto, 0);
      const sales = daysInEv.reduce((acc, d) => acc + d.sales, 0);
      const units = daysInEv.reduce((acc, d) => acc + d.units, 0);
      const tickets = daysInEv.reduce((acc, d) => acc + d.tickets, 0);
      const traffic = daysInEv.reduce((acc, d) => acc + d.traffic, 0);
      return {
        event: evName,
        ppto,
        sales,
        pptoM: Number((ppto / 1_000_000).toFixed(1)),
        salesM: Number((sales / 1_000_000).toFixed(1)),
        compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
        debt: sales - ppto,
        units,
        tickets,
        traffic,
      };
    });

    const quincenaSummary = [1, 2].map((q) => {
      const daysInQ = daily.filter((d) => d.quincena === q);
      const ppto = daysInQ.reduce((acc, d) => acc + d.ppto, 0);
      const sales = daysInQ.reduce((acc, d) => acc + d.sales, 0);
      const units = daysInQ.reduce((acc, d) => acc + d.units, 0);
      const tickets = daysInQ.reduce((acc, d) => acc + d.tickets, 0);
      const traffic = daysInQ.reduce((acc, d) => acc + d.traffic, 0);
      return {
        quincenaNum: q,
        label: q === 1 ? 'Quincena 1 (1 al 15)' : 'Quincena 2 (16 al 30)',
        ppto,
        sales,
        compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
        debt: sales - ppto,
        units,
        tickets,
        traffic,
      };
    });

    const dayTypeSummary = ['Entre semana', 'Sábado', 'Domingo', 'Festivo'].map((dt) => {
      const daysInDt = daily.filter((d) => d.dayType === dt);
      const ppto = daysInDt.reduce((acc, d) => acc + d.ppto, 0);
      const sales = daysInDt.reduce((acc, d) => acc + d.sales, 0);
      const units = daysInDt.reduce((acc, d) => acc + d.units, 0);
      const tickets = daysInDt.reduce((acc, d) => acc + d.tickets, 0);
      const traffic = daysInDt.reduce((acc, d) => acc + d.traffic, 0);
      return {
        dayType: dt,
        count: daysInDt.length,
        ppto,
        sales,
        compliance: ppto > 0 ? (sales / ppto) * 100 : 0,
        debt: sales - ppto,
        units,
        tickets,
        traffic,
      };
    });

    const lySlice = records.ly.slice(0, cutoffDay);
    const lySalesCutoff = lySlice.reduce((acc, d) => acc + d.salesLY, 0);
    const lyUnitsCutoff = lySlice.reduce((acc, d) => acc + d.unitsLY, 0);
    const lyTicketsCutoff = lySlice.reduce((acc, d) => acc + d.ticketsLY, 0);
    const lyTrafficCutoff = lySlice.reduce((acc, d) => acc + d.trafficLY, 0);

    const lyConvCutoff = lyTrafficCutoff > 0 ? (lyTicketsCutoff / lyTrafficCutoff) * 100 : 0;
    const lyAPFCutoff = lyTicketsCutoff > 0 ? lyUnitsCutoff / lyTicketsCutoff : 0;
    const lyPPFCutoff = lyTicketsCutoff > 0 ? lySalesCutoff / lyTicketsCutoff : 0;
    const lyPPACutoff = lyUnitsCutoff > 0 ? lySalesCutoff / lyUnitsCutoff : 0;

    const zonePptoCutoff = sliceToCutoff.reduce((acc, d) => acc + d.zonePpto, 0);
    const zoneSalesCutoff = sliceToCutoff.reduce((acc, d) => acc + d.zoneSales, 0);
    const zoneUnitsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.zoneUnits, 0);
    const zoneTicketsCutoff = sliceToCutoff.reduce((acc, d) => acc + d.zoneTickets, 0);
    const zoneTrafficCutoff = sliceToCutoff.reduce((acc, d) => acc + d.zoneTraffic, 0);
    const zoneConvCutoff = zoneTrafficCutoff > 0 ? (zoneTicketsCutoff / zoneTrafficCutoff) * 100 : 0;
    const zoneAPFCutoff = zoneTicketsCutoff > 0 ? zoneUnitsCutoff / zoneTicketsCutoff : 0;
    const zonePPFCutoff = zoneTicketsCutoff > 0 ? zoneSalesCutoff / zoneTicketsCutoff : 0;
    const zonePPACutoff = zoneUnitsCutoff > 0 ? zoneSalesCutoff / zoneUnitsCutoff : 0;

    const varSalesYoY = lySalesCutoff > 0 ? ((zoneSalesCutoff - lySalesCutoff) / lySalesCutoff) * 100 : 0;
    const varUnitsYoY = lyUnitsCutoff > 0 ? ((zoneUnitsCutoff - lyUnitsCutoff) / lyUnitsCutoff) * 100 : 0;
    const varTicketsYoY = lyTicketsCutoff > 0 ? ((zoneTicketsCutoff - lyTicketsCutoff) / lyTicketsCutoff) * 100 : 0;
    const varTrafficYoY = lyTrafficCutoff > 0 ? ((zoneTrafficCutoff - lyTrafficCutoff) / lyTrafficCutoff) * 100 : 0;
    const varConvPP = lyConvCutoff > 0 || zoneConvCutoff > 0 ? zoneConvCutoff - lyConvCutoff : 0;
    const varPPFYoY = lyPPFCutoff > 0 ? ((zonePPFCutoff - lyPPFCutoff) / lyPPFCutoff) * 100 : 0;
    const varAPFYoY = lyAPFCutoff > 0 ? ((zoneAPFCutoff - lyAPFCutoff) / lyAPFCutoff) * 100 : 0;
    const varPPAYoY = lyPPACutoff > 0 ? ((zonePPACutoff - lyPPACutoff) / lyPPACutoff) * 100 : 0;

    const storesList = visibleStores.map((st) => {
      const rows = records.stores[st.id] || [];
      const slice = rows.slice(0, cutoffDay);
      const operatedDays = slice.filter((r) => r.operated).length;
      const monthPptoStore = rows.reduce((acc, r) => acc + r.ppto, 0);
      const ppto = slice.reduce((acc, r) => acc + r.ppto, 0);
      const sales = slice.reduce((acc, r) => acc + r.sales, 0);
      const units = slice.reduce((acc, r) => acc + r.units, 0);
      const tickets = slice.reduce((acc, r) => acc + r.tickets, 0);
      const traffic = slice.reduce((acc, r) => acc + r.traffic, 0);
      const compliance = ppto > 0 ? (sales / ppto) * 100 : 0;
      const debt = sales - ppto;
      const conversion = traffic > 0 ? (tickets / traffic) * 100 : 0;
      const apf = tickets > 0 ? units / tickets : 0;
      const ppf = tickets > 0 ? sales / tickets : 0;
      const ppa = units > 0 ? sales / units : 0;
      const share = zoneSalesCutoff > 0 ? (sales / zoneSalesCutoff) * 100 : 0;

      return {
        id: st.id,
        canal: config.storeCanals?.[st.id] || st.canal,
        name: config.storeNames[st.id] || st.name,
        operatedDays,
        monthPptoStore,
        ppto,
        sales,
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
      };
    });

    const storesWithSales = storesList.filter((s) => s.sales > 0);
    const bestSalesStore =
      storesWithSales.length > 0
        ? [...storesWithSales].sort((a, b) => b.sales - a.sales)[0]
        : null;
    const bestCompStore =
      storesWithSales.length > 0
        ? [...storesWithSales].sort((a, b) => b.compliance - a.compliance)[0]
        : null;
    const bestConvStore =
      storesWithSales.filter((s) => s.conversion > 0).length > 0
        ? [...storesWithSales].sort((a, b) => b.conversion - a.conversion)[0]
        : null;
    const bestPPFStore =
      storesWithSales.filter((s) => s.ppf > 0).length > 0
        ? [...storesWithSales].sort((a, b) => b.ppf - a.ppf)[0]
        : null;
    const avgSalesPerStore =
      visibleStores.length > 0 ? zoneSalesCutoff / visibleStores.length : 0;

    const warnings = [];
    STORES_CATALOG.forEach((st) => {
      const storeLabel = config.storeNames[st.id] || st.id;
      (records.stores[st.id] || []).forEach((r) => {
        if (r.sales > 0 && (r.tickets <= 0 || r.traffic <= 0)) {
          warnings.push(`${storeLabel} Día ${r.day}: Venta registrada sin facturas o tráfico.`);
        }
        if (!r.operated && r.sales > 0) {
          warnings.push(`${storeLabel} Día ${r.day}: Marcado como NO operó pero tiene venta.`);
        }
      });
    });

    return {
      activeStores,
      daily,
      cutoffRow,
      monthPpto,
      monthZonePpto,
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
      impactAllThree,
      levers,
      topLosingLever,
      weeklySummary,
      eventSummary,
      quincenaSummary,
      dayTypeSummary,
      zonePptoCutoff,
      zoneSalesCutoff,
      zoneUnitsCutoff,
      zoneTicketsCutoff,
      zoneTrafficCutoff,
      zoneConvCutoff,
      zoneAPFCutoff,
      zonePPFCutoff,
      zonePPACutoff,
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
      storesList,
      storesWithSales,
      bestSalesStore,
      bestCompStore,
      bestConvStore,
      bestPPFStore,
      avgSalesPerStore,
      warnings,
    };
  }, [records, config, eventsMap, cutoffDay, storeFilter, visibleStores]);

  // ============================================================================
  // DATOS ORDENABLES PARA TODAS LAS TABLAS (1 CLIC POR COLUMNA)
  // ============================================================================

  const storesSummaryRanked = useMemo(() => {
    const sorted = [...analytics.storesList].sort((a, b) => b.sales - a.sales);
    return sorted.map((s, idx) => ({ ...s, rank: idx + 1 }));
  }, [analytics.storesList]);

  const storeDetailFlatRows = useMemo(() => {
    return visibleStores
      .filter((st) => storeTabFilter === 'ALL' || storeTabFilter === st.id)
      .flatMap((st) =>
        (records.stores[st.id] || []).map((r, idx) => {
          const meta = getDayMetadata(r.day, config.holidays, eventsMap);
          const comp = r.ppto > 0 ? (r.sales / r.ppto) * 100 : 0;
          const conv = r.traffic > 0 ? (r.tickets / r.traffic) * 100 : 0;
          const apf = r.tickets > 0 ? r.units / r.tickets : 0;
          const ppf = r.tickets > 0 ? r.sales / r.tickets : 0;
          const ppa = r.units > 0 ? r.sales / r.units : 0;
          const debt = r.sales - r.ppto;
          return {
            ...r,
            idx,
            storeId: st.id,
            canal: config.storeCanals?.[st.id] || st.canal,
            storeName: config.storeNames[st.id] || st.name,
            dateStr: meta.dateStr,
            dayName: meta.dayName,
            comp,
            conv,
            apf,
            ppf,
            ppa,
            debt,
          };
        })
      );
  }, [visibleStores, storeTabFilter, records.stores, config, eventsMap]);

  const semaforoSort = useSortableRows(analytics.levers);
  const weeklySort = useSortableRows(analytics.weeklySummary);
  const eventSort = useSortableRows(analytics.eventSummary);
  const quincenaSort = useSortableRows(analytics.quincenaSummary);
  const dayTypeSort = useSortableRows(analytics.dayTypeSummary);
  const capturaSort = useSortableRows(analytics.daily, 'day', 'asc');
  const storesSummarySort = useSortableRows(storesSummaryRanked, 'rank', 'asc');
  const storeDetailSort = useSortableRows(storeDetailFlatRows);
  const leversDetailSort = useSortableRows(analytics.levers);
  const dailyLostSort = useSortableRows(analytics.daily, 'day', 'asc');
  const paramsCalendarSort = useSortableRows(analytics.daily, 'day', 'asc');

  // ============================================================================
  // HANDLERS DE EDICIÓN EN TABLAS Y PARÁMETROS
  // ============================================================================

  const handleStoreCellEdit = (storeId, dayIdx, field, value) => {
    setRecords((prev) => {
      const copy = [...prev.stores[storeId]];
      copy[dayIdx] = {
        ...copy[dayIdx],
        [field]: field === 'operated' ? Boolean(value) : Math.max(0, Number(value) || 0),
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

  const handleLYCellEdit = (dayIdx, field, value) => {
    setRecords((prev) => {
      const copy = [...prev.ly];
      copy[dayIdx] = {
        ...copy[dayIdx],
        [field]: Math.max(0, Number(value) || 0),
      };
      return { ...prev, ly: copy };
    });
  };

  const handleQuickSave = (e) => {
    e.preventDefault();
    setRecords((prev) => {
      const copy = [...prev.stores[quickStore]];
      copy[quickDay - 1] = {
        ...copy[quickDay - 1],
        operated: quickOperated,
        sales: Math.max(0, Number(quickSales) || 0),
        units: Math.max(0, Number(quickUnits) || 0),
        tickets: Math.max(0, Number(quickTickets) || 0),
        traffic: Math.max(0, Number(quickTraffic) || 0),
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
    showToast(`Guardado y sincronizado: ${label} - Día ${quickDay}/11/2026`);
  };

  // ============================================================================
  // RENDERIZADO DE LA APLICACIÓN EJECUTIVA
  // ============================================================================

  const activeCanalTitle = CANAL_LABELS[canalFilter] || canalFilter;
  const activeStoreTitleSuffix =
    storeFilter !== 'ALL'
      ? ` · ${config.storeNames[storeFilter] || storeFilter}`
      : ` · ${activeCanalTitle}`;

  const cutoffDateFormatted = `${String(cutoffDay).padStart(2, '0')}/${String(
    config.monthNum
  ).padStart(2, '0')}/${config.year}`;

  const activeScopeLabel =
    storeFilter === 'ALL'
      ? `${activeCanalTitle} (${visibleStores.length} tiendas)`
      : config.storeNames[storeFilter] || storeFilter;

  // Barra reutilizable de filtros Canal (FQ / Q) + Tienda
  const renderScopeFilterBar = () => (
    <div className="grid grid-cols-1 md:grid-cols-12 items-stretch bg-slate-50 border-t border-slate-200">
      <div className="md:col-span-2 bg-[#0F172A] text-white px-4 py-2.5 flex items-center font-extrabold text-xs uppercase tracking-wider">
        CANAL (FQ / Q):
      </div>
      <div className="md:col-span-3 bg-sky-50 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
        <select
          value={canalFilter}
          onChange={(e) => setCanalFilter(e.target.value)}
          className="w-full bg-transparent text-slate-950 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
        >
          <option value="ALL">Todos (FQ + Q · {STORES_CATALOG.length} tiendas)</option>
          <option value="FQ">FQ · Franquicia Quest</option>
          <option value="Q">Q · Quest</option>
        </select>
      </div>

      <div className="md:col-span-2 bg-[#1E293B] text-white px-4 py-2.5 flex items-center font-extrabold text-xs uppercase tracking-wider">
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
              [{config.storeCanals?.[st.id] || st.canal}] {config.storeNames[st.id] || st.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-950 font-sans pb-14 tabular-nums">
      {/* TOAST DE NOTIFICACIÓN */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-2xl border border-sky-400/40">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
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
                <h3 className="text-base font-bold text-slate-950">{confirmModal.title}</h3>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                  {confirmModal.message}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 mt-6">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className={`px-4 py-2 text-sm font-bold text-white rounded-xl transition-colors ${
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

      {/* BARRA SUPERIOR DE ACCIONES Y NAVEGACIÓN DE LAS 6 PESTAÑAS */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6">
          <div className="py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-extrabold bg-[#0F172A] text-white tracking-wide">
                Zona_FQ_Q_PPTO_v3
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                  syncStatus === 'synced'
                    ? 'bg-emerald-50 text-[#059669] border-emerald-200'
                    : syncStatus === 'saving' || syncStatus === 'connecting'
                    ? 'bg-sky-50 text-slate-950 border-sky-200'
                    : 'bg-rose-50 text-[#E11D48] border-rose-200'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {syncStatus === 'synced'
                  ? 'Nube sincronizada'
                  : syncStatus === 'saving'
                  ? 'Guardando...'
                  : syncStatus === 'connecting'
                  ? 'Conectando...'
                  : 'Sin conexión nube'}
              </span>
              <span className="hidden lg:inline text-xs text-slate-900 font-semibold">
                Seguimiento Comercial FQ (Franquicia Quest) & Q (Quest)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                onClick={handleCopyWhatsAppReport}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white shadow-xs transition-all cursor-pointer ${
                  copiedWhatsApp
                    ? 'bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-300'
                    : 'bg-[#059669] hover:bg-emerald-700'
                }`}
                title="Copiar resumen ejecutivo formateado para WhatsApp"
              >
                {copiedWhatsApp ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Reporte WhatsApp</span>
                  </>
                )}
              </button>

              <button
                onClick={handleSimulateData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0284C7] hover:bg-sky-700 text-white shadow-xs transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Simular datos hasta corte ({cutoffDay} Nov)</span>
              </button>

              <button
                onClick={handleClearSales}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-rose-50 text-slate-900 hover:text-[#E11D48] border border-slate-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar ventas</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-950 border border-slate-300 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#0F172A]" />
                <span>Exportar CSV</span>
              </button>

              <button
                onClick={handleExportJSON}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-950 border border-slate-300 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-sky-600" />
                <span className="hidden sm:inline">Respaldo JSON</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-950 border border-slate-300 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-slate-950" />
                <span className="hidden sm:inline">Importar JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportJSON}
                className="hidden"
              />
            </div>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto pt-1.5 no-scrollbar">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'resumen', label: 'Resumen Zona', icon: FileSpreadsheet },
              { id: 'captura', label: 'Captura', icon: Table2 },
              { id: 'tiendas', label: 'Venta por Tienda', icon: Store },
              { id: 'perdida', label: 'Venta Perdida Real', icon: Target },
              { id: 'parametros', label: 'Parámetros', icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-lg border-t border-x transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                      : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200/70 hover:text-slate-950'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* CONTENEDOR CENTRAL */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 mt-4">
        {/* ====================================================================
            PESTAÑA 1: DASHBOARD EJECUTIVO
           ==================================================================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-5">
            <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 bg-white">
              <div className="bg-[#0F172A] text-white px-5 py-3.5">
                <h1 className="text-lg sm:text-2xl font-extrabold tracking-wide uppercase">
                  DASHBOARD EJECUTIVO · {config.zoneCode}
                  {activeStoreTitleSuffix}
                </h1>
              </div>

              <div className="bg-[#1E293B] text-slate-100 px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="font-medium tracking-wide">
                  <span className="font-bold text-white">{config.monthName}</span> · Líder:{' '}
                  <span className="font-semibold text-white">{config.leader}</span> · Corte:{' '}
                  <span className="font-bold text-sky-300">{cutoffDateFormatted}</span>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="cutoff-select" className="text-xs font-semibold text-slate-200">
                    Día de corte:
                  </label>
                  <select
                    id="cutoff-select"
                    value={cutoffDay}
                    onChange={(e) => setCutoffDay(Number(e.target.value))}
                    className="bg-white text-slate-950 font-bold text-xs px-2.5 py-1 rounded border border-slate-300 focus:outline-none cursor-pointer"
                  >
                    {Array.from({ length: 30 }, (_, i) => {
                      const d = i + 1;
                      const meta = getDayMetadata(d, config.holidays, eventsMap);
                      return (
                        <option key={d} value={d}>
                          {meta.dateStr} ({meta.dayName})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div
                className={`px-5 py-1.5 text-xs font-bold flex items-center justify-between border-b border-slate-200 ${
                  analytics.warnings.length === 0
                    ? 'bg-emerald-50 text-[#059669]'
                    : 'bg-rose-50 text-[#E11D48]'
                }`}
              >
                <span>
                  {analytics.warnings.length === 0
                    ? 'Controles: OK'
                    : `Controles: ${analytics.warnings.length} alerta(s) de captura detectada(s)`}
                </span>
                <span className="text-[11px] font-semibold text-slate-950">
                  Cálculos acumulados del 01/11/{config.year} al {cutoffDateFormatted}
                </span>
              </div>

              {renderScopeFilterBar()}
            </div>

            {/* BLOQUE 1 DE 6 KPI CARDS (NEGRO INFORMATIVO / ROJO NEGATIVO / VERDE POSITIVO) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  PPTO ACUMULADO
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {fmtMillions(analytics.cumPptoCutoff, 1)}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  Ppto del mes:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtMillions(analytics.monthPpto, 1)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  VENTA ACUMULADA
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {fmtMillions(analytics.cumSalesCutoff, 1)}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  Día de corte:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtMillions(analytics.cutoffRow.sales, 2)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  % CUMPLIMIENTO
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {fmtPct(analytics.cumCompliance, 1)}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  Del día:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtPct(analytics.cutoffRow.complianceDay, 1)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  DEUDA (−) / COLCHÓN (+) VS PPTO
                </div>
                <div className={`text-2xl font-black mt-1.5 ${getSignedTextColor(analytics.cumDebt)}`}>
                  {fmtMillions(analytics.cumDebt, 1, true)}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  {analytics.cutoffRow.debtDay < 0 ? 'Deuda del día: ' : 'Colchón del día: '}
                  <span className={`font-bold ${getSignedTextColor(analytics.cutoffRow.debtDay)}`}>
                    {fmtMillions(analytics.cutoffRow.debtDay, 1, true)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  VENTA PERDIDA (−) / A FAVOR (+) REAL
                </div>
                <div
                  className={`text-2xl font-black mt-1.5 ${getSignedTextColor(
                    analytics.impactAllThree
                  )}`}
                >
                  {fmtMillions(analytics.impactAllThree, 1, true)}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  Conv. + APF + PPF a la meta
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  MAYOR PALANCA
                </div>
                <div
                  className={`text-xl sm:text-2xl font-black mt-1.5 ${
                    analytics.topLosingLever ? 'text-[#E11D48]' : 'text-slate-950'
                  }`}
                >
                  {analytics.topLosingLever ? analytics.topLosingLever.name : 'Todos en meta'}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  {analytics.topLosingLever ? (
                    <span>
                      Pérdida:{' '}
                      <strong className="text-[#E11D48]">
                        {fmtMillions(analytics.topLosingLever.impact, 1)}
                      </strong>
                    </span>
                  ) : (
                    'Sin venta perdida'
                  )}
                </div>
              </div>
            </div>

            {/* BLOQUE 2 DE 6 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  {storeFilter === 'ALL' ? 'CONVERSIÓN' : 'CONVERSIÓN TIENDA'}
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {fmtPct(analytics.cumConversion, 1)}
                </div>
                <div className="text-xs mt-1.5 font-semibold min-h-[16px]">
                  {analytics.cumTrafficCutoff > 0 && analytics.cumTicketsCutoff > 0 ? (
                    <span className={getSignedTextColor(analytics.impactConv)}>
                      {analytics.impactConv < 0 ? '▼ Venta perdida ' : '▲ A favor '}
                      {fmtMillions(analytics.impactConv, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-950">Meta: {fmtPct(config.targetConversion, 1)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  APF (ART. POR FACTURA)
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {fmtDec(analytics.cumAPF, 2)}
                </div>
                <div className="text-xs mt-1.5 font-semibold min-h-[16px]">
                  {analytics.cumTicketsCutoff > 0 && analytics.cumUnitsCutoff > 0 ? (
                    <span className={getSignedTextColor(analytics.impactAPF)}>
                      {analytics.impactAPF < 0 ? '▼ Venta perdida ' : '▲ A favor '}
                      {fmtMillions(analytics.impactAPF, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-950">Meta: {fmtDec(config.targetAPF, 2)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  PPF (PROM. POR FACTURA)
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {analytics.cumTicketsCutoff > 0 ? fmtCOP(analytics.cumPPF) : '-'}
                </div>
                <div className="text-xs mt-1.5 font-semibold min-h-[16px]">
                  {analytics.cumTicketsCutoff > 0 && analytics.cumSalesCutoff > 0 ? (
                    <span className={getSignedTextColor(analytics.impactPPF)}>
                      {analytics.impactPPF < 0 ? '▼ Venta perdida ' : '▲ A favor '}
                      {fmtMillions(analytics.impactPPF, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-950">Meta: {fmtCOP(config.targetPPF)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  PPA (PRECIO POR ARTÍCULO)
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {analytics.cumUnitsCutoff > 0 ? fmtCOP(analytics.cumPPA) : '-'}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  Deseado:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtThousandsK(analytics.ppaTarget)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  TRÁFICO ACUMULADO
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {fmtInt(analytics.cumTrafficCutoff, true)}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  Visitas acumuladas al corte
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  FACTURAS ACUMULADAS
                </div>
                <div className="text-2xl font-black text-slate-950 mt-1.5">
                  {fmtInt(analytics.cumTicketsCutoff, true)}
                </div>
                <div className="text-xs text-slate-950 mt-1.5 font-medium">
                  Unidades:{' '}
                  <span className="font-bold text-slate-950">
                    {fmtInt(analytics.cumUnitsCutoff)}
                  </span>
                </div>
              </div>
            </div>

            {/* ================================================================
                PRIMERA IMAGEN: SIN ACUMULADO · AMPLIADO A ANCHO COMPLETO CON ETIQUETAS
               ================================================================ */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                EVOLUCIÓN DIARIA: PRESUPUESTO VS VENTA POR DÍA ($)
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <h3 className="text-center text-base sm:text-lg font-extrabold text-slate-950 mb-4">
                  Ppto vs Venta por día ($M)
                </h3>
                <div className="h-96 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.daily}
                      margin={{ top: 34, right: 15, left: 10, bottom: 28 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="shortLabel"
                        angle={-90}
                        textAnchor="end"
                        interval={0}
                        height={52}
                        tick={{ fill: '#09090B', fontSize: 11, fontWeight: 600 }}
                      />
                      <YAxis
                        tickFormatter={(v) => `$${Math.round(v / 1_000_000)}M`}
                        tick={{ fill: '#09090B', fontSize: 11 }}
                        width={52}
                      />
                      <Tooltip
                        formatter={(val, name) => [fmtCOP(val), name]}
                        labelFormatter={(l) => `Fecha: ${l} Nov`}
                        contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                      <Bar dataKey="ppto" name="Ppto del día" fill="#64748B" radius={[3, 3, 0, 0]}>
                        <LabelList
                          dataKey="ppto"
                          position="top"
                          angle={-90}
                          offset={14}
                          formatter={(v) => (v > 0 ? `${(v / 1_000_000).toFixed(1)}M` : '')}
                          style={{ fill: '#09090B', fontSize: 9, fontWeight: 700 }}
                        />
                      </Bar>
                      <Bar dataKey="sales" name="Venta" fill="#0284C7" radius={[3, 3, 0, 0]}>
                        <LabelList
                          dataKey="sales"
                          position="top"
                          angle={-90}
                          offset={14}
                          formatter={(v) => (v > 0 ? `${(v / 1_000_000).toFixed(1)}M` : '')}
                          style={{ fill: '#0284C7', fontSize: 9, fontWeight: 800 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* ================================================================
                SEGUNDA IMAGEN: CUMPLIMIENTO POR SEMANA Y EVENTO CON ETIQUETAS
               ================================================================ */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                CUMPLIMIENTO POR SEMANA Y POR EVENTO
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                    Ppto vs Venta por semana ($M)
                  </h3>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.weeklySummary}
                        margin={{ top: 24, right: 15, left: 5, bottom: 15 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: '#09090B', fontSize: 11, fontWeight: 700 }}
                          interval={0}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${v.toFixed(0)}M`}
                          tick={{ fill: '#09090B', fontSize: 11 }}
                          width={48}
                        />
                        <Tooltip
                          formatter={(val, name) => [`$${Number(val).toFixed(1)}M`, name]}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                        <Bar dataKey="pptoM" name="Ppto ($M)" fill="#64748B" maxBarSize={44} radius={[4, 4, 0, 0]}>
                          <LabelList
                            dataKey="pptoM"
                            position="top"
                            formatter={(v) => (v > 0 ? `$${v}M` : '')}
                            style={{ fill: '#09090B', fontSize: 10, fontWeight: 700 }}
                          />
                        </Bar>
                        <Bar dataKey="salesM" name="Venta ($M)" fill="#0284C7" maxBarSize={44} radius={[4, 4, 0, 0]}>
                          <LabelList
                            dataKey="salesM"
                            position="top"
                            formatter={(v) => (v > 0 ? `$${v}M` : '')}
                            style={{ fill: '#0284C7', fontSize: 10, fontWeight: 800 }}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                    Ppto vs Venta por evento comercial ($M)
                  </h3>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.eventSummary}
                        margin={{ top: 24, right: 15, left: 5, bottom: 35 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="event"
                          tick={{ fill: '#09090B', fontSize: 10, fontWeight: 700 }}
                          interval={0}
                          angle={-15}
                          textAnchor="end"
                          height={52}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${v.toFixed(0)}M`}
                          tick={{ fill: '#09090B', fontSize: 11 }}
                          width={48}
                        />
                        <Tooltip
                          formatter={(val, name) => [`$${Number(val).toFixed(1)}M`, name]}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                        <Bar dataKey="pptoM" name="Ppto ($M)" fill="#64748B" maxBarSize={40} radius={[4, 4, 0, 0]}>
                          <LabelList
                            dataKey="pptoM"
                            position="top"
                            formatter={(v) => (v > 0 ? `$${v}M` : '')}
                            style={{ fill: '#09090B', fontSize: 10, fontWeight: 700 }}
                          />
                        </Bar>
                        <Bar dataKey="salesM" name="Venta ($M)" fill="#4F46E5" maxBarSize={40} radius={[4, 4, 0, 0]}>
                          <LabelList
                            dataKey="salesM"
                            position="top"
                            formatter={(v) => (v > 0 ? `$${v}M` : '')}
                            style={{ fill: '#4F46E5', fontSize: 10, fontWeight: 800 }}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* ================================================================
                TERCERA IMAGEN: CURVAS INDIVIDUALES SIN VS · AMPLIADAS CON ETIQUETAS
               ================================================================ */}
            <div className="space-y-4">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                COMPORTAMIENTO DIARIO DE KPIs (CURVA DE TENDENCIA)
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                    Tendencia diaria: Conversión (%)
                  </h3>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={analytics.daily.map((d) => ({
                          label: d.shortLabel,
                          valor: Number(d.conversion.toFixed(1)),
                        }))}
                        margin={{ top: 24, right: 20, left: 5, bottom: 28 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          angle={-90}
                          textAnchor="end"
                          interval={0}
                          height={50}
                          tick={{ fill: '#09090B', fontSize: 10, fontWeight: 600 }}
                        />
                        <YAxis
                          tickFormatter={(v) => `${v}%`}
                          tick={{ fill: '#09090B', fontSize: 11 }}
                          width={46}
                        />
                        <Tooltip
                          formatter={(v) => [`${v}%`, 'Conversión']}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                        />
                        <Line
                          type="monotone"
                          dataKey="valor"
                          name="Conversión (%)"
                          stroke="#0F172A"
                          strokeWidth={3}
                          dot={{ r: 4, fill: '#0F172A' }}
                          activeDot={{ r: 6 }}
                        >
                          <LabelList
                            dataKey="valor"
                            position="top"
                            offset={8}
                            formatter={(v) => (v > 0 ? `${v}%` : '')}
                            style={{ fill: '#09090B', fontSize: 10, fontWeight: 700 }}
                          />
                        </Line>
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                      Tendencia diaria: APF (Artículos por factura)
                    </h3>
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={analytics.daily.map((d) => ({
                            label: d.shortLabel,
                            valor: Number(d.apf.toFixed(2)),
                          }))}
                          margin={{ top: 24, right: 20, left: 0, bottom: 28 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis
                            dataKey="label"
                            angle={-90}
                            textAnchor="end"
                            interval={1}
                            height={50}
                            tick={{ fill: '#09090B', fontSize: 10, fontWeight: 600 }}
                          />
                          <YAxis tick={{ fill: '#09090B', fontSize: 11 }} width={42} />
                          <Tooltip
                            formatter={(v) => [v, 'APF']}
                            contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                          />
                          <Line
                            type="monotone"
                            dataKey="valor"
                            name="APF"
                            stroke="#0284C7"
                            strokeWidth={3}
                            dot={{ r: 3.5, fill: '#0284C7' }}
                          >
                            <LabelList
                              dataKey="valor"
                              position="top"
                              offset={8}
                              formatter={(v) => (v > 0 ? v : '')}
                              style={{ fill: '#09090B', fontSize: 9.5, fontWeight: 700 }}
                            />
                          </Line>
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                      Tendencia diaria: PPF (Promedio por factura $)
                    </h3>
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={analytics.daily.map((d) => ({
                            label: d.shortLabel,
                            valor: Math.round(d.ppf),
                          }))}
                          margin={{ top: 24, right: 20, left: 10, bottom: 28 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis
                            dataKey="label"
                            angle={-90}
                            textAnchor="end"
                            interval={1}
                            height={50}
                            tick={{ fill: '#09090B', fontSize: 10, fontWeight: 600 }}
                          />
                          <YAxis
                            tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                            tick={{ fill: '#09090B', fontSize: 11 }}
                            width={52}
                          />
                          <Tooltip
                            formatter={(v) => [fmtCOP(v), 'PPF']}
                            contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                          />
                          <Line
                            type="monotone"
                            dataKey="valor"
                            name="PPF ($)"
                            stroke="#4F46E5"
                            strokeWidth={3}
                            dot={{ r: 3.5, fill: '#4F46E5' }}
                          >
                            <LabelList
                              dataKey="valor"
                              position="top"
                              offset={8}
                              formatter={(v) => (v > 0 ? `$${Math.round(v / 1000)}k` : '')}
                              style={{ fill: '#09090B', fontSize: 9.5, fontWeight: 700 }}
                            />
                          </Line>
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* SECCIÓN 6: VENTA PERDIDA REAL POR PALANCA Y SEMÁFORO */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                VENTA PERDIDA REAL POR PALANCA Y SEMÁFORO DE ZONA
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                    Venta perdida (−) / a favor (+) real por palanca ($M)
                  </h3>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={[
                          {
                            name: 'Los tres',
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
                            name: 'Conversión',
                            val: Number((analytics.impactConv / 1_000_000).toFixed(2)),
                          },
                        ]}
                        margin={{ top: 10, right: 48, left: 20, bottom: 10 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tick={{ fill: '#09090B', fontSize: 11 }} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fontSize: 12, fontWeight: 700, fill: '#09090B' }}
                          width={80}
                        />
                        <ReferenceLine x={0} stroke="#09090B" />
                        <Tooltip
                          formatter={(v) => [`$${Number(v).toFixed(2)}M`, 'Impacto ($M)']}
                        />
                        <Bar dataKey="val" name="Venta perdida (−) / a favor (+) ($M)" barSize={26}>
                          <LabelList
                            dataKey="val"
                            position="right"
                            formatter={(v) => `${v > 0 ? '+' : ''}${v}M`}
                            style={{ fill: '#09090B', fontSize: 11, fontWeight: 800 }}
                          />
                          {[
                            analytics.impactAllThree,
                            analytics.impactPPF,
                            analytics.impactAPF,
                            analytics.impactConv,
                          ].map((v, idx) => (
                            <Cell
                              key={idx}
                              fill={v < -0.01 ? '#E11D48' : v > 0.01 ? '#059669' : '#09090B'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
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
                        Foco: <span className="text-[#E11D48]">{analytics.topLosingLever.name}</span>{' '}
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
                    <span>Detalle diario por palanca y configuración de KPIs deseados:</span>
                    <button
                      onClick={() => setActiveTab('perdida')}
                      className="text-[#0284C7] font-bold underline hover:text-sky-800 cursor-pointer"
                    >
                      hoja Venta Perdida Real →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* SECCIÓN 7: ESTE AÑO VS AÑO PASADO (POSITIVO VERDE / NEGATIVO ROJO) */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                ESTE AÑO VS AÑO PASADO (acumulado al corte · {activeCanalTitle})
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    VENTA VS AÑO PASADO
                  </div>
                  <div className={`text-xl font-black mt-1 ${getSignedTextColor(analytics.varSalesYoY)}`}>
                    {fmtPct(analytics.varSalesYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Este año {fmtMillions(analytics.zoneSalesCutoff, 0)} vs{' '}
                    {fmtMillions(analytics.lySalesCutoff, 0)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    FACTURAS VS AÑO PASADO
                  </div>
                  <div className={`text-xl font-black mt-1 ${getSignedTextColor(analytics.varTicketsYoY)}`}>
                    {fmtPct(analytics.varTicketsYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Este año {fmtInt(analytics.zoneTicketsCutoff)} vs{' '}
                    {fmtInt(analytics.lyTicketsCutoff)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    TRÁFICO VS AÑO PASADO
                  </div>
                  <div className={`text-xl font-black mt-1 ${getSignedTextColor(analytics.varTrafficYoY)}`}>
                    {fmtPct(analytics.varTrafficYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Este año {fmtInt(analytics.zoneTrafficCutoff)} vs{' '}
                    {fmtInt(analytics.lyTrafficCutoff)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    CONVERSIÓN VS AÑO PASADO
                  </div>
                  <div className={`text-xl font-black mt-1 ${getSignedTextColor(analytics.varConvPP)}`}>
                    {analytics.varConvPP > 0 ? '+' : ''}
                    {fmtDec(analytics.varConvPP, 1)} pp
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Este año {fmtPct(analytics.zoneConvCutoff, 0)} vs{' '}
                    {fmtPct(analytics.lyConvCutoff, 0)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    PPF VS AÑO PASADO
                  </div>
                  <div className={`text-xl font-black mt-1 ${getSignedTextColor(analytics.varPPFYoY)}`}>
                    {fmtPct(analytics.varPPFYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    {fmtCOP(analytics.zonePPFCutoff)} vs {fmtCOP(analytics.lyPPFCutoff)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    APF VS AÑO PASADO
                  </div>
                  <div className={`text-xl font-black mt-1 ${getSignedTextColor(analytics.varAPFYoY)}`}>
                    {fmtPct(analytics.varAPFYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Este año {fmtDec(analytics.zoneAPFCutoff, 1)} vs{' '}
                    {fmtDec(analytics.lyAPFCutoff, 1)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                    Venta diaria: este año vs año pasado ($)
                  </h3>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.daily.map((d) => ({
                          label: d.shortLabel,
                          Venta: d.zoneSales,
                          'Venta LY': d.ly.salesLY,
                        }))}
                        margin={{ top: 20, right: 10, left: 10, bottom: 28 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          angle={-90}
                          textAnchor="end"
                          interval={0}
                          height={48}
                          tick={{ fill: '#09090B', fontSize: 10 }}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${Math.round(v / 1_000_000)}M`}
                          tick={{ fill: '#09090B', fontSize: 10 }}
                          width={46}
                        />
                        <Tooltip formatter={(v, n) => [fmtCOP(v), n]} />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="Venta" fill="#0F172A" />
                        <Bar dataKey="Venta LY" fill="#94A3B8" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                    Variación % vs año pasado por indicador
                  </h3>
                  <div className="h-80 w-full">
                    {(() => {
                      const yoyData = [
                        { name: 'PPA', val: Number(analytics.varPPAYoY.toFixed(1)) },
                        { name: 'PPF', val: Number(analytics.varPPFYoY.toFixed(1)) },
                        { name: 'APF', val: Number(analytics.varAPFYoY.toFixed(1)) },
                        { name: 'Conversión', val: Number(analytics.varConvPP.toFixed(1)) },
                        { name: 'Tráfico', val: Number(analytics.varTrafficYoY.toFixed(1)) },
                        { name: 'Facturas', val: Number(analytics.varTicketsYoY.toFixed(1)) },
                        { name: 'Unidades', val: Number(analytics.varUnitsYoY.toFixed(1)) },
                        { name: 'Venta', val: Number(analytics.varSalesYoY.toFixed(1)) },
                      ];
                      return (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            layout="vertical"
                            data={yoyData}
                            margin={{ top: 10, right: 48, left: 20, bottom: 10 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e2e8f0"
                              horizontal={false}
                            />
                            <XAxis
                              type="number"
                              tickFormatter={(v) => `${v}%`}
                              tick={{ fill: '#09090B', fontSize: 11 }}
                            />
                            <YAxis
                              type="category"
                              dataKey="name"
                              tick={{ fontSize: 11, fontWeight: 700, fill: '#09090B' }}
                              width={80}
                            />
                            <ReferenceLine x={0} stroke="#09090B" />
                            <Tooltip formatter={(v) => [`${v}%`, 'Var. %']} />
                            <Bar dataKey="val" name="Var. %" barSize={18}>
                              <LabelList
                                dataKey="val"
                                position="right"
                                formatter={(v) => `${v > 0 ? '+' : ''}${v}%`}
                                style={{ fill: '#09090B', fontSize: 10.5, fontWeight: 800 }}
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

            {/* SECCIÓN 8: DESEMPEÑO POR TIENDA (GRÁFICOS AMPLIADOS CON ETIQUETAS) */}
            <div className="space-y-4">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                DESEMPEÑO POR TIENDA · {activeCanalTitle}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MEJOR VENTA
                  </div>
                  <div className="text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestSalesStore ? analytics.bestSalesStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Venta: {fmtMillions(analytics.bestSalesStore?.sales || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MEJOR CUMPLIMIENTO
                  </div>
                  <div className="text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestCompStore ? analytics.bestCompStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Cumple: {fmtPct(analytics.bestCompStore?.compliance || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MAYOR CONVERSIÓN
                  </div>
                  <div className="text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestConvStore ? analytics.bestConvStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    Conv: {fmtPct(analytics.bestConvStore?.conversion || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    MAYOR PPF
                  </div>
                  <div className="text-sm font-black text-slate-950 mt-1 truncate">
                    {analytics.bestPPFStore ? analytics.bestPPFStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    PPF: {fmtCOP(analytics.bestPPFStore?.ppf || 0)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    TIENDAS CON VENTA
                  </div>
                  <div className="text-xl font-black text-slate-950 mt-1">
                    {analytics.storesWithSales.length}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">
                    de {visibleStores.length} tiendas filtradas
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-950">
                    VENTA PROMEDIO POR TIENDA
                  </div>
                  <div className="text-xl font-black text-slate-950 mt-1">
                    {fmtMillions(analytics.avgSalesPerStore, 1)}
                  </div>
                  <div className="text-[11px] text-slate-950 mt-1">Acumulado al corte</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <h3 className="text-center text-base font-extrabold text-slate-950 mb-3">
                  Ppto vs Venta por tienda ($M)
                </h3>
                <div className="h-96 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.storesList.map((s) => ({
                        name: s.name,
                        pptoM: Number((s.ppto / 1_000_000).toFixed(1)),
                        salesM: Number((s.sales / 1_000_000).toFixed(1)),
                      }))}
                      margin={{ top: 28, right: 15, left: 10, bottom: 52 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="name"
                        angle={-25}
                        textAnchor="end"
                        interval={0}
                        height={64}
                        tick={{ fontSize: 10.5, fontWeight: 700, fill: '#09090B' }}
                      />
                      <YAxis
                        tickFormatter={(v) => `$${v}M`}
                        tick={{ fontSize: 11, fill: '#09090B' }}
                        width={52}
                      />
                      <Tooltip formatter={(v, n) => [`$${Number(v).toFixed(1)}M`, n]} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="pptoM"
                        name="Ppto acumulado ($M)"
                        fill="#64748B"
                        maxBarSize={36}
                        radius={[4, 4, 0, 0]}
                      >
                        <LabelList
                          dataKey="pptoM"
                          position="top"
                          formatter={(v) => (v > 0 ? `$${v}M` : '')}
                          style={{ fill: '#09090B', fontSize: 9.5, fontWeight: 700 }}
                        />
                      </Bar>
                      <Bar
                        dataKey="salesM"
                        name="Venta acumulada ($M)"
                        fill="#0284C7"
                        maxBarSize={36}
                        radius={[4, 4, 0, 0]}
                      >
                        <LabelList
                          dataKey="salesM"
                          position="top"
                          formatter={(v) => (v > 0 ? `$${v}M` : '')}
                          style={{ fill: '#0284C7', fontSize: 9.5, fontWeight: 800 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-slate-950">
                    Ranking de tiendas por indicador
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-950">Indicador ►</span>
                    <div className="bg-sky-50 border border-sky-200 rounded-lg px-3 py-1">
                      <select
                        value={rankingIndicator}
                        onChange={(e) => setRankingIndicator(e.target.value)}
                        className="bg-transparent text-xs sm:text-sm font-extrabold text-slate-950 focus:outline-none cursor-pointer"
                      >
                        <option value="sales">Venta ($M)</option>
                        <option value="compliance">% cumplimiento</option>
                        <option value="conversion">Conversión (%)</option>
                        <option value="apf">APF</option>
                        <option value="ppf">PPF ($k)</option>
                        <option value="ppa">PPA ($k)</option>
                        <option value="debt">Deuda / Colchón ($M)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="h-[460px] w-full">
                  {(() => {
                    const extractVal = (s) => {
                      switch (rankingIndicator) {
                        case 'sales':
                          return Number((s.sales / 1_000_000).toFixed(2));
                        case 'compliance':
                          return Number(s.compliance.toFixed(1));
                        case 'conversion':
                          return Number(s.conversion.toFixed(1));
                        case 'apf':
                          return Number(s.apf.toFixed(2));
                        case 'ppf':
                          return Number((s.ppf / 1000).toFixed(1));
                        case 'ppa':
                          return Number((s.ppa / 1000).toFixed(1));
                        case 'debt':
                          return Number((s.debt / 1_000_000).toFixed(2));
                        default:
                          return 0;
                      }
                    };
                    const rankingData = [...analytics.storesList]
                      .map((s) => ({
                        name: `[${s.canal}] ${s.name}`,
                        valor: extractVal(s),
                      }))
                      .sort((a, b) => b.valor - a.valor);

                    return (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          layout="vertical"
                          data={rankingData}
                          margin={{ top: 8, right: 55, left: 10, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                            horizontal={false}
                          />
                          <XAxis type="number" tick={{ fontSize: 11, fill: '#09090B' }} />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={185}
                            interval={0}
                            tick={{ fontSize: 11, fontWeight: 700, fill: '#09090B' }}
                          />
                          <Tooltip />
                          <Bar
                            dataKey="valor"
                            name={`Valor · ${rankingIndicator.toUpperCase()}`}
                            barSize={18}
                            radius={[0, 4, 4, 0]}
                          >
                            <LabelList
                              dataKey="valor"
                              position="right"
                              style={{ fill: '#09090B', fontSize: 10.5, fontWeight: 800 }}
                            />
                            {rankingData.map((row, idx) => (
                              <Cell
                                key={idx}
                                fill={
                                  rankingIndicator === 'debt'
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
            PESTAÑA 2: RESUMEN ZONA (TABLAS ORDENABLES CON 1 CLIC)
           ==================================================================== */}
        {activeTab === 'resumen' && (
          <div className="space-y-6">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs">
              <div className="bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold uppercase">
                    RESUMEN ZONA · {config.zoneCode}
                    {activeStoreTitleSuffix}
                  </h2>
                  <p className="text-xs text-slate-200">
                    Corte al {cutoffDateFormatted} · Vista: {activeScopeLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-200">Día de corte:</span>
                  <select
                    value={cutoffDay}
                    onChange={(e) => setCutoffDay(Number(e.target.value))}
                    className="bg-white text-slate-950 font-bold text-xs px-2.5 py-1 rounded cursor-pointer"
                  >
                    {Array.from({ length: 30 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Día {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {renderScopeFilterBar()}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  CORTE Y ACUMULADO DEL MES ({activeScopeLabel})
                </div>
                <table className="w-full text-sm border-collapse">
                  <tbody className="divide-y divide-slate-200">
                    {[
                      { label: 'Ppto del mes ($)', val: fmtCOP(analytics.monthPpto), cls: 'text-slate-950' },
                      { label: 'Ppto acumulado al corte ($)', val: fmtCOP(analytics.cumPptoCutoff), cls: 'text-slate-950' },
                      { label: 'Venta acumulada al corte ($)', val: fmtCOP(analytics.cumSalesCutoff), cls: 'text-slate-950' },
                      { label: '% Cumplimiento acumulado', val: fmtPct(analytics.cumCompliance, 1), cls: 'text-slate-950' },
                      {
                        label: 'Deuda (−) / Colchón (+) acumulado ($)',
                        val: fmtCOP(analytics.cumDebt),
                        cls: getSignedTextColor(analytics.cumDebt),
                      },
                      { label: 'Ppto del día de corte ($)', val: fmtCOP(analytics.cutoffRow.ppto), cls: 'text-slate-950' },
                      { label: 'Venta del día de corte ($)', val: fmtCOP(analytics.cutoffRow.sales), cls: 'text-slate-950' },
                      { label: 'Unidades acumuladas', val: fmtInt(analytics.cumUnitsCutoff), cls: 'text-slate-950' },
                      { label: 'Facturas acumuladas', val: fmtInt(analytics.cumTicketsCutoff), cls: 'text-slate-950' },
                      { label: 'Tráfico acumulado', val: fmtInt(analytics.cumTrafficCutoff), cls: 'text-slate-950' },
                      { label: 'Conversión (%)', val: fmtPct(analytics.cumConversion, 2), cls: 'text-slate-950' },
                      { label: 'APF (Artículos por factura)', val: fmtDec(analytics.cumAPF, 2), cls: 'text-slate-950' },
                      { label: 'PPF (Promedio por factura)', val: fmtCOP(analytics.cumPPF), cls: 'text-slate-950' },
                      { label: 'PPA (Precio por artículo)', val: fmtCOP(analytics.cumPPA), cls: 'text-slate-950' },
                      {
                        label: 'Venta perdida (−) / A favor (+) (Los 3 KPIs)',
                        val: fmtCOP(analytics.impactAllThree),
                        cls: getSignedTextColor(analytics.impactAllThree),
                      },
                    ].map((row, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-semibold text-slate-950">{row.label}</td>
                        <td className={`py-2 px-4 text-right font-extrabold ${row.cls}`}>{row.val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  ESTE AÑO VS AÑO PASADO (ACUMULADO AL CORTE)
                </div>
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-xs font-bold text-slate-950 border-b border-slate-200">
                      <th className="py-2 px-4 text-left">Indicador</th>
                      <th className="py-2 px-3 text-right">Este Año</th>
                      <th className="py-2 px-3 text-right">Año Pasado</th>
                      <th className="py-2 px-4 text-right">Variación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">Venta ($)</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtCOP(analytics.zoneSalesCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtCOP(analytics.lySalesCutoff)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varSalesYoY)}`}>{fmtPct(analytics.varSalesYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">Unidades (#)</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtInt(analytics.zoneUnitsCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtInt(analytics.lyUnitsCutoff)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varUnitsYoY)}`}>{fmtPct(analytics.varUnitsYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">Facturas (#)</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtInt(analytics.zoneTicketsCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtInt(analytics.lyTicketsCutoff)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varTicketsYoY)}`}>{fmtPct(analytics.varTicketsYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">Tráfico (#)</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtInt(analytics.zoneTrafficCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtInt(analytics.lyTrafficCutoff)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varTrafficYoY)}`}>{fmtPct(analytics.varTrafficYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">Conversión (%)</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtPct(analytics.zoneConvCutoff, 1)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtPct(analytics.lyConvCutoff, 1)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varConvPP)}`}>
                        {analytics.varConvPP > 0 ? '+' : ''}
                        {fmtDec(analytics.varConvPP, 1)} pp
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">APF</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtDec(analytics.zoneAPFCutoff, 2)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtDec(analytics.lyAPFCutoff, 2)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varAPFYoY)}`}>{fmtPct(analytics.varAPFYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">PPF ($)</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtCOP(analytics.zonePPFCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtCOP(analytics.lyPPFCutoff)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varPPFYoY)}`}>{fmtPct(analytics.varPPFYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold text-slate-950">PPA ($)</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtCOP(analytics.zonePPACutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-950">{fmtCOP(analytics.lyPPACutoff)}</td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${getSignedTextColor(analytics.varPPAYoY)}`}>{fmtPct(analytics.varPPAYoY, 1, true)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase flex justify-between">
                  <span>RESUMEN POR SEMANA COMERCIAL ({activeScopeLabel})</span>
                  <span className="text-[11px] font-normal text-sky-300">Clic en columna para ordenar</span>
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
                          <td className="py-2 px-3 font-bold text-slate-950">{w.label}</td>
                          <td className="py-2 px-3 text-right text-slate-950">{fmtCOP(w.ppto)}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-950">{fmtCOP(w.sales)}</td>
                          <td className="py-2 px-3 text-right font-bold text-slate-950">{fmtPct(w.compliance, 1)}</td>
                          <td className={`py-2 px-3 text-right font-bold ${getSignedTextColor(w.debt)}`}>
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
                  <span>RESUMEN POR EVENTO COMERCIAL ({activeScopeLabel})</span>
                  <span className="text-[11px] font-normal text-sky-300">Clic en columna para ordenar</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-950 font-bold border-b border-slate-200">
                        <SortTh label="Evento Comercial" sortKey="event" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} align="left" />
                        <SortTh label="Ppto ($)" sortKey="ppto" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} />
                        <SortTh label="Venta ($)" sortKey="sales" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} />
                        <SortTh label="% Cumpl." sortKey="compliance" sortCfg={eventSort.sortCfg} onSort={eventSort.toggleSort} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {eventSort.sortedRows.map((ev, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-semibold text-slate-950">{ev.event}</td>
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
                  RESUMEN POR QUINCENA ({activeScopeLabel})
                </div>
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
                        <td className="py-2.5 px-3 font-bold text-slate-950">{q.label}</td>
                        <td className="py-2.5 px-3 text-right text-slate-950">{fmtCOP(q.ppto)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtCOP(q.sales)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtPct(q.compliance, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase">
                  RESUMEN POR TIPO DE DÍA ({activeScopeLabel})
                </div>
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-950 font-bold border-b border-slate-200">
                      <SortTh label="Tipo de Día" sortKey="dayType" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} align="left" />
                      <SortTh label="Días" sortKey="count" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} align="center" />
                      <SortTh label="Ppto ($)" sortKey="ppto" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} />
                      <SortTh label="Venta ($)" sortKey="sales" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} />
                      <SortTh label="% Cumpl." sortKey="compliance" sortCfg={dayTypeSort.sortCfg} onSort={dayTypeSort.toggleSort} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {dayTypeSort.sortedRows.map((dt, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-950">{dt.dayType}</td>
                        <td className="py-2.5 px-3 text-center text-slate-950">{dt.count}</td>
                        <td className="py-2.5 px-3 text-right text-slate-950">{fmtCOP(dt.ppto)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtCOP(dt.sales)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-950">{fmtPct(dt.compliance, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 3: CAPTURA (ORDENABLE CON 1 CLIC)
           ==================================================================== */}
        {activeTab === 'captura' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold uppercase">
                  HOJA CAPTURA · CONSOLIDADO DIARIO ({activeCanalTitle}) Y AÑO PASADO (LY)
                </h2>
                <p className="text-xs text-slate-200 mt-0.5">
                  Haz clic en cualquier encabezado de columna para ordenar. Las celdas celestes permiten ingresar datos del Año Pasado (LY).
                </p>
              </div>
            </div>

            {renderScopeFilterBar()}

            <div className="overflow-x-auto max-h-[700px]">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-950 font-extrabold uppercase border-b border-slate-300 shadow-xs">
                  <tr>
                    <SortTh label="Fecha" sortKey="day" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" />
                    <SortTh label="Día" sortKey="dayName" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" />
                    <SortTh label="Sem" sortKey="week" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" />
                    <SortTh label="Qna" sortKey="quincena" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="center" />
                    <SortTh label="Tipo Día" sortKey="dayType" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="left" />
                    <SortTh label="Evento Comercial" sortKey="event" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} align="left" className="min-w-[180px]" />
                    <SortTh label="Ppto Día" sortKey="zonePpto" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="Venta" sortKey="zoneSales" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="% Cumpl." sortKey="complianceDay" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="Unds" sortKey="zoneUnits" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="Fact." sortKey="zoneTickets" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="Tráf." sortKey="zoneTraffic" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} />
                    <SortTh label="Venta LY ($)" sortKey="salesLY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                    <SortTh label="Unds LY" sortKey="unitsLY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                    <SortTh label="Fact. LY" sortKey="ticketsLY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                    <SortTh label="Tráf. LY" sortKey="trafficLY" sortCfg={capturaSort.sortCfg} onSort={capturaSort.toggleSort} className="bg-sky-50" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {capturaSort.sortedRows.map((d) => {
                    const dayIdx = d.day - 1;
                    return (
                      <tr key={d.day} className="hover:bg-slate-50">
                        <td className="py-2 px-2 text-center font-bold text-slate-950 whitespace-nowrap">{d.dateStr}</td>
                        <td className="py-2 px-2 text-center text-slate-950">{d.dayName}</td>
                        <td className="py-2 px-2 text-center text-slate-950">{d.week}</td>
                        <td className="py-2 px-2 text-center text-slate-950">{d.quincena}</td>
                        <td className="py-2 px-2 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-950">
                            {d.dayType}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-slate-950">{d.event}</td>
                        <td className="py-2 px-2 text-right font-medium text-slate-950 whitespace-nowrap">
                          {fmtCOP(d.zonePpto)}
                        </td>
                        <td className="py-2 px-2 text-right font-extrabold text-slate-950 whitespace-nowrap">
                          {fmtCOP(d.zoneSales)}
                        </td>
                        <td className="py-2 px-2 text-right font-bold text-slate-950 whitespace-nowrap">
                          {fmtPct(d.zonePpto > 0 ? (d.zoneSales / d.zonePpto) * 100 : 0, 1)}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-950">{fmtInt(d.zoneUnits)}</td>
                        <td className="py-2 px-2 text-right text-slate-950">{fmtInt(d.zoneTickets)}</td>
                        <td className="py-2 px-2 text-right text-slate-950">{fmtInt(d.zoneTraffic)}</td>

                        <td className="py-1.5 px-1.5 bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={d.ly.salesLY || ''}
                            placeholder="0"
                            onChange={(e) => handleLYCellEdit(dayIdx, 'salesLY', e.target.value)}
                            className="w-24 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-950 focus:outline-none focus:ring-1 focus:ring-[#0284C7]"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={d.ly.unitsLY || ''}
                            placeholder="0"
                            onChange={(e) => handleLYCellEdit(dayIdx, 'unitsLY', e.target.value)}
                            className="w-16 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-950 focus:outline-none"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={d.ly.ticketsLY || ''}
                            placeholder="0"
                            onChange={(e) => handleLYCellEdit(dayIdx, 'ticketsLY', e.target.value)}
                            className="w-16 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-950 focus:outline-none"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 bg-sky-50/40">
                          <input
                            type="number"
                            min="0"
                            value={d.ly.trafficLY || ''}
                            placeholder="0"
                            onChange={(e) => handleLYCellEdit(dayIdx, 'trafficLY', e.target.value)}
                            className="w-16 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-950 focus:outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 4: VENTA POR TIENDA (TABLAS ORDENABLES CON 1 CLIC)
           ==================================================================== */}
        {activeTab === 'tiendas' && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold uppercase">
                  RESUMEN COMPARATIVO POR TIENDA · {activeCanalTitle} (AL CORTE {cutoffDateFormatted})
                </h2>
                <span className="text-xs text-sky-300 font-semibold">
                  Clic en cualquier encabezado para ordenar · Celdas celestes editables
                </span>
              </div>

              {renderScopeFilterBar()}

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-950 font-extrabold uppercase border-b border-slate-300">
                      <SortTh label="Canal" sortKey="canal" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="center" />
                      <SortTh label="Tienda" sortKey="name" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="left" />
                      <SortTh label="Días Op." sortKey="operatedDays" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="center" />
                      <SortTh label="Ppto Acum." sortKey="ppto" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Venta Acum." sortKey="sales" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="% Cumpl." sortKey="compliance" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Deuda/Colchón" sortKey="debt" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="% Part." sortKey="share" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Unds" sortKey="units" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Fact." sortKey="tickets" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Tráfico" sortKey="traffic" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Conv. %" sortKey="conversion" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="APF" sortKey="apf" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="PPF" sortKey="ppf" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="PPA" sortKey="ppa" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} />
                      <SortTh label="Rank" sortKey="rank" sortCfg={storesSummarySort.sortCfg} onSort={storesSummarySort.toggleSort} align="center" />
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
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtPct(s.share, 1)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtInt(s.units)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtInt(s.tickets)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtInt(s.traffic)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtPct(s.conversion, 1)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950">{fmtDec(s.apf, 2)}</td>
                        <td className="py-2.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(s.ppf)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(s.ppa)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-extrabold text-slate-950">
                          #{s.rank}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[#0F172A] text-white font-extrabold">
                      <td className="py-2.5 px-2 text-center">{canalFilter}</td>
                      <td className="py-2.5 px-3">TOTAL SELECCIÓN</td>
                      <td className="py-2.5 px-2 text-center">-</td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {fmtCOP(analytics.zonePptoCutoff)}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {fmtCOP(analytics.zoneSalesCutoff)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {fmtPct(
                          analytics.zonePptoCutoff > 0
                            ? (analytics.zoneSalesCutoff / analytics.zonePptoCutoff) * 100
                            : 0,
                          1
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {fmtCOP(analytics.zoneSalesCutoff - analytics.zonePptoCutoff)}
                      </td>
                      <td className="py-2.5 px-2 text-right">100,0%</td>
                      <td className="py-2.5 px-2 text-right">{fmtInt(analytics.zoneUnitsCutoff)}</td>
                      <td className="py-2.5 px-2 text-right">{fmtInt(analytics.zoneTicketsCutoff)}</td>
                      <td className="py-2.5 px-2 text-right">{fmtInt(analytics.zoneTrafficCutoff)}</td>
                      <td className="py-2.5 px-2 text-right">{fmtPct(analytics.zoneConvCutoff, 1)}</td>
                      <td className="py-2.5 px-2 text-right">{fmtDec(analytics.zoneAPFCutoff, 2)}</td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {fmtCOP(analytics.zonePPFCutoff)}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {fmtCOP(analytics.zonePPACutoff)}
                      </td>
                      <td className="py-2.5 px-3 text-center">-</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <form
              onSubmit={handleQuickSave}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-xs sm:text-sm font-extrabold uppercase text-[#0F172A]">
                  Diligenciamiento Rápido por Tienda y Fecha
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

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Tienda</label>
                  <select
                    value={quickStore}
                    onChange={(e) => setQuickStore(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-950"
                  >
                    {visibleStores.map((st) => (
                      <option key={st.id} value={st.id}>
                        [{config.storeCanals?.[st.id] || st.canal}] {config.storeNames[st.id] || st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Día Nov</label>
                  <select
                    value={quickDay}
                    onChange={(e) => setQuickDay(Number(e.target.value))}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-950"
                  >
                    {Array.from({ length: 30 }, (_, i) => {
                      const m = getDayMetadata(i + 1, config.holidays, eventsMap);
                      return (
                        <option key={i + 1} value={i + 1}>
                          {m.shortLabel}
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
                  <label className="block text-[11px] font-bold text-slate-950 mb-1">Tráfico</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={quickTraffic}
                      onChange={(e) => setQuickTraffic(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right text-slate-950"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 bg-[#0284C7] hover:bg-sky-700 text-white rounded-lg font-bold text-xs shrink-0 cursor-pointer"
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
                  DETALLE DIARIO POR TIENDA ({storeDetailFlatRows.length} REGISTROS · CLIC EN COLUMNA PARA ORDENAR)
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
                    Todas ({visibleStores.length * 30} filas)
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
                      <SortTh label="Día" sortKey="dayName" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} align="center" />
                      <SortTh label="¿Operó?" sortKey="operated" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} align="center" className="bg-sky-50" />
                      <SortTh label="Ppto del día ($)" sortKey="ppto" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Venta ($)" sortKey="sales" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Unds" sortKey="units" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Facturas" sortKey="tickets" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="Tráfico" sortKey="traffic" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} className="bg-sky-50" />
                      <SortTh label="% Cumpl." sortKey="comp" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="Conv." sortKey="conv" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="APF" sortKey="apf" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="PPF" sortKey="ppf" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
                      <SortTh label="PPA" sortKey="ppa" sortCfg={storeDetailSort.sortCfg} onSort={storeDetailSort.toggleSort} />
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
                        <td className="py-1.5 px-2 text-center text-slate-950">{row.dayName}</td>
                        <td className="py-1.5 px-1.5 text-center bg-sky-50/40">
                          <select
                            value={row.operated ? 'SI' : 'NO'}
                            onChange={(e) =>
                              handleStoreCellEdit(
                                row.storeId,
                                row.idx,
                                'operated',
                                e.target.value === 'SI'
                              )
                            }
                            className="bg-sky-50/60 border border-sky-200 rounded px-1 py-0.5 font-bold text-slate-950"
                          >
                            <option value="SI">Sí</option>
                            <option value="NO">No</option>
                          </select>
                        </td>
                        <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                          <input
                            type="number"
                            step="0.01"
                            value={row.ppto}
                            onChange={(e) =>
                              handleStoreCellEdit(row.storeId, row.idx, 'ppto', e.target.value)
                            }
                            className="w-28 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-medium text-slate-950"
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
                        <td className="py-1.5 px-2 text-right font-bold text-slate-950">{fmtPct(row.comp, 1)}</td>
                        <td className="py-1.5 px-2 text-right text-slate-950">{fmtPct(row.conv, 1)}</td>
                        <td className="py-1.5 px-2 text-right text-slate-950">{fmtDec(row.apf, 2)}</td>
                        <td className="py-1.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(row.ppf)}
                        </td>
                        <td className="py-1.5 px-2 text-right text-slate-950 whitespace-nowrap">
                          {fmtCOP(row.ppa)}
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
            PESTAÑA 5: VENTA PERDIDA REAL (ORDENABLE CON 1 CLIC)
           ==================================================================== */}
        {activeTab === 'perdida' && (
          <div className="space-y-6">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs">
              <div className="bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold uppercase">
                    VENTA PERDIDA (−) / A FAVOR (+) REAL · ANÁLISIS POR PALANCA COMERCIAL
                    {activeStoreTitleSuffix}
                  </h2>
                  <p className="text-xs text-slate-200 mt-0.5">
                    Simulación de impacto financiero llevando Conversión, APF y PPF a los KPIs deseados · Vista: {activeScopeLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-200">Día de corte:</span>
                  <select
                    value={cutoffDay}
                    onChange={(e) => setCutoffDay(Number(e.target.value))}
                    className="bg-white text-slate-950 font-bold text-xs px-2.5 py-1 rounded cursor-pointer"
                  >
                    {Array.from({ length: 30 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Día {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {renderScopeFilterBar()}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  KPIs DESEADOS (EDITABLES)
                </div>
                <div className="p-4 space-y-4 text-sm">
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">
                      Conversión deseada (%)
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
                      PPA deseado calculado (PPF / APF):
                    </span>
                    <span className="text-sm font-black text-slate-950">
                      {fmtCOP(analytics.ppaTarget)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  VENTA PERDIDA (−) / A FAVOR (+) REAL · ACUMULADO AL CORTE ({cutoffDateFormatted}) · {activeScopeLabel}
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
                          <td className="py-3 px-4 font-bold text-slate-950">{lev.name} a la meta</td>
                          <td className="py-3 px-3 text-right text-slate-950">
                            {lev.key === 'conv'
                              ? fmtPct(lev.actual, 1)
                              : lev.key === 'apf'
                              ? fmtDec(lev.actual, 2)
                              : fmtCOP(lev.actual)}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-950">
                            {lev.key === 'conv'
                              ? fmtPct(lev.target, 1)
                              : lev.key === 'apf'
                              ? fmtDec(lev.target, 2)
                              : fmtCOP(lev.target)}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-950">
                            {fmtCOP(lev.simulatedSales)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-extrabold ${getSignedTextColor(
                              lev.impact
                            )}`}
                          >
                            {fmtCOP(lev.impact)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-[#0F172A] text-white font-extrabold">
                        <td className="py-3 px-4">Los tres KPIs deseados a la vez</td>
                        <td className="py-3 px-3 text-right">-</td>
                        <td className="py-3 px-3 text-right">-</td>
                        <td className="py-3 px-3 text-right">
                          {fmtCOP(analytics.cumSalesCutoff - analytics.impactAllThree)}
                        </td>
                        <td className="py-3 px-4 text-right text-sky-300">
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
                <span>DETALLE DIARIO DE VENTA PERDIDA REAL (30 DÍAS · {activeScopeLabel})</span>
                <span className="text-[11px] font-normal text-sky-300">Clic en columna para ordenar</span>
              </div>
              <div className="overflow-x-auto max-h-[520px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-950 font-extrabold uppercase border-b border-slate-300">
                    <tr>
                      <SortTh label="Fecha" sortKey="day" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} align="center" />
                      <SortTh label="Día" sortKey="dayName" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} align="center" />
                      <SortTh label="Venta ($)" sortKey="sales" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Conv. %" sortKey="conversion" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="APF" sortKey="apf" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="PPF ($)" sortKey="ppf" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Impacto Conv." sortKey="lostConv" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Impacto APF" sortKey="lostAPF" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Impacto PPF" sortKey="lostPPF" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                      <SortTh label="Total 3 Palancas" sortKey="lostAllThree" sortCfg={dailyLostSort.sortCfg} onSort={dailyLostSort.toggleSort} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {dailyLostSort.sortedRows.map((d) => (
                      <tr
                        key={d.day}
                        className={`hover:bg-slate-50 ${
                          d.day > cutoffDay ? 'opacity-50 bg-slate-50/60' : ''
                        }`}
                      >
                        <td className="py-2 px-3 text-center font-bold text-slate-950">{d.dateStr}</td>
                        <td className="py-2 px-2 text-center text-slate-950">{d.dayName}</td>
                        <td className="py-2 px-3 text-right font-bold text-slate-950">{fmtCOP(d.sales)}</td>
                        <td className="py-2 px-2 text-right text-slate-950">{fmtPct(d.conversion, 1)}</td>
                        <td className="py-2 px-2 text-right text-slate-950">{fmtDec(d.apf, 2)}</td>
                        <td className="py-2 px-3 text-right text-slate-950">{fmtCOP(d.ppf)}</td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            d.hasData ? getSignedTextColor(d.lostConv) : 'text-slate-950'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostConv) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            d.hasData ? getSignedTextColor(d.lostAPF) : 'text-slate-950'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostAPF) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            d.hasData ? getSignedTextColor(d.lostPPF) : 'text-slate-950'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostPPF) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-extrabold ${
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
            PESTAÑA 6: PARÁMETROS (CANAL FQ / Q Y TIENDAS EDITABLES)
           ==================================================================== */}
        {activeTab === 'parametros' && (
          <div className="space-y-6">
            <div className="bg-[#0F172A] text-white px-5 py-4 rounded-xl shadow-xs">
              <h2 className="text-base sm:text-lg font-extrabold uppercase">
                PARÁMETROS GENERALES · ZONA, TIENDAS (FQ Y Q), FESTIVOS Y EVENTOS COMERCIALES
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
                <h3 className="text-sm font-extrabold uppercase text-[#0F172A] border-b border-slate-200 pb-2">
                  Identificación de Zona y Puntos de Venta ({STORES_CATALOG.length} Tiendas · FQ y Q)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Código Zona</label>
                    <input
                      type="text"
                      value={config.zoneCode}
                      onChange={(e) => setConfig({ ...config, zoneCode: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Nombre Zona</label>
                    <input
                      type="text"
                      value={config.zoneName}
                      onChange={(e) => setConfig({ ...config, zoneName: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Canal</label>
                    <input
                      type="text"
                      value={config.channel}
                      onChange={(e) => setConfig({ ...config, channel: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-950 mb-1">Líder</label>
                    <input
                      type="text"
                      value={config.leader}
                      onChange={(e) => setConfig({ ...config, leader: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-slate-950"
                    />
                  </div>

                  {STORES_CATALOG.map((st, idx) => (
                    <div key={st.id} className="col-span-1 sm:col-span-2 grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-4">
                        <label className="block text-[11px] font-bold text-slate-950 mb-1">
                          Canal ({st.id})
                        </label>
                        <select
                          value={config.storeCanals?.[st.id] || st.canal}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              storeCanals: {
                                ...config.storeCanals,
                                [st.id]: e.target.value,
                              },
                            })
                          }
                          className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                        >
                          <option value="FQ">FQ (Franquicia Quest)</option>
                          <option value="Q">Q (Quest)</option>
                        </select>
                      </div>
                      <div className="col-span-8">
                        <label className="block text-[11px] font-bold text-slate-950 mb-1">
                          Tienda {idx + 1} ({st.id})
                        </label>
                        <input
                          type="text"
                          value={config.storeNames[st.id] || st.name}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              storeNames: {
                                ...config.storeNames,
                                [st.id]: e.target.value,
                              },
                            })
                          }
                          className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold text-xs text-slate-950"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-200">
                  <h4 className="text-xs font-extrabold uppercase text-slate-950 mb-2">
                    Panel de Controles de Integridad en Tiempo Real
                  </h4>
                  {analytics.warnings.length === 0 ? (
                    <div className="p-3 rounded-lg bg-emerald-50 text-[#059669] text-xs font-bold flex items-center gap-2 border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                      <span>Controles: OK — No existen inconsistencias de captura.</span>
                    </div>
                  ) : (
                    <ul className="space-y-1 text-xs text-[#E11D48] bg-rose-50 p-3 rounded-lg border border-rose-200">
                      {analytics.warnings.map((w, i) => (
                        <li key={i}>• {w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  CALENDARIO DE EVENTOS COMERCIALES Y FESTIVOS (NOVIEMBRE 2026)
                </div>
                <div className="overflow-y-auto max-h-[680px]">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-100 font-bold text-slate-950 border-b border-slate-200">
                      <tr>
                        <SortTh label="Día" sortKey="day" sortCfg={paramsCalendarSort.sortCfg} onSort={paramsCalendarSort.toggleSort} align="center" />
                        <SortTh label="Tipo" sortKey="dayType" sortCfg={paramsCalendarSort.sortCfg} onSort={paramsCalendarSort.toggleSort} align="center" />
                        <SortTh label="Evento Comercial Asignado" sortKey="event" sortCfg={paramsCalendarSort.sortCfg} onSort={paramsCalendarSort.toggleSort} align="left" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {paramsCalendarSort.sortedRows.map((d) => (
                        <tr key={d.day}>
                          <td className="py-1.5 px-3 text-center font-bold text-slate-950">{d.shortLabel}</td>
                          <td className="py-1.5 px-3 text-center text-slate-950">{d.dayType}</td>
                          <td className="py-1.5 px-3">
                            <select
                              value={d.event}
                              onChange={(e) =>
                                setEventsMap({ ...eventsMap, [d.day]: e.target.value })
                              }
                              className="w-full px-2 py-1 bg-sky-50/60 border border-sky-200 rounded font-medium text-slate-950"
                            >
                              {EVENT_ORDER.map((ev) => (
                                <option key={ev} value={ev}>
                                  {ev}
                                </option>
                              ))}
                            </select>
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
    </div>
  );
}
