import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  X,
  Copy,
  Check,
  RotateCcw,
  Bot,
} from 'lucide-react';
import {
  fmtCOP,
  fmtMillions,
  fmtThousandsK,
  fmtPct,
  fmtDec,
  fmtInt,
} from './data';

const QUICK_PROMPTS = [
  { id: 'diagnostico', label: 'Diagnóstico ejecutivo' },
  { id: 'venta_perdida', label: '¿Dónde perdemos más venta?' },
  { id: 'proyeccion', label: 'Proyección y cuota diaria' },
  { id: 'ranking', label: 'Top 3 mejores vs críticas' },
  { id: 'yoy', label: 'Variación vs año anterior' },
  { id: 'activaciones', label: 'Activaciones vs Base' },
  { id: 'dias_semana', label: 'Rendimiento por día' },
  { id: 'plan_accion', label: 'Plan de acción hoy' },
];

function normalizeQuery(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function AiAnalystModal({
  isOpen,
  onClose,
  analytics,
  config,
  dateRangeLabel,
  activeScopeLabel,
  activeMonthName,
  effectiveStartDay,
  effectiveCutoffDay,
  daysCount,
  activationFilterLabel,
}) {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const bottomRef = useRef(null);

  const prevYear = (Number(config.year) || 2026) - 1;

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'ai',
          title: `Analista Comercial · ${config.zoneCode}`,
          lines: [
            `Listo para analizar *${activeScopeLabel}* (${dateRangeLabel} · ${activeMonthName} ${config.year}).`,
            `▪ Elige una pregunta rápida abajo o escribe el nombre/código de cualquier tienda (ej. *"Arauca"*, *"Q155"*, *"proyección"*, *"plan de acción"*).`,
          ],
        },
      ]);
    }
  }, [isOpen, messages.length, config.zoneCode, activeScopeLabel, dateRangeLabel, activeMonthName, config.year]);

  useEffect(() => {
    if (isOpen && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  // ==========================================================================
  // GENERADORES DE RESPUESTAS CON DATOS EN VIVO
  // ==========================================================================

  const buildDiagnostico = () => {
    const hasSales = analytics.cumSalesCutoff > 0;
    const yoyTxt =
      analytics.lySalesCutoff > 0
        ? `• Crecimiento vs ${prevYear}: *${fmtPct(analytics.varSalesYoY, 1, true)}* (${fmtMillions(
            analytics.cumSalesCutoff,
            1
          )} vs ${fmtMillions(analytics.lySalesCutoff, 1)}).`
        : `• Variación vs ${prevYear}: sin base ${prevYear} cargada en este rango.`;

    const statusTxt =
      analytics.cumCompliance >= 100
        ? `✓ La vista *cumple presupuesto* con un colchón de *${fmtMillions(analytics.cumDebt, 2, true)}*.`
        : `▼ La vista presenta una deuda de *${fmtMillions(analytics.cumDebt, 2, true)}* frente al presupuesto del rango.`;

    const leverTxt = analytics.topLosingLever
      ? `• Mayor fuga por indicador: *${analytics.topLosingLever.name}* (*${fmtMillions(
          analytics.topLosingLever.impact,
          2
        )}*).`
      : `• Indicadores comerciales: *todos en meta ✓* (sin pérdida por palancas).`;

    const kpiSummary = analytics.hasTrafficScope
      ? `• KPIs reales: Conv. *${fmtPct(analytics.cumConversion, 1)}* (meta ${fmtPct(
          config.targetConversion,
          1
        )}) | APF *${fmtDec(analytics.cumAPF, 2)}* (meta ${fmtDec(
          config.targetAPF,
          2
        )}) | PPF *${fmtCOP(analytics.cumPPF)}* (meta ${fmtCOP(config.targetPPF)}).`
      : `• KPIs reales (FQ): APF *${fmtDec(analytics.cumAPF, 2)}* (meta ${fmtDec(
          config.targetAPF,
          2
        )}) | PPF *${fmtCOP(analytics.cumPPF)}* (meta ${fmtCOP(
          config.targetPPF
        )}) | PPA *${fmtCOP(analytics.cumPPA)}*.`;

    if (!hasSales) {
      return {
        title: 'Diagnóstico Ejecutivo',
        lines: [
          `Aún no hay ventas registradas para *${activeScopeLabel}* (${dateRangeLabel}).`,
          `• Presupuesto del rango: *${fmtMillions(analytics.cumPptoCutoff, 1)}* (Mes: *${fmtMillions(
            analytics.monthPpto,
            1
          )}*).`,
          `▪ Carga tus ventas desde *Cargue Masivo (Excel)* o *Captura* para activar el diagnóstico completo.`,
        ],
      };
    }

    return {
      title: `Diagnóstico Ejecutivo (${dateRangeLabel})`,
      lines: [
        statusTxt,
        `• Venta: *${fmtMillions(analytics.cumSalesCutoff, 1)}* vs Ppto: *${fmtMillions(
          analytics.cumPptoCutoff,
          1
        )}* (*${fmtPct(analytics.cumCompliance, 1)}* de cumplimiento).`,
        yoyTxt,
        kpiSummary,
        `• Venta Perdida Real Neta: *${fmtMillions(analytics.impactAllThree, 2, true)}*.`,
        leverTxt,
      ],
    };
  };

  const buildVentaPerdida = () => {
    const convLine = analytics.hasTrafficScope
      ? `• Conversión (Q): *${fmtPct(analytics.cumConversion, 1)}* vs meta ${fmtPct(
          config.targetConversion,
          1
        )} -> *${fmtMillions(analytics.impactConv, 2, true)}*`
      : `• Conversión: *N/A* (vista FQ sin sensor de tráfico)`;

    const topLossStores = [...analytics.storesList]
      .filter((st) => st.impactNet < -1)
      .sort((a, b) => a.impactNet - b.impactNet)
      .slice(0, 3);

    const storeLines =
      topLossStores.length > 0
        ? topLossStores.map(
            (st) =>
              `▼ *${st.name}*: Neto *${fmtMillions(st.impactNet, 2, true)}*${
                st.topLosingLever
                  ? ` · Foco: *${st.topLosingLever.name}* (${fmtMillions(
                      st.topLosingLever.impact,
                      2
                    )})`
                  : ''
              }`
          )
        : [`✓ Ninguna tienda registra pérdida neta en el rango.`];

    return {
      title: `Análisis de Venta Perdida (${dateRangeLabel})`,
      lines: [
        `• Impacto neto palancas: *${fmtMillions(analytics.impactAllThree, 2, true)}*.`,
        convLine,
        `• APF: *${fmtDec(analytics.cumAPF, 2)}* vs meta ${fmtDec(
          config.targetAPF,
          2
        )} -> *${fmtMillions(analytics.impactAPF, 2, true)}*`,
        `• PPF: *${fmtCOP(analytics.cumPPF)}* vs meta ${fmtCOP(
          config.targetPPF
        )} -> *${fmtMillions(analytics.impactPPF, 2, true)}*`,
        `• Efecto PPA (Precio/Art.): *${fmtCOP(analytics.cumPPA)}* vs ${fmtCOP(
          analytics.ppaTarget
        )} -> *${fmtMillions(analytics.impactPPA, 2, true)}*`,
        analytics.topLosingLever
          ? `▪ Si llevamos *${analytics.topLosingLever.name}* a la meta, la venta subiría a *${fmtMillions(
              analytics.topLosingLever.simulatedSales,
              1
            )}* (+${fmtMillions(Math.abs(analytics.topLosingLever.impact), 2)}).`
          : `✓ Todas las palancas están en meta o por encima.`,
        ``,
        `*Top 3 tiendas con mayor pérdida neta:*`,
        ...storeLines,
      ],
    };
  };

  const buildProyeccion = () => {
    const daysWithSales = analytics.daily.filter((d) => d.sales > 0).length;
    const elapsedDays = Math.max(1, effectiveCutoffDay - effectiveStartDay + 1);
    const divisor = daysWithSales > 0 ? daysWithSales : elapsedDays;
    const avgDailySales = analytics.cumSalesCutoff / divisor;

    const remainingDays = Math.max(0, daysCount - effectiveCutoffDay);
    const remainingPpto = Math.max(0, analytics.monthPpto - analytics.cumSalesCutoff);
    const projectedTotal = analytics.cumSalesCutoff + avgDailySales * remainingDays;
    const projectedComp =
      analytics.monthPpto > 0 ? (projectedTotal / analytics.monthPpto) * 100 : 0;
    const requiredDaily = remainingDays > 0 ? remainingPpto / remainingDays : remainingPpto;
    const effortPct =
      avgDailySales > 0 && remainingDays > 0
        ? ((requiredDaily - avgDailySales) / avgDailySales) * 100
        : 0;

    return {
      title: `Proyección de Cierre · ${activeMonthName} ${config.year}`,
      lines: [
        `• Presupuesto total del mes: *${fmtMillions(analytics.monthPpto, 1)}* | Venta cargada: *${fmtMillions(
          analytics.cumSalesCutoff,
          1
        )}* (${fmtPct(
          analytics.monthPpto > 0 ? (analytics.cumSalesCutoff / analytics.monthPpto) * 100 : 0,
          1
        )} del mes).`,
        `• Ritmo promedio diario actual (${divisor} día(s) base): *${fmtMillions(
          avgDailySales,
          2
        )} / día*.`,
        remainingDays > 0
          ? `• Días restantes después del corte: *${remainingDays} días* | Saldo por vender: *${fmtMillions(
              remainingPpto,
              1
            )}*.`
          : `• El corte está en el último día del mes (${daysCount}).`,
        remainingDays > 0
          ? `• Cuota diaria requerida para cerrar al 100%: *${fmtMillions(
              requiredDaily,
              2
            )} / día* (${
              avgDailySales > 0
                ? `${effortPct > 0 ? '+' : ''}${fmtDec(effortPct, 1)}% vs ritmo actual`
                : 'sin ritmo base'
            }).`
          : `• Cierre definitivo frente a presupuesto mes: *${fmtPct(projectedComp, 1)}*.`,
        `▪ A ritmo actual, la proyección de cierre es *${fmtMillions(
          projectedTotal,
          1
        )}* (*${fmtPct(projectedComp, 1)}* del presupuesto mensual).`,
      ],
    };
  };

  const buildRanking = () => {
    const withPpto = analytics.storesList.filter((st) => st.ppto > 0);
    const best3 = [...withPpto].sort((a, b) => b.compliance - a.compliance).slice(0, 3);
    const bestIds = new Set(best3.map((s) => s.id));
    const worstPool =
      withPpto.length > 3 ? withPpto.filter((s) => !bestIds.has(s.id)) : withPpto;
    const worst3 = [...worstPool].sort((a, b) => a.compliance - b.compliance).slice(0, 3);

    return {
      title: `Ranking de Tiendas (${dateRangeLabel})`,
      lines: [
        `*Top 3 Mejor Cumplimiento:*`,
        ...(best3.length > 0
          ? best3.map(
              (st) =>
                `▲ *${st.name}*: *${fmtPct(st.compliance, 1)}* · Venta ${fmtMillions(
                  st.sales,
                  1
                )} (${fmtMillions(st.debt, 1, true)})`
            )
          : ['• Sin datos de presupuesto en el rango.']),
        ``,
        `*Top 3 Menor Cumplimiento (Prioridad):*`,
        ...(worst3.length > 0
          ? worst3.map(
              (st) =>
                `▼ *${st.name}*: *${fmtPct(st.compliance, 1)}* · Brecha *${fmtMillions(
                  st.debt,
                  1,
                  true
                )}*${
                  st.topLosingLever ? ` · Foco: *${st.topLosingLever.name}*` : ''
                }`
            )
          : ['• Sin tiendas rezagadas.']),
      ],
    };
  };

  const buildYoY = () => {
    if (analytics.lySalesCutoff <= 0) {
      return {
        title: `Variación vs ${prevYear}`,
        lines: [
          `No hay ventas de *${prevYear}* cargadas para *${activeScopeLabel}* en el rango ${dateRangeLabel}.`,
          `▪ Puedes cargar la base ${prevYear} en un paso desde *Cargue Masivo (Excel)* (marcando la casilla de Año Anterior).`,
        ],
      };
    }

    const withLY = analytics.storesList.filter((st) => st.salesLY > 0);
    const topGrow = [...withLY]
      .filter((st) => st.varSalesYoY >= 0)
      .sort((a, b) => b.varSalesYoY - a.varSalesYoY)
      .slice(0, 3);
    const topDrop = [...withLY]
      .filter((st) => st.varSalesYoY < 0)
      .sort((a, b) => a.varSalesYoY - b.varSalesYoY)
      .slice(0, 3);

    let driverMsg = 'comportamiento balanceado entre facturas y ticket promedio.';
    if (analytics.varSalesYoY < 0) {
      if (analytics.varTicketsYoY < analytics.varPPFYoY) {
        driverMsg = `caída principalmente en *volumen de facturas* (${fmtPct(
          analytics.varTicketsYoY,
          1,
          true
        )}).`;
      } else {
        driverMsg = `caída principalmente en *ticket promedio PPF* (${fmtPct(
          analytics.varPPFYoY,
          1,
          true
        )}).`;
      }
    } else if (analytics.varTicketsYoY > analytics.varPPFYoY) {
      driverMsg = `crecimiento impulsado por *mayor volumen de facturas* (${fmtPct(
        analytics.varTicketsYoY,
        1,
        true
      )}).`;
    } else {
      driverMsg = `crecimiento impulsado por *mejor ticket promedio PPF* (${fmtPct(
        analytics.varPPFYoY,
        1,
        true
      )}).`;
    }

    return {
      title: `Comparativo vs ${prevYear} (${dateRangeLabel})`,
      lines: [
        `• Venta: *${fmtPct(analytics.varSalesYoY, 1, true)}* (${fmtMillions(
          analytics.cumSalesCutoff,
          1
        )} vs ${fmtMillions(analytics.lySalesCutoff, 1)} en ${prevYear}).`,
        `• Facturas: *${fmtPct(analytics.varTicketsYoY, 1, true)}* | Unidades: *${fmtPct(
          analytics.varUnitsYoY,
          1,
          true
        )}* | APF: *${fmtPct(analytics.varAPFYoY, 1, true)}* | PPF: *${fmtPct(
          analytics.varPPFYoY,
          1,
          true
        )}*.`,
        `▪ Lectura clave: ${driverMsg}`,
        ``,
        `*Top 3 que más crecen vs ${prevYear}:*`,
        ...(topGrow.length > 0
          ? topGrow.map(
              (st) =>
                `▲ *${st.name}*: *${fmtPct(st.varSalesYoY, 1, true)}* (${fmtMillions(
                  st.sales,
                  1
                )} vs ${fmtMillions(st.salesLY, 1)})`
            )
          : [`• Ninguna tienda crece vs ${prevYear} en este rango.`]),
        ``,
        `*Top 3 que más decrecen vs ${prevYear}:*`,
        ...(topDrop.length > 0
          ? topDrop.map(
              (st) =>
                `▼ *${st.name}*: *${fmtPct(st.varSalesYoY, 1, true)}* (${fmtMillions(
                  st.sales,
                  1
                )} vs ${fmtMillions(st.salesLY, 1)})`
            )
          : [`✓ Ninguna tienda decrece vs ${prevYear}.`]),
      ],
    };
  };

  const buildActivaciones = () => {
    const { con, sin, deltas } = analytics.activationComparison;
    const actsOnly = analytics.eventSummary
      .filter((e) => e.isActivation && e.sales > 0)
      .sort((a, b) => b.compliance - a.compliance);

    return {
      title: `Activaciones vs Días Base (${dateRangeLabel})`,
      lines: [
        `• Con Activación (${con.dias} días): *${fmtMillions(
          con.ventaDiaria,
          2
        )}/día* · Cumpl. *${fmtPct(con.compliance, 1)}* | APF *${fmtDec(
          con.apf,
          2
        )}* | PPF *${fmtThousandsK(con.ppf)}*.`,
        `• Sin Activación (${sin.dias} días): *${fmtMillions(
          sin.ventaDiaria,
          2
        )}/día* · Cumpl. *${fmtPct(sin.compliance, 1)}* | APF *${fmtDec(
          sin.apf,
          2
        )}* | PPF *${fmtThousandsK(sin.ppf)}*.`,
        deltas.ventaDiariaPct !== null
          ? `▪ Impacto de activar: *${fmtPct(
              deltas.ventaDiariaPct,
              1,
              true
            )}* en venta diaria promedio y *${
              deltas.compliancePts !== null
                ? `${deltas.compliancePts > 0 ? '+' : ''}${fmtDec(deltas.compliancePts, 1)} pp`
                : 'N/A'
            }* en cumplimiento.`
          : `▪ Necesitas días con y sin activación dentro del rango para medir el diferencial.`,
        ...(actsOnly.length > 0
          ? [
              `• Mejor activación del rango: *${actsOnly[0].event}* (*${fmtPct(
                actsOnly[0].compliance,
                1
              )}* de cumplimiento · Venta ${fmtMillions(actsOnly[0].sales, 1)}).`,
            ]
          : []),
      ],
    };
  };

  const buildDiasSemana = () => {
    const valid = analytics.dayTypeSummary.filter((d) => d.ppto > 0);
    if (valid.length === 0) {
      return {
        title: `Rendimiento por Día de la Semana`,
        lines: [`No hay días con presupuesto en el rango ${dateRangeLabel}.`],
      };
    }

    const byCompDesc = [...valid].sort((a, b) => b.compliance - a.compliance);
    const best = byCompDesc[0];
    const worst = byCompDesc[byCompDesc.length - 1];

    return {
      title: `Comportamiento por Día de la Semana (${dateRangeLabel})`,
      lines: [
        `▲ Día más fuerte: *${best.dayType}* (${best.count} día(s)) -> *${fmtPct(
          best.compliance,
          1
        )}* · Venta *${fmtMillions(best.sales, 1)}* vs Ppto ${fmtMillions(best.ppto, 1)}.`,
        `▼ Día con mayor brecha: *${worst.dayType}* (${worst.count} día(s)) -> *${fmtPct(
          worst.compliance,
          1
        )}* · Brecha *${fmtMillions(worst.debt, 2, true)}*.`,
        ``,
        `*Detalle completo al corte:*`,
        ...valid.map(
          (d) =>
            `• *${d.dayType}* (${d.count}): *${fmtPct(d.compliance, 1)}* | Venta ${fmtMillions(
              d.sales,
              1
            )} (${fmtMillions(d.debt, 1, true)})`
        ),
      ],
    };
  };

  const buildPlanAccion = () => {
    const actions = [];
    const lever = analytics.topLosingLever;

    if (lever) {
      if (lever.key === 'apf') {
        actions.push(
          `1. *Subir APF de ${fmtDec(analytics.cumAPF, 2)} a ${fmtDec(
            config.targetAPF,
            2
          )}:* activar venta sugerida obligatoria en caja y probadores (medias, camisetas básicas o accesorios como segunda prenda). Recuperación potencial: *${fmtMillions(
            Math.abs(lever.impact),
            2
          )}*.`
        );
      } else if (lever.key === 'ppf') {
        actions.push(
          `1. *Subir PPF de ${fmtCOP(analytics.cumPPF)} a ${fmtCOP(
            config.targetPPF
          )}:* priorizar exhibición y ofrecimiento de categorías de mayor ticket (jeans, chaquetas, outfits completos) y combos en piso de venta. Recuperación potencial: *${fmtMillions(
            Math.abs(lever.impact),
            2
          )}*.`
        );
      } else if (lever.key === 'conv') {
        actions.push(
          `1. *Subir Conversión (tiendas Q) de ${fmtPct(
            analytics.cumConversion,
            1
          )} a ${fmtPct(
            config.targetConversion,
            1
          )}:* reforzar saludo en primeros 15 segundos, acompañamiento en probador y cobertura en horas pico. Recuperación potencial: *${fmtMillions(
            Math.abs(lever.impact),
            2
          )}*.`
        );
      }
    } else {
      actions.push(
        `1. *Mantener disciplina de indicadores:* las palancas activas están en meta; proteger el ticket promedio (*${fmtCOP(
          analytics.cumPPF
        )}*) y sostener la ejecución comercial.`
      );
    }

    const priorityStores = [...analytics.storesList]
      .filter((st) => st.debt < 0)
      .sort((a, b) => a.debt - b.debt)
      .slice(0, 3);

    if (priorityStores.length > 0) {
      actions.push(
        `2. *Intervenir hoy estas 3 tiendas críticas (mayor deuda en pesos):* ${priorityStores
          .map(
            (s) =>
              `*${s.name}* (${fmtMillions(s.debt, 1, true)}${
                s.topLosingLever ? `, foco ${s.topLosingLever.name}` : ''
              })`
          )
          .join(' | ')}.`
      );
    }

    const remainingDays = Math.max(0, daysCount - effectiveCutoffDay);
    if (remainingDays > 0 && analytics.monthPpto > analytics.cumSalesCutoff) {
      const cuota = (analytics.monthPpto - analytics.cumSalesCutoff) / remainingDays;
      actions.push(
        `3. *Seguimiento de cuota diaria:* bajar meta de *${fmtMillions(
          cuota,
          2
        )}/día* en los ${remainingDays} días restantes y hacer corte parcial a mitad de jornada.`
      );
    }

    if (analytics.lySalesCutoff > 0 && analytics.varSalesYoY < 0) {
      actions.push(
        `4. *Frenar decrecimiento vs ${prevYear} (${fmtPct(
          analytics.varSalesYoY,
          1,
          true
        )}):* replicar las dinámicas comerciales de las tiendas con mayor crecimiento y activar base de clientes frecuentes.`
      );
    }

    return {
      title: `Plan de Acción Recomendado (${activeScopeLabel})`,
      lines: actions,
    };
  };

  const buildStoreAnalysis = (st) => {
    const yoyTxt =
      st.salesLY > 0
        ? `• Variación vs ${prevYear}: *${fmtPct(st.varSalesYoY, 1, true)}* (${fmtMillions(
            st.sales,
            1
          )} vs ${fmtMillions(st.salesLY, 1)}).`
        : `• Variación vs ${prevYear}: sin base ${prevYear} cargada.`;

    const convTxt = st.hasSensor
      ? `Conv. *${st.conversion !== null ? fmtPct(st.conversion, 1) : '0.0%'}* (meta ${fmtPct(
          config.targetConversion,
          1
        )}) | `
      : '';

    const focoTxt = st.topLosingLever
      ? `▼ Foco prioritario: trabajar *${st.topLosingLever.name}* para recuperar *${fmtMillions(
          Math.abs(st.topLosingLever.impact),
          2
        )}*.`
      : `✓ Todos los KPIs de esta tienda están en meta.`;

    return {
      title: `Radiografía Tienda: [${st.canal}] ${st.name}`,
      lines: [
        `• Venta rango (${dateRangeLabel}): *${fmtMillions(st.sales, 1)}* vs Ppto *${fmtMillions(
          st.ppto,
          1
        )}* (*${fmtPct(st.compliance, 1)}* | ${st.debt < 0 ? 'Deuda' : 'Colchón'} *${fmtMillions(
          st.debt,
          2,
          true
        )}*).`,
        `• Participación en la vista: *${fmtPct(st.share, 1)}* | Día de corte: *${fmtCOP(
          st.cutoffSales
        )}* vs Ppto ${fmtCOP(st.cutoffPpto)}.`,
        yoyTxt,
        `• KPIs: ${convTxt}APF *${fmtDec(st.apf, 2)}* | PPF *${fmtCOP(st.ppf)}* | PPA *${fmtCOP(
          st.ppa
        )}*.`,
        `• Venta Perdida Real Neta: *${fmtMillions(st.impactNet, 2, true)}* (APF ${fmtMillions(
          st.impactAPF,
          2,
          true
        )} · PPF ${fmtMillions(st.impactPPF, 2, true)}).`,
        focoTxt,
      ],
    };
  };

  const resolveAnswer = (queryText, presetId = null) => {
    if (presetId === 'diagnostico') return buildDiagnostico();
    if (presetId === 'venta_perdida') return buildVentaPerdida();
    if (presetId === 'proyeccion') return buildProyeccion();
    if (presetId === 'ranking') return buildRanking();
    if (presetId === 'yoy') return buildYoY();
    if (presetId === 'activaciones') return buildActivaciones();
    if (presetId === 'dias_semana') return buildDiasSemana();
    if (presetId === 'plan_accion') return buildPlanAccion();

    const q = normalizeQuery(queryText);

    // 1. Verificar si pregunta por alguna tienda específica (código o nombre)
    const matchedStore = analytics.allStoresMetrics.find((st) => {
      const idNorm = normalizeQuery(st.id);
      const nameNorm = normalizeQuery(st.name);
      const tokens = nameNorm
        .split(/[\s-]+/)
        .filter((t) => t.length >= 4 && !['bogota', 'plaza', 'outlet', 'centro'].includes(t));
      return (
        (idNorm.length >= 3 && q.includes(idNorm)) ||
        (nameNorm.length >= 4 && q.includes(nameNorm)) ||
        tokens.some((tok) => q.includes(tok))
      );
    });
    if (matchedStore) {
      return buildStoreAnalysis(matchedStore);
    }

    // 2. Detección por intención / palabras clave
    if (/(proyec|cierre|cuota|falta|cuanto falta|ritmo)/.test(q)) {
      return buildProyeccion();
    }
    if (/(plan|accion|estrateg|recuperar|que hago|recomiend|sugier)/.test(q)) {
      return buildPlanAccion();
    }
    if (/(perdid|palanca|apf|ppf|ppa|conver|ticket|indicador)/.test(q)) {
      return buildVentaPerdida();
    }
    if (/(2025|ano pasado|anterior|yoy|crec|decrec|variacion)/.test(q)) {
      return buildYoY();
    }
    if (/(activac|promo|evento|campana|base)/.test(q)) {
      return buildActivaciones();
    }
    if (/(dia|semana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|festivo)/.test(q)) {
      return buildDiasSemana();
    }
    if (/(top|mejor|peor|critic|rank|tienda|cual va)/.test(q)) {
      return buildRanking();
    }
    if (/(resumen|diagnost|como vamos|general|ppto|presupuesto|venta|cumpl|deuda|colchon)/.test(q)) {
      return buildDiagnostico();
    }

    return {
      title: '¿Qué te gustaría consultar?',
      lines: [
        `Puedo responder con tus datos en vivo de *${activeScopeLabel}* (${dateRangeLabel}) sobre:`,
        `• *Diagnóstico general*, *Venta Perdida y palancas*, *Proyección de cierre*, *Top 3 tiendas*, *Variación vs ${prevYear}*, *Activaciones*, *Días de la semana* o *Plan de acción*.`,
        `▪ También puedes escribir el nombre o código de una tienda (por ejemplo: *${
          analytics.storesList[0]?.name || 'FQ043'
        }*).`,
      ],
    };
  };

  const handleAsk = (text, presetId = null) => {
    const clean = String(text || '').trim();
    if (!clean) return;

    const answer = resolveAnswer(clean, presetId);
    const ts = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `u_${ts}`, role: 'user', text: clean },
      { id: `a_${ts + 1}`, role: 'ai', title: answer.title, lines: answer.lines },
    ]);
    setInputText('');
  };

  const handleCopyMessage = async (msg) => {
    const fullText = `*${msg.title}*\n${msg.lines.join('\n')}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (e) {}
  };

  const renderFormattedLine = (line) => {
    const parts = String(line).split(/(\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <strong key={idx} className="font-extrabold text-slate-950">
            {part.slice(1, -1)}
          </strong>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2.5 sm:p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* ENCABEZADO */}
        <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-300 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide truncate">
                Pregúntale a la IA · Analista Comercial
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                {activeScopeLabel} · {dateRangeLabel} · {activationFilterLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMessages([])}
              title="Reiniciar conversación"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* BOTONES DE PREGUNTAS PREDETERMINADAS */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
            Consultas rápidas con tus datos actuales:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleAsk(item.label, item.id)}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-teal-50 text-slate-900 hover:text-teal-900 border border-slate-300 hover:border-teal-400 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* ÁREA DE CONVERSACIÓN */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] px-3.5 py-2 rounded-2xl rounded-br-sm bg-[#0D9488] text-white text-xs sm:text-sm font-bold shadow-xs">
                  {msg.text}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-teal-50 border border-teal-200 text-[#0D9488] shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl rounded-tl-sm p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                    <span className="text-xs font-extrabold uppercase text-[#0F172A]">
                      {msg.title}
                    </span>
                    {msg.id !== 'welcome' && (
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(msg)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-teal-50 border border-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer"
                        title="Copiar listo para WhatsApp"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-[#059669]" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="space-y-1 text-xs sm:text-[13px] text-slate-800 leading-relaxed">
                    {msg.lines.map((ln, idx) =>
                      ln === '' ? (
                        <div key={idx} className="h-1" />
                      ) : (
                        <div key={idx}>{renderFormattedLine(ln)}</div>
                      )
                    )}
                  </div>
                </div>
              </div>
            )
          )}
          <div ref={bottomRef} />
        </div>

        {/* BARRA PARA ESCRIBIR PREGUNTA O TIENDA */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(inputText);
          }}
          className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Pregunta algo o escribe una tienda (ej. Arauca, Q155, proyección)..."
            className="flex-1 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Preguntar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
