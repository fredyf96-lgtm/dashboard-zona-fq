  import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, X } from 'lucide-react';

export function useChartReplay(startDay, endDay, stepMs = 420) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentDay, setCurrentDay] = useState(null);

  const canReplay = Number(endDay) > Number(startDay);

  // Reinicia automáticamente si cambia el rango de fechas o el mes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentDay(null);
  }, [startDay, endDay]);

  useEffect(() => {
    if (!isPlaying || !canReplay) return undefined;

    const timer = setInterval(() => {
      setCurrentDay((prev) => {
        const base = prev === null ? startDay : prev;
        if (base >= endDay) {
          setIsPlaying(false);
          return endDay;
        }
        const next = base + 1;
        if (next >= endDay) {
          setIsPlaying(false);
        }
        return next;
      });
    }, stepMs);

    return () => clearInterval(timer);
  }, [isPlaying, startDay, endDay, stepMs, canReplay]);

  const togglePlay = () => {
    if (!canReplay) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentDay === null || currentDay >= endDay) {
      setCurrentDay(startDay);
    }
    setIsPlaying(true);
  };

  const replayFromStart = () => {
    if (!canReplay) return;
    setCurrentDay(startDay);
    setIsPlaying(true);
  };

  const reset = () => {
    setIsPlaying(false);
    setCurrentDay(null);
  };

  return {
    isPlaying,
    currentDay,
    isActive: currentDay !== null,
    activeEndDay: currentDay !== null ? currentDay : endDay,
    canReplay,
    togglePlay,
    replayFromStart,
    reset,
  };
}

