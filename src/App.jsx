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
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  STORAGE_KEY,
  STORES_CATALOG,
  STORE_DAILY_PPTO,
  INITIAL_CONFIG,
  WEEK_DEFINITIONS,
  EVENT_ORDER,
  getDayMetadata,
  createEmptyStoreRecords,
  fmtCOP,
  fmtCOPDecimals,
  fmtMillions,
  fmtThousandsK,
  fmtPct,
  fmtDec,
  fmtInt,
} from './data';
import { useCloudSync } from './useCloudSync';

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
        };
      }
    } catch (e) {}
    return INITIAL_CONFIG;
  });

  const [records, setRecords] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (
        saved?.records?.stores &&
        STORES_CATALOG.every((s) => saved.records.stores[s.id]?.length === 30)
      ) {
        return saved.records;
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

  const syncStatus = useCloudSync({
    config,
    setConfig,
    records,
    setRecords,
    eventsMap,
    setEventsMap,
    initialConfig: INITIAL_CONFIG,
    storesCatalog: STORES_CATALOG,
    storageKey: STORAGE_KEY,
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [cutoffDay, setCutoffDay] = useState(27);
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
      message: `Se generarán ventas, unidades, facturas, tráfico y comparativos del Año Pasado (LY) del día 1 al ${cutoffDay} para las ${STORES_CATALOG.length} tiendas de la zona, sincronizándose automáticamente en la nube.`,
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
        'Se dejarán en cero todas las ventas, unidades, facturas, tráfico y datos de año pasado en la nube, conservando intactos los presupuestos oficiales de las 10 tiendas.',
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
    a.download = `Zona_FQ_10Tiendas_PPTO_v2_Corte_${cutoffDay}_Nov.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Reporte CSV exportado correctamente.');
  };

  const handleExportJSON = () => {
    const payload = {
      version: 'Zona_FQ_10Tiendas_PPTO_v2',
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
    a.download = `Respaldo_Zona_FQ_10Tiendas_PPTO_v2.json`;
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
        if (
          parsed?.records?.stores &&
          STORES_CATALOG.every((s) => parsed.records.stores[s.id]?.length === 30)
        ) {
          if (parsed.config) {
            setConfig({
              ...INITIAL_CONFIG,
              ...parsed.config,
              storeNames: {
                ...INITIAL_CONFIG.storeNames,
                ...(parsed.config.storeNames || {}),
              },
            });
          }
          setRecords(parsed.records);
          if (parsed.eventsMap) setEventsMap(parsed.eventsMap);
          showToast('Respaldo JSON restaurado y sincronizado en la nube.');
        } else {
          showToast('El archivo JSON no tiene la estructura válida de las 10 tiendas (30 días).');
        }
      } catch (err) {
        showToast('Error al leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyWhatsAppReport = async () => {
    const scopeTitle =
      storeFilter === 'ALL'
        ? `Todas (${STORES_CATALOG.length} tiendas)`
        : config.storeNames[storeFilter] || storeFilter;

    const cutoffDateStr = `${String(cutoffDay).padStart(2, '0')}/${String(
      config.monthNum
    ).padStart(2, '0')}/${config.year}`;

    const lines = [
      `📊 *REPORTE EJECUTIVO · ${config.zoneCode} · ${config.zoneName}*`,
      `📅 *Mes:* ${config.monthName} ${config.year} | *Corte:* ${cutoffDateStr}`,
      `👤 *Líder:* ${config.leader} | *Canal:* ${config.channel}`,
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
      lines.push(``, `🏬 *4. DESGLOSE POR TIENDA AL CORTE (${STORES_CATALOG.length} TIENDAS)*`);
      analytics.storesList.forEach((st) => {
        lines.push(
          `▪️ *${st.name}*: Venta *${fmtMillions(st.sales, 1)}* / Ppto ${fmtMillions(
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
  // MOTOR DE CÁLCULOS FINANCIEROS Y COMERCIALES
  // ============================================================================

  const analytics = useMemo(() => {
    const convTargetFrac = (Number(config.targetConversion) || 20) / 100;
    const apfTarget = Number(config.targetAPF) || 2.0;
    const ppfTarget = Number(config.targetPPF) || 200000;
    const ppaTarget = apfTarget > 0 ? ppfTarget / apfTarget : 100000;

    let cumPpto = 0;
    let cumSales = 0;
    let cumPptoAll = 0;
    let cumSalesAll = 0;

    const daily = Array.from({ length: 30 }, (_, idx) => {
      const day = idx + 1;
      const meta = getDayMetadata(day, config.holidays, eventsMap);
      const ly = records.ly[idx];

      let zonePpto = 0;
      let zoneSales = 0;
      let zoneUnits = 0;
      let zoneTickets = 0;
      let zoneTraffic = 0;

      STORES_CATALOG.forEach((st) => {
        const r = records.stores[st.id][idx];
        zonePpto += r.ppto;
        zoneSales += r.sales;
        zoneUnits += r.units;
        zoneTickets += r.tickets;
        zoneTraffic += r.traffic;
      });

      cumPptoAll += zonePpto;
      cumSalesAll += zoneSales;

      let ppto = zonePpto;
      let sales = zoneSales;
      let units = zoneUnits;
      let tickets = zoneTickets;
      let traffic = zoneTraffic;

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
        zonePpto,
        zoneSales,
        zoneUnits,
        zoneTickets,
        zoneTraffic,
        cumPptoAll,
        cumSalesAll,
        ppto,
        sales,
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

    const getLeverStatus = (hasData, impactVal, actualRate, targetRate) => {
      if (!hasData || actualRate <= 0) {
        return { label: 'SIN DATOS', tone: 'neutral' };
      }
      if (impactVal >= 0) {
        return { label: 'EN META', tone: 'green' };
      }
      const ratio = targetRate > 0 ? actualRate / targetRate : 0;
      if (ratio >= 0.9) {
        return { label: 'ALERTA', tone: 'amber' };
      }
      return { label: 'CRÍTICO', tone: 'red' };
    };

    const levers = [
      {
        key: 'conv',
        name: 'Conversión',
        impact: impactConv,
        actual: cumConversion,
        target: config.targetConversion,
        status: getLeverStatus(
          cumTrafficCutoff > 0 && cumTicketsCutoff > 0,
          impactConv,
          cumConversion,
          config.targetConversion
        ),
      },
      {
        key: 'apf',
        name: 'APF',
        impact: impactAPF,
        actual: cumAPF,
        target: apfTarget,
        status: getLeverStatus(
          cumTicketsCutoff > 0 && cumUnitsCutoff > 0,
          impactAPF,
          cumAPF,
          apfTarget
        ),
      },
      {
        key: 'ppf',
        name: 'PPF',
        impact: impactPPF,
        actual: cumPPF,
        target: ppfTarget,
        status: getLeverStatus(
          cumTicketsCutoff > 0 && cumSalesCutoff > 0,
          impactPPF,
          cumPPF,
          ppfTarget
        ),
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
        pptoM: Number((ppto / 1_000_000).toFixed(2)),
        salesM: Number((sales / 1_000_000).toFixed(2)),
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
        pptoM: Number((ppto / 1_000_000).toFixed(2)),
        salesM: Number((sales / 1_000_000).toFixed(2)),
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

    const storesList = STORES_CATALOG.map((st) => {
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
    const avgSalesPerStore = zoneSalesCutoff / STORES_CATALOG.length;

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
  }, [records, config, eventsMap, cutoffDay, storeFilter]);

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

  const activeStoreTitleSuffix =
    storeFilter !== 'ALL' ? ` · ${config.storeNames[storeFilter] || storeFilter}` : '';

  const cutoffDateFormatted = `${String(cutoffDay).padStart(2, '0')}/${String(
    config.monthNum
  ).padStart(2, '0')}/${config.year}`;

  const activeScopeLabel =
    storeFilter === 'ALL'
      ? `Total Zona (${STORES_CATALOG.length} tiendas)`
      : config.storeNames[storeFilter] || storeFilter;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans pb-14 tabular-nums">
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
                <h3 className="text-base font-bold text-slate-900">{confirmModal.title}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  {confirmModal.message}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 mt-6">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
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
                Zona_FQ_10Tiendas_PPTO_v2
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                  syncStatus === 'synced'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : syncStatus === 'saving' || syncStatus === 'connecting'
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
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
              <span className="hidden lg:inline text-xs text-slate-500 font-medium">
                Seguimiento Comercial & Control Presupuestal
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar ventas</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#0F172A]" />
                <span>Exportar CSV</span>
              </button>

              <button
                onClick={handleExportJSON}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-sky-600" />
                <span className="hidden sm:inline">Respaldo JSON</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-slate-600" />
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
                      : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70 hover:text-slate-900'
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
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 bg-white">
              <div className="bg-[#0F172A] text-white px-5 py-3.5">
                <h1 className="text-lg sm:text-2xl font-extrabold tracking-wide uppercase">
                  DASHBOARD EJECUTIVO · {config.zoneCode} · {config.zoneName}
                  {activeStoreTitleSuffix}
                </h1>
              </div>

              <div className="bg-[#1E293B] text-slate-200 px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="font-medium tracking-wide">
                  <span className="font-bold text-white">{config.monthName}</span> ·{' '}
                  {config.channel} · Líder: <span className="font-semibold">{config.leader}</span> ·
                  Corte: <span className="font-bold text-sky-300">{cutoffDateFormatted}</span>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="cutoff-select" className="text-xs font-semibold text-slate-300">
                    Día de corte:
                  </label>
                  <select
                    id="cutoff-select"
                    value={cutoffDay}
                    onChange={(e) => setCutoffDay(Number(e.target.value))}
                    className="bg-white text-slate-900 font-bold text-xs px-2.5 py-1 rounded border border-slate-300 focus:outline-none cursor-pointer"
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
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                <span>
                  {analytics.warnings.length === 0
                    ? 'Controles: OK'
                    : `Controles: ${analytics.warnings.length} alerta(s) de captura detectada(s)`}
                </span>
                <span className="text-[11px] font-normal opacity-80">
                  Cálculos acumulados del 01/11/{config.year} al {cutoffDateFormatted}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 items-stretch bg-slate-50">
                <div className="md:col-span-2 bg-[#0F172A] text-white px-4 py-2.5 flex items-center font-extrabold text-xs uppercase tracking-wider">
                  FILTRAR TIENDA:
                </div>
                <div className="md:col-span-4 bg-sky-50 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
                  <select
                    value={storeFilter}
                    onChange={(e) => setStoreFilter(e.target.value)}
                    className="w-full bg-transparent text-slate-900 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">Todas ({STORES_CATALOG.length} tiendas)</option>
                    {STORES_CATALOG.map((st) => (
                      <option key={st.id} value={st.id}>
                        {config.storeNames[st.id] || st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-6 px-4 py-2.5 flex items-center text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100/80">
                  {storeFilter === 'ALL'
                    ? `Vista consolidada: ${STORES_CATALOG.map(
                        (s) => config.storeNames[s.id] || s.id
                      ).join(' · ')}`
                    : `Vista individual de tienda: ${config.storeNames[storeFilter] || storeFilter}`}
                </div>
              </div>
            </div>

            {/* BLOQUE 1 DE 6 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  PPTO ACUMULADO
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {fmtMillions(analytics.cumPptoCutoff, 1)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  Ppto del mes:{' '}
                  <span className="font-bold text-slate-700">
                    {fmtMillions(analytics.monthPpto, 1)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  VENTA ACUMULADA
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {fmtMillions(analytics.cumSalesCutoff, 1)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  Día de corte:{' '}
                  <span className="font-bold text-slate-700">
                    {fmtMillions(analytics.cutoffRow.sales, 2)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  % CUMPLIMIENTO
                </div>
                <div
                  className={`text-2xl font-black mt-1.5 ${
                    analytics.cumCompliance >= 100
                      ? 'text-[#059669]'
                      : analytics.cumCompliance >= 85
                      ? 'text-[#D97706]'
                      : 'text-slate-900'
                  }`}
                >
                  {fmtPct(analytics.cumCompliance, 1)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  Del día:{' '}
                  <span className="font-bold text-slate-700">
                    {fmtPct(analytics.cutoffRow.complianceDay, 1)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  DEUDA (−) / COLCHÓN (+) VS PPTO
                </div>
                <div
                  className={`text-2xl font-black mt-1.5 ${
                    analytics.cumDebt < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                  }`}
                >
                  {fmtMillions(analytics.cumDebt, 1, true)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  {analytics.cutoffRow.debtDay < 0 ? 'Deuda del día: ' : 'Colchón del día: '}
                  <span
                    className={`font-bold ${
                      analytics.cutoffRow.debtDay < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                    }`}
                  >
                    {fmtMillions(analytics.cutoffRow.debtDay, 1, true)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  VENTA PERDIDA (−) / A FAVOR (+) REAL
                </div>
                <div
                  className={`text-2xl font-black mt-1.5 ${
                    analytics.impactAllThree < -1
                      ? 'text-[#E11D48]'
                      : analytics.impactAllThree > 1
                      ? 'text-[#059669]'
                      : 'text-slate-900'
                  }`}
                >
                  {fmtMillions(analytics.impactAllThree, 1, true)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  Conv. + APF + PPF a la meta
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  MAYOR PALANCA
                </div>
                <div
                  className={`text-xl sm:text-2xl font-black mt-1.5 ${
                    analytics.topLosingLever ? 'text-[#E11D48]' : 'text-slate-900'
                  }`}
                >
                  {analytics.topLosingLever ? analytics.topLosingLever.name : 'Todos en meta'}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  {analytics.topLosingLever
                    ? `Pérdida: ${fmtMillions(analytics.topLosingLever.impact, 1)}`
                    : 'Sin venta perdida'}
                </div>
              </div>
            </div>

            {/* BLOQUE 2 DE 6 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  {storeFilter === 'ALL' ? 'CONVERSIÓN ZONA' : 'CONVERSIÓN TIENDA'}
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {fmtPct(analytics.cumConversion, 1)}
                </div>
                <div className="text-xs mt-1.5 font-semibold min-h-[16px]">
                  {analytics.cumTrafficCutoff > 0 && analytics.cumTicketsCutoff > 0 ? (
                    <span
                      className={
                        analytics.impactConv < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                      }
                    >
                      {analytics.impactConv < 0 ? '▼ Venta perdida ' : '▲ A favor '}
                      {fmtMillions(analytics.impactConv, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-400">Meta: {fmtPct(config.targetConversion, 1)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  APF (ART. POR FACTURA)
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {fmtDec(analytics.cumAPF, 2)}
                </div>
                <div className="text-xs mt-1.5 font-semibold min-h-[16px]">
                  {analytics.cumTicketsCutoff > 0 && analytics.cumUnitsCutoff > 0 ? (
                    <span
                      className={
                        analytics.impactAPF < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                      }
                    >
                      {analytics.impactAPF < 0 ? '▼ Venta perdida ' : '▲ A favor '}
                      {fmtMillions(analytics.impactAPF, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-400">Meta: {fmtDec(config.targetAPF, 2)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  PPF (PROM. POR FACTURA)
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {analytics.cumTicketsCutoff > 0 ? fmtCOP(analytics.cumPPF) : '-'}
                </div>
                <div className="text-xs mt-1.5 font-semibold min-h-[16px]">
                  {analytics.cumTicketsCutoff > 0 && analytics.cumSalesCutoff > 0 ? (
                    <span
                      className={
                        analytics.impactPPF < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                      }
                    >
                      {analytics.impactPPF < 0 ? '▼ Venta perdida ' : '▲ A favor '}
                      {fmtMillions(analytics.impactPPF, 2, true)}
                    </span>
                  ) : (
                    <span className="text-slate-400">Meta: {fmtCOP(config.targetPPF)}</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  PPA (PRECIO POR ARTÍCULO)
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {analytics.cumUnitsCutoff > 0 ? fmtCOP(analytics.cumPPA) : '-'}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  Deseado:{' '}
                  <span className="font-bold text-slate-700">
                    {fmtThousandsK(analytics.ppaTarget)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  TRÁFICO ACUMULADO
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {fmtInt(analytics.cumTrafficCutoff, true)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  {storeFilter === 'ALL'
                    ? 'Visitas zona hasta el corte'
                    : 'Visitas tienda hasta el corte'}
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  FACTURAS ACUMULADAS
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1.5">
                  {fmtInt(analytics.cumTicketsCutoff, true)}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-medium">
                  Unidades:{' '}
                  <span className="font-bold text-slate-700">
                    {fmtInt(analytics.cumUnitsCutoff)}
                  </span>
                </div>
              </div>
            </div>

            {/* SECCIÓN 3: EVOLUCIÓN DIARIA */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                EVOLUCIÓN DIARIA DE LA ZONA: PRESUPUESTO VS VENTA
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-800 mb-3">
                    Ppto vs Venta por día ($)
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.daily}
                        margin={{ top: 5, right: 10, left: 10, bottom: 25 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="shortLabel"
                          angle={-90}
                          textAnchor="end"
                          interval={0}
                          height={48}
                          tick={{ fill: '#475569', fontSize: 10 }}
                        />
                        <YAxis
                          tickFormatter={(v) => `${Math.round(v / 1_000_000)}M`}
                          tick={{ fill: '#475569', fontSize: 10 }}
                          width={42}
                        />
                        <Tooltip
                          formatter={(val, name) => [fmtCOP(val), name]}
                          labelFormatter={(l) => `Fecha: ${l} Nov`}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                        <Bar dataKey="ppto" name="Ppto del día" fill="#64748B" radius={[2, 2, 0, 0]} />
                        <Bar dataKey="sales" name="Venta" fill="#0284C7" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-800 mb-3">
                    Acumulado: venta vs ppto ($)
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.daily}
                        margin={{ top: 5, right: 10, left: 10, bottom: 25 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="shortLabel"
                          angle={-90}
                          textAnchor="end"
                          interval={0}
                          height={48}
                          tick={{ fill: '#475569', fontSize: 10 }}
                        />
                        <YAxis
                          tickFormatter={(v) => `${Math.round(v / 1_000_000)}M`}
                          tick={{ fill: '#475569', fontSize: 10 }}
                          width={45}
                        />
                        <Tooltip
                          formatter={(val, name) => [fmtCOP(val), name]}
                          labelFormatter={(l) => `Acumulado al ${l} Nov`}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                        <Bar
                          dataKey="cumPpto"
                          name="Ppto acumulado"
                          fill="#64748B"
                          radius={[2, 2, 0, 0]}
                        />
                        <Bar
                          dataKey="cumSales"
                          name="Venta acumulada"
                          fill="#4F46E5"
                          radius={[2, 2, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* SECCIÓN 4: CUMPLIMIENTO POR SEMANA Y POR EVENTO */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                CUMPLIMIENTO POR SEMANA Y POR EVENTO
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-800 mb-3">
                    Ppto vs Venta por semana ($M)
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.weeklySummary}
                        margin={{ top: 5, right: 15, left: 0, bottom: 15 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: '#475569', fontSize: 10, fontWeight: 600 }}
                          interval={0}
                        />
                        <YAxis
                          tickFormatter={(v) => `${v.toFixed(0)}`}
                          tick={{ fill: '#475569', fontSize: 10 }}
                          width={38}
                        />
                        <Tooltip
                          formatter={(val, name) => [`$${Number(val).toFixed(2)}M`, name]}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                        <Bar dataKey="pptoM" name="Ppto ($M)" fill="#64748B" maxBarSize={36} />
                        <Bar dataKey="salesM" name="Venta ($M)" fill="#0284C7" maxBarSize={36} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm sm:text-base font-extrabold text-slate-800 mb-3">
                    Ppto vs Venta por evento comercial ($M)
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.eventSummary}
                        margin={{ top: 5, right: 15, left: 0, bottom: 35 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="event"
                          tick={{ fill: '#475569', fontSize: 9, fontWeight: 600 }}
                          interval={0}
                          angle={-15}
                          textAnchor="end"
                          height={50}
                        />
                        <YAxis
                          tickFormatter={(v) => `${v.toFixed(0)}`}
                          tick={{ fill: '#475569', fontSize: 10 }}
                          width={38}
                        />
                        <Tooltip
                          formatter={(val, name) => [`$${Number(val).toFixed(2)}M`, name]}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                        <Bar dataKey="pptoM" name="Ppto ($M)" fill="#64748B" maxBarSize={36} />
                        <Bar dataKey="salesM" name="Venta ($M)" fill="#4F46E5" maxBarSize={36} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* SECCIÓN 5: KPIs DIARIOS VS DESEADO */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                KPIs DIARIOS VS DESEADO: CONVERSIÓN, APF Y PPF
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    Conversión diaria vs deseado (%)
                  </h3>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.daily.map((d) => ({
                          label: d.shortLabel,
                          real: Number(d.conversion.toFixed(1)),
                          target: config.targetConversion,
                        }))}
                        margin={{ top: 5, right: 5, left: -10, bottom: 25 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          angle={-90}
                          textAnchor="end"
                          interval={1}
                          height={45}
                          tick={{ fill: '#475569', fontSize: 9 }}
                        />
                        <YAxis tick={{ fill: '#475569', fontSize: 10 }} />
                        <Tooltip
                          formatter={(v, n) => [`${v}%`, n]}
                          contentStyle={{ fontSize: '11px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="real" name="Conversión (%)" fill="#0F172A" />
                        <Bar dataKey="target" name="Deseado" fill="#059669" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    APF diario vs deseado
                  </h3>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.daily.map((d) => ({
                          label: d.shortLabel,
                          real: Number(d.apf.toFixed(2)),
                          target: config.targetAPF,
                        }))}
                        margin={{ top: 5, right: 5, left: -10, bottom: 25 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          angle={-90}
                          textAnchor="end"
                          interval={1}
                          height={45}
                          tick={{ fill: '#475569', fontSize: 9 }}
                        />
                        <YAxis tick={{ fill: '#475569', fontSize: 10 }} />
                        <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="real" name="APF" fill="#0284C7" />
                        <Bar dataKey="target" name="Deseado" fill="#059669" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    PPF diario vs deseado ($)
                  </h3>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.daily.map((d) => ({
                          label: d.shortLabel,
                          real: Math.round(d.ppf),
                          target: config.targetPPF,
                        }))}
                        margin={{ top: 5, right: 5, left: 5, bottom: 25 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          angle={-90}
                          textAnchor="end"
                          interval={1}
                          height={45}
                          tick={{ fill: '#475569', fontSize: 9 }}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                          tick={{ fill: '#475569', fontSize: 10 }}
                          width={46}
                        />
                        <Tooltip
                          formatter={(v, n) => [fmtCOP(v), n]}
                          contentStyle={{ fontSize: '11px', borderRadius: '8px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="real" name="PPF ($)" fill="#4F46E5" />
                        <Bar dataKey="target" name="Deseado" fill="#059669" />
                      </BarChart>
                    </ResponsiveContainer>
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
                <div className="lg:col-span-6 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    Venta perdida (−) / a favor (+) real por palanca ($M)
                  </h3>
                  <div className="h-52 w-full">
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
                        margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 10 }} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fontSize: 11, fontWeight: 700, fill: '#334155' }}
                          width={75}
                        />
                        <ReferenceLine x={0} stroke="#64748b" />
                        <Tooltip
                          formatter={(v) => [`$${Number(v).toFixed(2)}M`, 'Impacto ($M)']}
                        />
                        <Bar dataKey="val" name="Venta perdida (−) / a favor (+) ($M)" barSize={22}>
                          {[
                            analytics.impactAllThree,
                            analytics.impactPPF,
                            analytics.impactAPF,
                            analytics.impactConv,
                          ].map((v, idx) => (
                            <Cell
                              key={idx}
                              fill={v < -0.01 ? '#E11D48' : v > 0.01 ? '#059669' : '#94A3B8'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0F172A] text-white">
                          <th className="py-2 px-3 font-bold">Indicador</th>
                          <th className="py-2 px-3 text-right font-bold">Venta perdida</th>
                          <th className="py-2 px-3 text-center font-bold">Semáforo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {analytics.levers.map((lev) => (
                          <tr key={lev.key}>
                            <td className="py-2.5 px-3 font-bold text-slate-800">{lev.name}</td>
                            <td
                              className={`py-2.5 px-3 text-right font-bold ${
                                lev.impact < -1
                                  ? 'text-[#E11D48]'
                                  : lev.impact > 1
                                  ? 'text-[#059669]'
                                  : 'text-slate-500'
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
                                    : lev.status.tone === 'amber'
                                    ? 'bg-amber-50 text-[#D97706] border border-amber-200'
                                    : lev.status.tone === 'green'
                                    ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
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

                  <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-800">
                    {analytics.topLosingLever
                      ? `Foco: ${analytics.topLosingLever.name} concentra la mayor venta perdida (${fmtMillions(
                          analytics.topLosingLever.impact,
                          1
                        )}).`
                      : 'Foco: ningún indicador pierde venta por ahora (todos en meta).'}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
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

            {/* SECCIÓN 7: ESTE AÑO VS AÑO PASADO */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                ESTE AÑO VS AÑO PASADO (acumulado al corte · Zona)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    VENTA VS AÑO PASADO
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmtPct(analytics.varSalesYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Este año {fmtMillions(analytics.zoneSalesCutoff, 0)} vs{' '}
                    {fmtMillions(analytics.lySalesCutoff, 0)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    FACTURAS VS AÑO PASADO
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmtPct(analytics.varTicketsYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Este año {fmtInt(analytics.zoneTicketsCutoff)} vs{' '}
                    {fmtInt(analytics.lyTicketsCutoff)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    TRÁFICO VS AÑO PASADO
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmtPct(analytics.varTrafficYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Este año {fmtInt(analytics.zoneTrafficCutoff)} vs{' '}
                    {fmtInt(analytics.lyTrafficCutoff)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    CONVERSIÓN VS AÑO PASADO
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmtDec(analytics.varConvPP, 1)} pp
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Este año {fmtPct(analytics.zoneConvCutoff, 0)} vs{' '}
                    {fmtPct(analytics.lyConvCutoff, 0)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    PPF VS AÑO PASADO
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmtPct(analytics.varPPFYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {fmtCOP(analytics.zonePPFCutoff)} vs {fmtCOP(analytics.lyPPFCutoff)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    APF VS AÑO PASADO
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmtPct(analytics.varAPFYoY, 1, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Este año {fmtDec(analytics.zoneAPFCutoff, 1)} vs{' '}
                    {fmtDec(analytics.lyAPFCutoff, 1)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    Venta diaria: este año vs año pasado ($)
                  </h3>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.daily.map((d) => ({
                          label: d.shortLabel,
                          Venta: d.zoneSales,
                          'Venta LY': d.ly.salesLY,
                        }))}
                        margin={{ top: 5, right: 10, left: 10, bottom: 25 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          angle={-90}
                          textAnchor="end"
                          interval={0}
                          height={45}
                          tick={{ fill: '#475569', fontSize: 9 }}
                        />
                        <YAxis
                          tickFormatter={(v) => `${Math.round(v / 1_000_000)}M`}
                          tick={{ fill: '#475569', fontSize: 10 }}
                          width={40}
                        />
                        <Tooltip formatter={(v, n) => [fmtCOP(v), n]} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="Venta" fill="#0F172A" />
                        <Bar dataKey="Venta LY" fill="#94A3B8" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    Variación % vs año pasado por indicador
                  </h3>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={[
                          { name: 'PPA', val: Number(analytics.varPPAYoY.toFixed(1)) },
                          { name: 'PPF', val: Number(analytics.varPPFYoY.toFixed(1)) },
                          { name: 'APF', val: Number(analytics.varAPFYoY.toFixed(1)) },
                          { name: 'Conversión', val: Number(analytics.varConvPP.toFixed(1)) },
                          { name: 'Tráfico', val: Number(analytics.varTrafficYoY.toFixed(1)) },
                          { name: 'Facturas', val: Number(analytics.varTicketsYoY.toFixed(1)) },
                          { name: 'Unidades', val: Number(analytics.varUnitsYoY.toFixed(1)) },
                          { name: 'Venta', val: Number(analytics.varSalesYoY.toFixed(1)) },
                        ]}
                        margin={{ top: 5, right: 20, left: 15, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fontSize: 10, fontWeight: 700, fill: '#334155' }}
                          width={75}
                        />
                        <ReferenceLine x={0} stroke="#64748b" />
                        <Tooltip formatter={(v) => [`${v}%`, 'Var. %']} />
                        <Bar dataKey="val" name="Var. %" fill="#0284C7" barSize={14} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* SECCIÓN 8: DESEMPEÑO POR TIENDA DE LA ZONA */}
            <div className="space-y-3">
              <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm uppercase tracking-wider border border-slate-300">
                DESEMPEÑO POR TIENDA DE LA ZONA
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    MEJOR VENTA
                  </div>
                  <div className="text-sm font-black text-slate-900 mt-1 truncate">
                    {analytics.bestSalesStore ? analytics.bestSalesStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Venta: {fmtMillions(analytics.bestSalesStore?.sales || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    MEJOR CUMPLIMIENTO
                  </div>
                  <div className="text-sm font-black text-slate-900 mt-1 truncate">
                    {analytics.bestCompStore ? analytics.bestCompStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Cumple: {fmtPct(analytics.bestCompStore?.compliance || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    MAYOR CONVERSIÓN
                  </div>
                  <div className="text-sm font-black text-slate-900 mt-1 truncate">
                    {analytics.bestConvStore ? analytics.bestConvStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Conv: {fmtPct(analytics.bestConvStore?.conversion || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    MAYOR PPF
                  </div>
                  <div className="text-sm font-black text-slate-900 mt-1 truncate">
                    {analytics.bestPPFStore ? analytics.bestPPFStore.name : '-'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    PPF: {fmtDec(analytics.bestPPFStore?.ppf || 0, 1)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    TIENDAS CON VENTA
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {analytics.storesWithSales.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    de {STORES_CATALOG.length} tiendas en la zona
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    VENTA PROMEDIO POR TIENDA
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmtMillions(analytics.avgSalesPerStore, 1)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">Acumulado al corte</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-xs font-extrabold text-slate-800 px-2">
                  Indicador por tienda ►
                </span>
                <div className="bg-sky-50 border border-sky-200 rounded-lg px-3 py-1">
                  <select
                    value={rankingIndicator}
                    onChange={(e) => setRankingIndicator(e.target.value)}
                    className="bg-transparent text-xs sm:text-sm font-extrabold text-slate-900 focus:outline-none cursor-pointer"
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

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    Ppto vs Venta por tienda ($)
                  </h3>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.storesList.map((s) => ({
                          name: s.name,
                          'Ppto acumulado': s.ppto,
                          'Venta acumulada': s.sales,
                        }))}
                        margin={{ top: 10, right: 15, left: 10, bottom: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 10, fontWeight: 700 }}
                          interval={0}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${Math.round(v / 1_000_000)}M`}
                          tick={{ fontSize: 10 }}
                          width={48}
                        />
                        <Tooltip formatter={(v, n) => [fmtCOP(v), n]} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar
                          dataKey="Ppto acumulado"
                          fill="#64748B"
                          maxBarSize={32}
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Venta acumulada"
                          fill="#0284C7"
                          maxBarSize={32}
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-center text-sm font-extrabold text-slate-800 mb-2">
                    Ranking de tiendas por indicador
                  </h3>
                  <div className="h-72 w-full">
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
                          name: s.name,
                          valor: extractVal(s),
                        }))
                        .sort((a, b) => b.valor - a.valor);

                      return (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            layout="vertical"
                            data={rankingData}
                            margin={{ top: 5, right: 25, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e2e8f0"
                              horizontal={false}
                            />
                            <XAxis type="number" tick={{ fontSize: 10 }} />
                            <YAxis
                              type="category"
                              dataKey="name"
                              width={70}
                              interval={0}
                              tick={{ fontSize: 10, fontWeight: 700, fill: '#334155' }}
                            />
                            <Tooltip />
                            <Bar
                              dataKey="valor"
                              name={`Valor · ${rankingIndicator.toUpperCase()}`}
                              fill="#0F172A"
                              barSize={16}
                              radius={[0, 4, 4, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 2: RESUMEN ZONA
           ==================================================================== */}
        {activeTab === 'resumen' && (
          <div className="space-y-6">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs">
              <div className="bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold uppercase">
                    RESUMEN ZONA · {config.zoneCode} · {config.zoneName}
                    {activeStoreTitleSuffix}
                  </h2>
                  <p className="text-xs text-slate-300">
                    Corte al {cutoffDateFormatted} · Vista: {activeScopeLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300">Día de corte:</span>
                  <select
                    value={cutoffDay}
                    onChange={(e) => setCutoffDay(Number(e.target.value))}
                    className="bg-white text-slate-900 font-bold text-xs px-2.5 py-1 rounded cursor-pointer"
                  >
                    {Array.from({ length: 30 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Día {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 items-stretch bg-slate-50 border-t border-slate-200">
                <div className="md:col-span-2 bg-[#1E293B] text-white px-4 py-2.5 flex items-center font-extrabold text-xs uppercase tracking-wider">
                  FILTRAR VISTA:
                </div>
                <div className="md:col-span-4 bg-sky-50 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
                  <select
                    value={storeFilter}
                    onChange={(e) => setStoreFilter(e.target.value)}
                    className="w-full bg-transparent text-slate-900 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">Total Zona ({STORES_CATALOG.length} tiendas)</option>
                    {STORES_CATALOG.map((st) => (
                      <option key={st.id} value={st.id}>
                        {config.storeNames[st.id] || st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-6 px-4 py-2.5 flex items-center text-xs sm:text-sm font-semibold text-slate-700">
                  Mostrando presupuesto, venta y agrupaciones para:{' '}
                  <strong className="ml-1 text-slate-900">{activeScopeLabel}</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  CORTE Y ACUMULADO DEL MES ({activeScopeLabel})
                </div>
                <table className="w-full text-sm border-collapse">
                  <tbody className="divide-y divide-slate-200">
                    {[
                      ['Ppto del mes ($)', fmtCOP(analytics.monthPpto)],
                      ['Ppto acumulado al corte ($)', fmtCOP(analytics.cumPptoCutoff)],
                      ['Venta acumulada al corte ($)', fmtCOP(analytics.cumSalesCutoff)],
                      ['% Cumplimiento acumulado', fmtPct(analytics.cumCompliance, 1)],
                      [
                        'Deuda (−) / Colchón (+) acumulado ($)',
                        fmtCOP(analytics.cumDebt),
                      ],
                      ['Ppto del día de corte ($)', fmtCOP(analytics.cutoffRow.ppto)],
                      ['Venta del día de corte ($)', fmtCOP(analytics.cutoffRow.sales)],
                      ['Unidades acumuladas', fmtInt(analytics.cumUnitsCutoff)],
                      ['Facturas acumuladas', fmtInt(analytics.cumTicketsCutoff)],
                      ['Tráfico acumulado', fmtInt(analytics.cumTrafficCutoff)],
                      ['Conversión (%)', fmtPct(analytics.cumConversion, 2)],
                      ['APF (Artículos por factura)', fmtDec(analytics.cumAPF, 2)],
                      ['PPF (Promedio por factura)', fmtCOP(analytics.cumPPF)],
                      ['PPA (Precio por artículo)', fmtCOP(analytics.cumPPA)],
                      ['Venta perdida real (Los 3 KPIs)', fmtCOP(analytics.impactAllThree)],
                    ].map(([label, val], i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-semibold text-slate-700">{label}</td>
                        <td className="py-2 px-4 text-right font-extrabold text-slate-900">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  ESTE AÑO VS AÑO PASADO (ACUMULADO AL CORTE · ZONA)
                </div>
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-xs font-bold text-slate-600 border-b border-slate-200">
                      <th className="py-2 px-4 text-left">Indicador</th>
                      <th className="py-2 px-3 text-right">Este Año</th>
                      <th className="py-2 px-3 text-right">Año Pasado</th>
                      <th className="py-2 px-4 text-right">Variación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">Venta ($)</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtCOP(analytics.zoneSalesCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtCOP(analytics.lySalesCutoff)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtPct(analytics.varSalesYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">Unidades (#)</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtInt(analytics.zoneUnitsCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtInt(analytics.lyUnitsCutoff)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtPct(analytics.varUnitsYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">Facturas (#)</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtInt(analytics.zoneTicketsCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtInt(analytics.lyTicketsCutoff)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtPct(analytics.varTicketsYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">Tráfico (#)</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtInt(analytics.zoneTrafficCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtInt(analytics.lyTrafficCutoff)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtPct(analytics.varTrafficYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">Conversión (%)</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtPct(analytics.zoneConvCutoff, 1)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtPct(analytics.lyConvCutoff, 1)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtDec(analytics.varConvPP, 1)} pp</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">APF</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtDec(analytics.zoneAPFCutoff, 2)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtDec(analytics.lyAPFCutoff, 2)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtPct(analytics.varAPFYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">PPF ($)</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtCOP(analytics.zonePPFCutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtCOP(analytics.lyPPFCutoff)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtPct(analytics.varPPFYoY, 1, true)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-semibold">PPA ($)</td>
                      <td className="py-2.5 px-3 text-right font-bold">{fmtCOP(analytics.zonePPACutoff)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{fmtCOP(analytics.lyPPACutoff)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold">{fmtPct(analytics.varPPAYoY, 1, true)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase">
                  RESUMEN POR SEMANA COMERCIAL ({activeScopeLabel})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <th className="py-2 px-3 text-left">Semana</th>
                        <th className="py-2 px-3 text-right">Ppto ($)</th>
                        <th className="py-2 px-3 text-right">Venta ($)</th>
                        <th className="py-2 px-3 text-right">% Cumpl.</th>
                        <th className="py-2 px-3 text-right">Deuda/Colchón</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {analytics.weeklySummary.map((w) => (
                        <tr key={w.week} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-bold text-slate-800">{w.label}</td>
                          <td className="py-2 px-3 text-right">{fmtCOP(w.ppto)}</td>
                          <td className="py-2 px-3 text-right font-bold">{fmtCOP(w.sales)}</td>
                          <td className="py-2 px-3 text-right font-bold">{fmtPct(w.compliance, 1)}</td>
                          <td
                            className={`py-2 px-3 text-right font-bold ${
                              w.debt < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                            }`}
                          >
                            {fmtCOP(w.debt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase">
                  RESUMEN POR EVENTO COMERCIAL ({activeScopeLabel})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <th className="py-2 px-3 text-left">Evento Comercial</th>
                        <th className="py-2 px-3 text-right">Ppto ($)</th>
                        <th className="py-2 px-3 text-right">Venta ($)</th>
                        <th className="py-2 px-3 text-right">% Cumpl.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {analytics.eventSummary.map((ev, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-semibold text-slate-800">{ev.event}</td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">{fmtCOP(ev.ppto)}</td>
                          <td className="py-2 px-3 text-right font-bold whitespace-nowrap">{fmtCOP(ev.sales)}</td>
                          <td className="py-2 px-3 text-right font-bold whitespace-nowrap">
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
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="py-2 px-3 text-left">Quincena</th>
                      <th className="py-2 px-3 text-right">Ppto ($)</th>
                      <th className="py-2 px-3 text-right">Venta ($)</th>
                      <th className="py-2 px-3 text-right">% Cumpl.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {analytics.quincenaSummary.map((q, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold">{q.label}</td>
                        <td className="py-2.5 px-3 text-right">{fmtCOP(q.ppto)}</td>
                        <td className="py-2.5 px-3 text-right font-bold">{fmtCOP(q.sales)}</td>
                        <td className="py-2.5 px-3 text-right font-bold">{fmtPct(q.compliance, 1)}</td>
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
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="py-2 px-3 text-left">Tipo de Día</th>
                      <th className="py-2 px-3 text-center">Días</th>
                      <th className="py-2 px-3 text-right">Ppto ($)</th>
                      <th className="py-2 px-3 text-right">Venta ($)</th>
                      <th className="py-2 px-3 text-right">% Cumpl.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {analytics.dayTypeSummary.map((dt, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold">{dt.dayType}</td>
                        <td className="py-2.5 px-3 text-center">{dt.count}</td>
                        <td className="py-2.5 px-3 text-right">{fmtCOP(dt.ppto)}</td>
                        <td className="py-2.5 px-3 text-right font-bold">{fmtCOP(dt.sales)}</td>
                        <td className="py-2.5 px-3 text-right font-bold">{fmtPct(dt.compliance, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 3: CAPTURA
           ==================================================================== */}
        {activeTab === 'captura' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold uppercase">
                  HOJA CAPTURA · CONSOLIDADO DIARIO DE ZONA Y AÑO PASADO (LY)
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Las columnas de este año se alimentan automáticamente de "Venta por Tienda". Las celdas celestes permiten ingresar los datos diarios del Año Pasado (LY).
                </p>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[700px]">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 font-extrabold uppercase border-b border-slate-300 shadow-xs">
                  <tr>
                    <th className="py-2.5 px-2 text-center">Fecha</th>
                    <th className="py-2.5 px-2 text-center">Día</th>
                    <th className="py-2.5 px-2 text-center">Sem</th>
                    <th className="py-2.5 px-2 text-center">Qna</th>
                    <th className="py-2.5 px-2 text-left">Tipo Día</th>
                    <th className="py-2.5 px-2 text-left min-w-[180px]">Evento Comercial</th>
                    <th className="py-2.5 px-2 text-right">Ppto Día</th>
                    <th className="py-2.5 px-2 text-right">Venta Zona</th>
                    <th className="py-2.5 px-2 text-right">% Cumpl.</th>
                    <th className="py-2.5 px-2 text-right">Unds</th>
                    <th className="py-2.5 px-2 text-right">Fact.</th>
                    <th className="py-2.5 px-2 text-right">Tráf.</th>
                    <th className="py-2.5 px-2 text-right bg-sky-50">Venta LY ($)</th>
                    <th className="py-2.5 px-2 text-right bg-sky-50">Unds LY</th>
                    <th className="py-2.5 px-2 text-right bg-sky-50">Fact. LY</th>
                    <th className="py-2.5 px-2 text-right bg-sky-50">Tráf. LY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {analytics.daily.map((d, idx) => (
                    <tr key={d.day} className="hover:bg-slate-50">
                      <td className="py-2 px-2 text-center font-bold whitespace-nowrap">{d.dateStr}</td>
                      <td className="py-2 px-2 text-center">{d.dayName}</td>
                      <td className="py-2 px-2 text-center">{d.week}</td>
                      <td className="py-2 px-2 text-center">{d.quincena}</td>
                      <td className="py-2 px-2 whitespace-nowrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            d.isHoliday
                              ? 'bg-rose-50 text-[#E11D48]'
                              : d.dayType !== 'Entre semana'
                              ? 'bg-amber-50 text-[#D97706]'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {d.dayType}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-slate-700">{d.event}</td>
                      <td className="py-2 px-2 text-right font-medium whitespace-nowrap">
                        {fmtCOP(d.zonePpto)}
                      </td>
                      <td className="py-2 px-2 text-right font-extrabold text-slate-900 whitespace-nowrap">
                        {fmtCOP(d.zoneSales)}
                      </td>
                      <td className="py-2 px-2 text-right font-bold whitespace-nowrap">
                        {fmtPct(d.zonePpto > 0 ? (d.zoneSales / d.zonePpto) * 100 : 0, 1)}
                      </td>
                      <td className="py-2 px-2 text-right">{fmtInt(d.zoneUnits)}</td>
                      <td className="py-2 px-2 text-right">{fmtInt(d.zoneTickets)}</td>
                      <td className="py-2 px-2 text-right">{fmtInt(d.zoneTraffic)}</td>

                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.ly.salesLY || ''}
                          placeholder="0"
                          onChange={(e) => handleLYCellEdit(idx, 'salesLY', e.target.value)}
                          className="w-24 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0284C7]"
                        />
                      </td>
                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.ly.unitsLY || ''}
                          placeholder="0"
                          onChange={(e) => handleLYCellEdit(idx, 'unitsLY', e.target.value)}
                          className="w-16 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-900 focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.ly.ticketsLY || ''}
                          placeholder="0"
                          onChange={(e) => handleLYCellEdit(idx, 'ticketsLY', e.target.value)}
                          className="w-16 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-900 focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-1.5 bg-sky-50/40">
                        <input
                          type="number"
                          min="0"
                          value={d.ly.trafficLY || ''}
                          placeholder="0"
                          onChange={(e) => handleLYCellEdit(idx, 'trafficLY', e.target.value)}
                          className="w-16 text-right px-1.5 py-1 bg-sky-50/60 border border-sky-200 rounded font-bold text-slate-900 focus:outline-none"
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
            PESTAÑA 4: VENTA POR TIENDA
           ==================================================================== */}
        {activeTab === 'tiendas' && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold uppercase">
                  RESUMEN COMPARATIVO POR TIENDA (ACUMULADO AL CORTE {cutoffDateFormatted})
                </h2>
                <span className="text-xs text-sky-300 font-semibold">
                  Celdas celestes editables directamente y sincronizadas en línea
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-extrabold uppercase border-b border-slate-300">
                      <th className="py-2.5 px-3 text-left">Tienda</th>
                      <th className="py-2.5 px-2 text-center">Días Op.</th>
                      <th className="py-2.5 px-2 text-right">Ppto Acum.</th>
                      <th className="py-2.5 px-2 text-right">Venta Acum.</th>
                      <th className="py-2.5 px-2 text-right">% Cumpl.</th>
                      <th className="py-2.5 px-2 text-right">Deuda/Colchón</th>
                      <th className="py-2.5 px-2 text-right">% Part.</th>
                      <th className="py-2.5 px-2 text-right">Unds</th>
                      <th className="py-2.5 px-2 text-right">Fact.</th>
                      <th className="py-2.5 px-2 text-right">Tráfico</th>
                      <th className="py-2.5 px-2 text-right">Conv. %</th>
                      <th className="py-2.5 px-2 text-right">APF</th>
                      <th className="py-2.5 px-2 text-right">PPF</th>
                      <th className="py-2.5 px-2 text-right">PPA</th>
                      <th className="py-2.5 px-3 text-center">Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {[...analytics.storesList]
                      .sort((a, b) => b.sales - a.sales)
                      .map((s, idx) => (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-extrabold text-slate-900 whitespace-nowrap">
                            {s.name}
                          </td>
                          <td className="py-2.5 px-2 text-center">{s.operatedDays}</td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            {fmtCOP(s.ppto)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-extrabold text-slate-900 whitespace-nowrap">
                            {fmtCOP(s.sales)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold">
                            {fmtPct(s.compliance, 1)}
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right font-bold whitespace-nowrap ${
                              s.debt < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                            }`}
                          >
                            {fmtCOP(s.debt)}
                          </td>
                          <td className="py-2.5 px-2 text-right">{fmtPct(s.share, 1)}</td>
                          <td className="py-2.5 px-2 text-right">{fmtInt(s.units)}</td>
                          <td className="py-2.5 px-2 text-right">{fmtInt(s.tickets)}</td>
                          <td className="py-2.5 px-2 text-right">{fmtInt(s.traffic)}</td>
                          <td className="py-2.5 px-2 text-right">{fmtPct(s.conversion, 1)}</td>
                          <td className="py-2.5 px-2 text-right">{fmtDec(s.apf, 2)}</td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            {fmtCOP(s.ppf)}
                          </td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            {fmtCOP(s.ppa)}
                          </td>
                          <td className="py-2.5 px-3 text-center font-extrabold text-[#0F172A]">
                            #{idx + 1}
                          </td>
                        </tr>
                      ))}
                    <tr className="bg-[#0F172A] text-white font-extrabold">
                      <td className="py-2.5 px-3">TOTAL ZONA</td>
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
                <span className="text-xs text-slate-500">
                  Ppto asignado:{' '}
                  <strong className="text-slate-900">
                    {fmtCOPDecimals(
                      (records.stores[quickStore] || [])[quickDay - 1]?.ppto || 0
                    )}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Tienda</label>
                  <select
                    value={quickStore}
                    onChange={(e) => setQuickStore(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                  >
                    {STORES_CATALOG.map((st) => (
                      <option key={st.id} value={st.id}>
                        {config.storeNames[st.id] || st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Día Nov</label>
                  <select
                    value={quickDay}
                    onChange={(e) => setQuickDay(Number(e.target.value))}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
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
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">¿Operó?</label>
                  <select
                    value={quickOperated ? 'SI' : 'NO'}
                    onChange={(e) => setQuickOperated(e.target.value === 'SI')}
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold"
                  >
                    <option value="SI">Sí</option>
                    <option value="NO">No</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Venta ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={quickSales}
                    onChange={(e) => setQuickSales(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Unidades</label>
                  <input
                    type="number"
                    min="0"
                    value={quickUnits}
                    onChange={(e) => setQuickUnits(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Facturas</label>
                  <input
                    type="number"
                    min="0"
                    value={quickTickets}
                    onChange={(e) => setQuickTickets(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Tráfico</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={quickTraffic}
                      onChange={(e) => setQuickTraffic(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-2 bg-sky-50/60 border border-sky-200 rounded-lg text-xs font-bold text-right"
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
                <span className="text-xs font-extrabold uppercase text-slate-800">
                  DETALLE DIARIO POR TIENDA ({STORES_CATALOG.length * 30} REGISTROS · NOVIEMBRE 2026)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setStoreTabFilter('ALL')}
                    className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                      storeTabFilter === 'ALL'
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white text-slate-700 border border-slate-300'
                    }`}
                  >
                    Todas (300 filas)
                  </button>
                  {STORES_CATALOG.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setStoreTabFilter(st.id)}
                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                        storeTabFilter === st.id
                          ? 'bg-[#0F172A] text-white'
                          : 'bg-white text-slate-700 border border-slate-300'
                      }`}
                    >
                      {st.id}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto max-h-[650px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 font-extrabold uppercase border-b border-slate-300 shadow-xs">
                    <tr>
                      <th className="py-2.5 px-2 text-left">Tienda</th>
                      <th className="py-2.5 px-2 text-center">Fecha</th>
                      <th className="py-2.5 px-2 text-center">Día</th>
                      <th className="py-2.5 px-2 text-center bg-sky-50">¿Operó?</th>
                      <th className="py-2.5 px-2 text-right bg-sky-50">Ppto del día ($)</th>
                      <th className="py-2.5 px-2 text-right bg-sky-50">Venta ($)</th>
                      <th className="py-2.5 px-2 text-right bg-sky-50">Unds</th>
                      <th className="py-2.5 px-2 text-right bg-sky-50">Facturas</th>
                      <th className="py-2.5 px-2 text-right bg-sky-50">Tráfico</th>
                      <th className="py-2.5 px-2 text-right">% Cumpl.</th>
                      <th className="py-2.5 px-2 text-right">Conv.</th>
                      <th className="py-2.5 px-2 text-right">APF</th>
                      <th className="py-2.5 px-2 text-right">PPF</th>
                      <th className="py-2.5 px-2 text-right">PPA</th>
                      <th className="py-2.5 px-2 text-right">Deuda/Colchón</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {STORES_CATALOG.filter(
                      (st) => storeTabFilter === 'ALL' || storeTabFilter === st.id
                    )
                      .flatMap((st) =>
                        (records.stores[st.id] || []).map((r, idx) => ({
                          ...r,
                          idx,
                          storeId: st.id,
                          storeName: config.storeNames[st.id] || st.name,
                        }))
                      )
                      .map((row) => {
                        const meta = getDayMetadata(row.day, config.holidays, eventsMap);
                        const comp = row.ppto > 0 ? (row.sales / row.ppto) * 100 : 0;
                        const conv = row.traffic > 0 ? (row.tickets / row.traffic) * 100 : 0;
                        const apf = row.tickets > 0 ? row.units / row.tickets : 0;
                        const ppf = row.tickets > 0 ? row.sales / row.tickets : 0;
                        const ppa = row.units > 0 ? row.sales / row.units : 0;
                        const debt = row.sales - row.ppto;

                        return (
                          <tr
                            key={`${row.storeId}-${row.day}`}
                            className={`hover:bg-slate-50 ${
                              !row.operated ? 'opacity-60 bg-slate-100' : ''
                            }`}
                          >
                            <td className="py-1.5 px-2 font-bold text-slate-800 whitespace-nowrap">
                              {row.storeName}
                            </td>
                            <td className="py-1.5 px-2 text-center whitespace-nowrap">
                              {meta.dateStr}
                            </td>
                            <td className="py-1.5 px-2 text-center">{meta.dayName}</td>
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
                                className="bg-sky-50/60 border border-sky-200 rounded px-1 py-0.5 font-bold"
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
                                className="w-28 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-medium"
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
                                className="w-24 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-extrabold text-slate-900"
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
                                className="w-16 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-bold"
                              />
                            </td>
                            <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                              <input
                                type="number"
                                min="0"
                                value={row.tickets || ''}
                                placeholder="0"
                                onChange={(e) =>
                                  handleStoreCellEdit(
                                    row.storeId,
                                    row.idx,
                                    'tickets',
                                    e.target.value
                                  )
                                }
                                className="w-16 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-bold"
                              />
                            </td>
                            <td className="py-1.5 px-1.5 text-right bg-sky-50/40">
                              <input
                                type="number"
                                min="0"
                                value={row.traffic || ''}
                                placeholder="0"
                                onChange={(e) =>
                                  handleStoreCellEdit(
                                    row.storeId,
                                    row.idx,
                                    'traffic',
                                    e.target.value
                                  )
                                }
                                className="w-16 text-right px-1.5 py-0.5 bg-sky-50/60 border border-sky-200 rounded font-bold"
                              />
                            </td>
                            <td className="py-1.5 px-2 text-right font-bold">{fmtPct(comp, 1)}</td>
                            <td className="py-1.5 px-2 text-right">{fmtPct(conv, 1)}</td>
                            <td className="py-1.5 px-2 text-right">{fmtDec(apf, 2)}</td>
                            <td className="py-1.5 px-2 text-right whitespace-nowrap">
                              {fmtCOP(ppf)}
                            </td>
                            <td className="py-1.5 px-2 text-right whitespace-nowrap">
                              {fmtCOP(ppa)}
                            </td>
                            <td
                              className={`py-1.5 px-2 text-right font-bold whitespace-nowrap ${
                                debt < 0 ? 'text-[#E11D48]' : 'text-[#059669]'
                              }`}
                            >
                              {fmtCOP(debt)}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 5: VENTA PERDIDA REAL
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
                  <p className="text-xs text-slate-300 mt-0.5">
                    Simulación de impacto financiero llevando Conversión, APF y PPF a los KPIs deseados · Vista: {activeScopeLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300">Día de corte:</span>
                  <select
                    value={cutoffDay}
                    onChange={(e) => setCutoffDay(Number(e.target.value))}
                    className="bg-white text-slate-900 font-bold text-xs px-2.5 py-1 rounded cursor-pointer"
                  >
                    {Array.from({ length: 30 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Día {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 items-stretch bg-slate-50 border-t border-slate-200">
                <div className="md:col-span-2 bg-[#1E293B] text-white px-4 py-2.5 flex items-center font-extrabold text-xs uppercase tracking-wider">
                  FILTRAR VISTA:
                </div>
                <div className="md:col-span-4 bg-sky-50 px-3 py-1.5 flex items-center border-y md:border-y-0 md:border-x border-slate-200">
                  <select
                    value={storeFilter}
                    onChange={(e) => setStoreFilter(e.target.value)}
                    className="w-full bg-transparent text-slate-900 font-extrabold text-xs sm:text-sm text-center focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">Total Zona ({STORES_CATALOG.length} tiendas)</option>
                    {STORES_CATALOG.map((st) => (
                      <option key={st.id} value={st.id}>
                        {config.storeNames[st.id] || st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-6 px-4 py-2.5 flex items-center text-xs sm:text-sm font-semibold text-slate-700">
                  Analizando palancas comerciales para:{' '}
                  <strong className="ml-1 text-slate-900">{activeScopeLabel}</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-slate-200/80 text-[#0F172A] px-4 py-2.5 font-extrabold text-xs uppercase">
                  KPIs DESEADOS DE LA ZONA (EDITABLES)
                </div>
                <div className="p-4 space-y-4 text-sm">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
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
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-extrabold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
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
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-extrabold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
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
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-extrabold text-slate-900"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">
                      PPA deseado calculado (PPF / APF):
                    </span>
                    <span className="text-sm font-black text-[#0F172A]">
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
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <th className="py-2.5 px-4 text-left">Palanca / Escenario</th>
                        <th className="py-2.5 px-3 text-right">Real Actual</th>
                        <th className="py-2.5 px-3 text-right">Deseado</th>
                        <th className="py-2.5 px-3 text-right">Venta Simulada ($)</th>
                        <th className="py-2.5 px-4 text-right">Venta Perdida / A Favor ($)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-3 px-4 font-bold">1. Conversión a la meta</td>
                        <td className="py-3 px-3 text-right">{fmtPct(analytics.cumConversion, 1)}</td>
                        <td className="py-3 px-3 text-right">{fmtPct(config.targetConversion, 1)}</td>
                        <td className="py-3 px-3 text-right">
                          {fmtCOP(analytics.cumSalesCutoff - analytics.impactConv)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-extrabold ${
                            analytics.impactConv < -1 ? 'text-[#E11D48]' : 'text-[#059669]'
                          }`}
                        >
                          {fmtCOP(analytics.impactConv)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 font-bold">2. APF a la meta</td>
                        <td className="py-3 px-3 text-right">{fmtDec(analytics.cumAPF, 2)}</td>
                        <td className="py-3 px-3 text-right">{fmtDec(config.targetAPF, 2)}</td>
                        <td className="py-3 px-3 text-right">
                          {fmtCOP(analytics.cumSalesCutoff - analytics.impactAPF)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-extrabold ${
                            analytics.impactAPF < -1 ? 'text-[#E11D48]' : 'text-[#059669]'
                          }`}
                        >
                          {fmtCOP(analytics.impactAPF)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 font-bold">3. PPF a la meta</td>
                        <td className="py-3 px-3 text-right">{fmtCOP(analytics.cumPPF)}</td>
                        <td className="py-3 px-3 text-right">{fmtCOP(config.targetPPF)}</td>
                        <td className="py-3 px-3 text-right">
                          {fmtCOP(analytics.cumSalesCutoff - analytics.impactPPF)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-extrabold ${
                            analytics.impactPPF < -1 ? 'text-[#E11D48]' : 'text-[#059669]'
                          }`}
                        >
                          {fmtCOP(analytics.impactPPF)}
                        </td>
                      </tr>
                      <tr className="bg-[#0F172A] text-white font-extrabold">
                        <td className="py-3 px-4">4. Los tres KPIs deseados a la vez</td>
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
              <div className="bg-[#0F172A] text-white px-4 py-2.5 font-extrabold text-xs uppercase">
                DETALLE DIARIO DE VENTA PERDIDA REAL (30 DÍAS · {activeScopeLabel})
              </div>
              <div className="overflow-x-auto max-h-[520px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 font-extrabold uppercase border-b border-slate-300">
                    <tr>
                      <th className="py-2.5 px-3 text-center">Fecha</th>
                      <th className="py-2.5 px-2 text-center">Día</th>
                      <th className="py-2.5 px-3 text-right">Venta ($)</th>
                      <th className="py-2.5 px-2 text-right">Conv. %</th>
                      <th className="py-2.5 px-2 text-right">APF</th>
                      <th className="py-2.5 px-3 text-right">PPF ($)</th>
                      <th className="py-2.5 px-3 text-right">Impacto Conv.</th>
                      <th className="py-2.5 px-3 text-right">Impacto APF</th>
                      <th className="py-2.5 px-3 text-right">Impacto PPF</th>
                      <th className="py-2.5 px-3 text-right">Total 3 Palancas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {analytics.daily.map((d) => (
                      <tr
                        key={d.day}
                        className={`hover:bg-slate-50 ${
                          d.day > cutoffDay ? 'opacity-50 bg-slate-50/60' : ''
                        }`}
                      >
                        <td className="py-2 px-3 text-center font-bold">{d.dateStr}</td>
                        <td className="py-2 px-2 text-center">{d.dayName}</td>
                        <td className="py-2 px-3 text-right font-bold">{fmtCOP(d.sales)}</td>
                        <td className="py-2 px-2 text-right">{fmtPct(d.conversion, 1)}</td>
                        <td className="py-2 px-2 text-right">{fmtDec(d.apf, 2)}</td>
                        <td className="py-2 px-3 text-right">{fmtCOP(d.ppf)}</td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            d.lostConv < -1
                              ? 'text-[#E11D48]'
                              : d.lostConv > 1
                              ? 'text-[#059669]'
                              : 'text-slate-400'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostConv) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            d.lostAPF < -1
                              ? 'text-[#E11D48]'
                              : d.lostAPF > 1
                              ? 'text-[#059669]'
                              : 'text-slate-400'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostAPF) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            d.lostPPF < -1
                              ? 'text-[#E11D48]'
                              : d.lostPPF > 1
                              ? 'text-[#059669]'
                              : 'text-slate-400'
                          }`}
                        >
                          {d.hasData ? fmtCOP(d.lostPPF) : '-'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-extrabold ${
                            d.lostAllThree < -1
                              ? 'text-[#E11D48]'
                              : d.lostAllThree > 1
                              ? 'text-[#059669]'
                              : 'text-slate-400'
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
            PESTAÑA 6: PARÁMETROS
           ==================================================================== */}
        {activeTab === 'parametros' && (
          <div className="space-y-6">
            <div className="bg-[#0F172A] text-white px-5 py-4 rounded-xl shadow-xs">
              <h2 className="text-base sm:text-lg font-extrabold uppercase">
                PARÁMETROS GENERALES · ZONA, TIENDAS, FESTIVOS Y EVENTOS COMERCIALES
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
                <h3 className="text-sm font-extrabold uppercase text-[#0F172A] border-b border-slate-200 pb-2">
                  Identificación de Zona y Puntos de Venta ({STORES_CATALOG.length} Tiendas)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Código Zona</label>
                    <input
                      type="text"
                      value={config.zoneCode}
                      onChange={(e) => setConfig({ ...config, zoneCode: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Nombre Zona</label>
                    <input
                      type="text"
                      value={config.zoneName}
                      onChange={(e) => setConfig({ ...config, zoneName: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Canal</label>
                    <input
                      type="text"
                      value={config.channel}
                      onChange={(e) => setConfig({ ...config, channel: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Líder</label>
                    <input
                      type="text"
                      value={config.leader}
                      onChange={(e) => setConfig({ ...config, leader: e.target.value })}
                      className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold"
                    />
                  </div>

                  {STORES_CATALOG.map((st, idx) => (
                    <div key={st.id}>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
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
                        className="w-full px-3 py-2 bg-sky-50/60 border border-sky-200 rounded-lg font-bold"
                      />
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-200">
                  <h4 className="text-xs font-extrabold uppercase text-slate-700 mb-2">
                    Panel de Controles de Integridad en Tiempo Real
                  </h4>
                  {analytics.warnings.length === 0 ? (
                    <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center gap-2 border border-emerald-200">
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
                <div className="overflow-y-auto max-h-[540px]">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-100 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 text-center">Día</th>
                        <th className="py-2 px-3 text-center">Tipo</th>
                        <th className="py-2 px-3 text-left">Evento Comercial Asignado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {analytics.daily.map((d) => (
                        <tr key={d.day}>
                          <td className="py-1.5 px-3 text-center font-bold">{d.shortLabel}</td>
                          <td className="py-1.5 px-3 text-center">{d.dayType}</td>
                          <td className="py-1.5 px-3">
                            <select
                              value={d.event}
                              onChange={(e) =>
                                setEventsMap({ ...eventsMap, [d.day]: e.target.value })
                              }
                              className="w-full px-2 py-1 bg-sky-50/60 border border-sky-200 rounded font-medium"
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