export function ChartReplayButton({
  replay,
  monthShort,
  endDay,
  label = 'Ver avance',
}) {
  if (!replay?.canReplay) return null;

  if (!replay.isActive) {
    return (
      <button
        type="button"
        onClick={replay.togglePlay}
        title="Reproducir evolución día a día en este gráfico"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 hover:bg-[#0D9488] text-[#0D9488] hover:text-white border border-teal-200 hover:border-[#0D9488] text-[11px] font-extrabold transition-all cursor-pointer shrink-0"
      >
        <Play className="w-3 h-3 fill-current" />
        <span>{label}</span>
      </button>
    );
  }

  const finished = !replay.isPlaying && replay.currentDay >= endDay;

  return (
    <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-50 border border-teal-300 shadow-2xs shrink-0">
      <span className="inline-flex items-center gap-1.5 px-1.5 text-[11px] font-extrabold text-slate-950 whitespace-nowrap">
        <span
          className={`w-2 h-2 rounded-full ${
            replay.isPlaying ? 'bg-[#0D9488] animate-pulse' : 'bg-slate-400'
          }`}
        />
        <span>
          {String(replay.currentDay).padStart(2, '0')} {monthShort}
          <span className="text-slate-500 font-semibold">
            /{String(endDay).padStart(2, '0')}
          </span>
        </span>
      </span>

      <button
        type="button"
        onClick={finished ? replay.replayFromStart : replay.togglePlay}
        title={
          finished
            ? 'Repetir avance'
            : replay.isPlaying
            ? 'Pausar'
            : 'Continuar'
        }
        className="p-1 rounded-full bg-[#0D9488] hover:bg-teal-700 text-white transition-colors cursor-pointer"
      >
        {finished ? (
          <RotateCcw className="w-3 h-3" />
        ) : replay.isPlaying ? (
          <Pause className="w-3 h-3 fill-current" />
        ) : (
          <Play className="w-3 h-3 fill-current" />
        )}
      </button>

      <button
        type="button"
        onClick={replay.reset}
        title="Volver a vista fija completa"
        className="p-1 rounded-full text-slate-500 hover:text-slate-950 hover:bg-slate-200 transition-colors cursor-pointer"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

export function maskDailySeries(data, activeEndDay, fields = []) {
  return (data || []).map((row) => {
    const dayNum = Number(row.day);
    if (dayNum <= activeEndDay) return row;
    const copy = { ...row };
    fields.forEach((f) => {
      copy[f] = null;
    });
    return copy;
  });
}

export function computeFixedMaxDomain(data, keys = [], padRatio = 1.12) {
  let maxVal = 0;
  (data || []).forEach((row) => {
    keys.forEach((k) => {
      const n = Number(row?.[k]);
      if (Number.isFinite(n) && n > maxVal) maxVal = n;
    });
  });
  if (maxVal <= 0) return [0, 'auto'];
  const padded = maxVal * padRatio;
  if (padded < 10) return [0, Number(padded.toFixed(1))];
  return [0, Math.ceil(padded)];
}

function computeSignedDomainLocal(values, minPad = 10) {
  const nums = (values || []).map((v) => Number(v) || 0);
  const minVal = Math.min(0, ...nums);
  const maxVal = Math.max(0, ...nums);
  const span = Math.max(maxVal - minVal, minPad);
  const left = minVal < 0 ? Math.floor(minVal - span * 0.42) : 0;
  const right =
    maxVal > 0 ? Math.ceil(maxVal + span * 0.38) : Math.ceil(minPad * 0.5);
  return [left, right];
}

export function computeRankingReplayData({
  visibleStores,
  recordsStores,
  config,
  dailyAll,
  startDay,
  activeEndDay,
  fullEndDay,
  rankingIndicator,
  isMobile,
  isReplayActive,
}) {
  const isSignedMetric =
    rankingIndicator === 'debt' || rankingIndicator === 'varSalesYoY';

  const eligibleStores = (visibleStores || []).filter((st) => {
    const stCanal = config?.storeCanals?.[st.id] || st.canal;
    if (rankingIndicator === 'conversion' && stCanal === 'FQ') return false;
    return true;
  });

  const extractMetricFromTotals = (t, hasSensor) => {
    switch (rankingIndicator) {
      case 'sales':
        return Number((t.sales / 1_000_000).toFixed(2));
      case 'compliance':
        return Number((t.ppto > 0 ? (t.sales / t.ppto) * 100 : 0).toFixed(1));
      case 'varSalesYoY':
        return Number(
          (t.salesLY > 0 ? ((t.sales - t.salesLY) / t.salesLY) * 100 : 0).toFixed(
            1
          )
        );
      case 'conversion':
        return hasSensor && t.traffic > 0
          ? Number(((t.tickets / t.traffic) * 100).toFixed(1))
          : 0;
      case 'apf':
        return Number((t.tickets > 0 ? t.units / t.tickets : 0).toFixed(2));
      case 'ppf':
        return Number(
          ((t.tickets > 0 ? t.sales / t.tickets : 0) / 1000).toFixed(1)
        );
      case 'ppa':
        return Number(
          ((t.units > 0 ? t.sales / t.units : 0) / 1000).toFixed(1)
        );
      case 'debt':
        return Number(((t.sales - t.ppto) / 1_000_000).toFixed(2));
      default:
        return 0;
    }
  };

  const rows = [];
  const allSampledValues = [];

  eligibleStores.forEach((st) => {
    const stCanal = config?.storeCanals?.[st.id] || st.canal;
    const hasSensor = stCanal !== 'FQ';
    const stName = config?.storeNames?.[st.id] || st.name;
    const storeRows = recordsStores?.[st.id] || [];

    const running = {
      ppto: 0,
      sales: 0,
      units: 0,
      tickets: 0,
      traffic: 0,
      salesLY: 0,
    };

    let activeVal = 0;

    for (let d = startDay; d <= fullEndDay; d++) {
      const idx = d - 1;
      if (dailyAll?.[idx]?.matchesFilter && storeRows[idx]) {
        const r = storeRows[idx];
        running.ppto += Number(r.ppto) || 0;
        running.sales += Number(r.sales) || 0;
        running.units += Number(r.units) || 0;
        running.tickets += Number(r.tickets) || 0;
        running.traffic += Number(r.traffic) || 0;
        running.salesLY += Number(r.salesLY) || 0;
      }

      if (isReplayActive || d === activeEndDay) {
        const valAtD = extractMetricFromTotals(running, hasSensor);
        if (isReplayActive) {
          allSampledValues.push(valAtD);
        }
        if (d === activeEndDay) {
          activeVal = valAtD;
        }
      }
    }

    if (!isReplayActive) {
      allSampledValues.push(activeVal);
    }

    rows.push({
      id: st.id,
      name: isMobile ? stName : `[${stCanal}] ${stName}`,
      valor: activeVal,
    });
  });

  rows.sort((a, b) => b.valor - a.valor);

  let domain;
  if (isSignedMetric) {
    domain = computeSignedDomainLocal(allSampledValues, 10);
  } else if (isReplayActive) {
    const maxV = Math.max(0, ...allSampledValues);
    domain =
      maxV > 0
        ? [0, maxV < 10 ? Number((maxV * 1.15).toFixed(1)) : Math.ceil(maxV * 1.12)]
        : [0, 'auto'];
  } else {
    domain = [0, 'auto'];
  }

  return { rows, domain, isSignedMetric };
}
