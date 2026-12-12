import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  X,
  Copy,
  Check,
  RotateCcw,
  Bot,
  Store,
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
  { id: 'plan_accion', label: 'Plan de acción (Cómo hacerlo)' },
  { id: 'service_guiones', label: 'Guiones modelo SERVICE' },
  { id: 'diagnostico', label: 'Diagnóstico ejecutivo' },
  { id: 'venta_perdida', label: '¿Dónde perdemos más venta?' },
  { id: 'proyeccion', label: 'Proyección y cuota diaria' },
  { id: 'ranking', label: 'Top 3 mejores vs críticas' },
  { id: 'yoy', label: 'Variación vs año anterior' },
  { id: 'activaciones', label: 'Activaciones vs Base' },
  { id: 'dias_semana', label: 'Rendimiento por día' },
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
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const bottomRef = useRef(null);

  const prevYear = (Number(config.year) || 2026) - 1;

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'ai',
          title: `Coach Comercial QUEST / QST · ${config.zoneCode}`,
          lines: [
            `Hola, estoy listo para armar planes de acción conversados con el *Protocolo SERVICE* y tus datos reales de *${activeScopeLabel}* (${dateRangeLabel}).`,
            `▪ *Para una tienda puntual:* elige la tienda arriba en el selector y pulsa *"Plan de tienda"* (o escribe *"plan Arauca"*, *"cómo mejorar Leticia"*, *"Q155"*).`,
            `▪ *Para toda la vista:* usa los botones rápidos de abajo y copia el resultado directo a WhatsApp.`,
          ],
        },
      ]);
    }
  }, [
    isOpen,
    messages.length,
    config.zoneCode,
    activeScopeLabel,
    dateRangeLabel,
  ]);

  useEffect(() => {
    if (isOpen && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  // ==========================================================================
  // BLOQUES DE EJECUCIÓN CONVERSADA (PROTOCOLO SERVICE + ADN QUEST / QST)
  // ==========================================================================

  const buildLeverPlaybookLines = (leverKey, currentVal, targetVal, impactVal, isStoreTone = false) => {
    const sujeto = isStoreTone ? 'en el equipo' : 'en los equipos de tienda';

    if (leverKey === 'ppf') {
      return [
        `*Foco #1 — Subir Ticket Promedio (PPF de ${fmtCOP(currentVal)} a ${fmtCOP(
          targetVal
        )} · oportunidad ${fmtMillions(Math.abs(impactVal), 2)}):*`,
        `El cliente ya está comprando, pero se está llevando prendas sueltas de ticket bajo en vez de looks armados o prendas de mayor valor. Así lo movemos hoy ${sujeto}:`,
        `• *[E] Escuchar ocasión de uso:* No preguntes "¿en qué te ayudo?". Pregunta: *"¿Lo buscas para oficina, un plan de noche o es para regalo?"*. Esa respuesta te abre la puerta a armar el outfit completo.`,
        `• *[V] Valor y Total Look Quest:* Lleva al cliente a prendas de mayor valor de nuestras cápsulas vigentes (*QUEST LAB James Rodríguez*, *Tech Tailoring*, *Británico Casual*, *Chaqueta Nimbus impermeable* o *Jeans Regular/Loose*). Nunca entregues 1 sola prenda al probador: entra siempre 2 o 3 combinadas (ej. *"Este jean Loose con esta camiseta premium y chaqueta te arma el look completo; pruébatelo junto para ver la horma"*).`,
        `• *[R] Quitar el freno de precio con Addi y Sistecrédito:* Cuando veas que el cliente duda por el valor de la chaqueta o del outfit completo, menciona de inmediato: *"Con Addi o Sistecrédito te llevas el look completo hoy a cuotas cómodas, y si te inscribes a Club Quest / QST Insiders accedes a beneficios exclusivos"*.`,
        `• *[C] Cierre en caja con impulso:* Antes de facturar, el cajero debe tener a la mano 2 complementos visibles (gorras, correas, morrales o medias) y preguntar: *"¡Gran elección! ¿Le sumamos esta correa o gorra para completar el look? ¿Lo empacamos para regalo?"*.`,
      ];
    }

    if (leverKey === 'apf') {
      return [
        `*Foco #1 — Subir Unidades por Factura (APF de ${fmtDec(currentVal, 2)} a ${fmtDec(
          targetVal,
          2
        )} · oportunidad ${fmtMillions(Math.abs(impactVal), 2)}):*`,
        `Estamos dejando ir facturas de 1 sola prenda. La meta hoy es que ningún cliente salga sin probarse o ver una segunda prenda complementaria:`,
        `• *[V] Regla del 1+1 en piso y probador:* Por cada prenda que el cliente toque, el asesor muestra automáticamente su pareja natural: si busca *Jean* -> cruza con *Polo o Camiseta Premium*; si busca *Camiseta* -> cruza con *Básicos Smart* o *bermuda/jean*; si busca *regalo* -> arma dúo con nuestra *Guía de Regalos*.`,
        `• *[I] Impulsar desde el counter:* Cuando el cliente elija su prenda principal, recíbela y llévala al counter diciendo: *"Esta prenda está brutal, te la guardo en caja mientras miramos una camiseta básica o un accesorio que combina perfecto"*. Así liberamos sus manos para seguir viendo.`,
        `• *[C] Regla de oro en caja:* 100% de las facturas deben tener ofrecimiento de cierre en caja (medias, gorras, correas o Básicos Smart). Con que 3 de cada 10 clientes digan que sí, el APF se dispara por encima de ${fmtDec(
          targetVal,
          2
        )}.`,
      ];
    }

    if (leverKey === 'conv') {
      return [
        `*Foco #1 — Subir Conversión en tiendas Q (de ${fmtPct(currentVal, 1)} a ${fmtPct(
          targetVal,
          1
        )} · oportunidad ${fmtMillions(Math.abs(impactVal), 2)}):*`,
        `El tráfico está entrando a la tienda, pero muchos clientes se van sin comprar. Hay que convertir las visitas en probadores activos:`,
        `• *[S] Saludo en los primeros 10 segundos:* Nada de mirar el celular ni esperar en caja. Sonrisa genuina y bienvenida a la marca: *"¡Hola! Bienvenido a Quest, mi nombre es [Nombre], mucho gusto. ¿Es primera vez que nos visitas?"*.`,
        `• *[E + R] Romper el hielo con gancho comercial:* Si responde "solo estoy mirando", dale espacio 30 segundos y vuelve con un gancho real: *"Te cuento rápido: nos llegó la nueva cápsula de James Rodríguez / Británico Casual y tenemos beneficios activos con Club Quest. Si ves algo que te guste, me avisas para buscarte tu talla"*.`,
        `• *[V] Llevar al probador es cerrar la venta:* Un cliente que entra al probador tiene el triple de probabilidad de comprar. Resalta atributo + beneficio (*"Esta tela tiene tecnología de confort y horma perfecta, pruébatela sin compromiso para que sientas el fit"*).`,
        `• *[I] Acompañamiento hasta caja:* Cuando el cliente decida, no lo mandes solo a la fila; lleva las prendas y preséntalo por nombre al compañero de caja para evitar abandonos de última hora.`,
      ];
    }

    return [
      `*Foco #1 — Sostener indicadores en meta y acelerar volumen de ventas:*`,
      `Los indicadores clave (APF y PPF) están saludables; ahora la diferencia está en la constancia de ejecución en cada cliente que entra:`,
      `• *[S + E] Capturar cada cliente desde la puerta:* Saludo cálido, preguntas abiertas sobre si compra para sí mismo o para regalo de temporada y presentación rápida de *Guía de Regalos* y cápsulas *QUEST LAB / Tech Tailoring*.`,
      `• *[R + V] Proteger el ticket promedio:* Seguir armando Total Looks en probador y apoyarse en *Club Quest*, *Addi* y *Sistecrédito* para que el cliente no recorte prendas al llegar a caja.`,
      `• *[E] Postventa que genera recompra:* Recordar siempre los 30 días de cambio con cédula/factura e invitar a seguirnos en Instagram y TikTok para que vuelvan por nuevos lanzamientos.`,
    ];
  };

  // ==========================================================================
  // PLAN DE ACCIÓN CONVERSADO PARA UNA TIENDA ESPECÍFICA (LISTO PARA WHATSAPP)
  // ==========================================================================

  const buildStoreActionPlan = (st) => {
    const remainingDays = Math.max(0, daysCount - effectiveCutoffDay);
    const remainingStorePpto = Math.max(0, st.monthPptoStore - st.sales);
    const dailyGoalStore =
      remainingDays > 0 ? remainingStorePpto / remainingDays : remainingStorePpto;

    const primaryLeverKey = st.topLosingLever
      ? st.topLosingLever.name === 'Conversión'
        ? 'conv'
        : st.topLosingLever.name === 'APF'
        ? 'apf'
        : 'ppf'
      : null;

    const currentLeverVal =
      primaryLeverKey === 'conv'
        ? st.conversion || 0
        : primaryLeverKey === 'apf'
        ? st.apf
        : st.ppf;

    const targetLeverVal =
      primaryLeverKey === 'conv'
        ? config.targetConversion
        : primaryLeverKey === 'apf'
        ? config.targetAPF
        : config.targetPPF;

    const impactLeverVal = st.topLosingLever ? st.topLosingLever.impact : 0;

    const openingTone =
      st.compliance >= 100
        ? `Hola equipo *${st.name}*, ¡gran trabajo! Van cumpliendo al *${fmtPct(
            st.compliance,
            1
          )}* (${fmtMillions(st.debt, 1, true)}). Para no bajar la guardia y cerrar el mes todavía más arriba, este es nuestro plan práctico de piso:`
        : `Hola equipo *${st.name}*, hoy estamos al *${fmtPct(
            st.compliance,
            1
          )}* del presupuesto (${fmtMillions(
            st.debt,
            1,
            true
          )}). Más allá del número, lo que marca la diferencia es *CÓMO* atendemos cada cliente que cruza la puerta hoy. Vamos a ejecutar este plan paso a paso:`;

    const yoyHook =
      st.salesLY > 0 && st.varSalesYoY < 0
        ? `• *Recuperación frente a ${prevYear} (${fmtPct(
            st.varSalesYoY,
            1,
            true
          )}):* Contacta hoy por WhatsApp a 10 clientes frecuentes de tu base local / *Club Quest* contándoles las novedades de temporada (*QUEST LAB James Rodríguez*, *Guía de Regalos* y facilidades con *Addi / Sistecrédito*) para generar tráfico propio hacia la tienda.`
        : `• *Generación de tráfico y recompra:* Inscribe a cada comprador nuevo en *Club Quest / QST Insiders* y recuérdale al cierre de caja seguirnos en redes sociales + garantía de cambio de 30 días.`;

    const playbookLines = buildLeverPlaybookLines(
      primaryLeverKey,
      currentLeverVal,
      targetLeverVal,
      impactLeverVal,
      true
    );

    const quotaLine =
      remainingDays > 0
        ? `• *Meta diaria del equipo:* Necesitamos facturar *${fmtCOP(
            dailyGoalStore
          )} / día* en los ${remainingDays} días que quedan (saldo del mes: ${fmtMillions(
            remainingStorePpto,
            1
          )}).`
        : `• *Cierre de mes:* Foco total en rematar cada cliente que entre hasta el último minuto del turno.`;

    return {
      title: `Plan de Acción Conversado · ${st.name}`,
      lines: [
        openingTone,
        ``,
        ...playbookLines,
        ``,
        `*Foco #2 — Rutina del turno (para asegurar ejecución hoy):*`,
        `• *Minuto 0 (Briefing de 5 minutos al abrir):* Reunir al equipo antes de abrir reja, elegir 2 outfits ganadores en maniquí/mesa frontal (ej. *Jean + Camiseta Premium + Chaqueta* y un combo de *Guía de Regalos*) y repasar en voz alta el saludo *[S]* y el cierre en caja *[C]*.`,
        quotaLine,
        `• *Cortes de control:* Dividir la meta del día por asesor y hacer un corte rápido a las 2:00 p.m. y otro a las 6:00 p.m.: revisar cuántas facturas llevan de 1 sola prenda y corregir ahí mismo antes de que acabe el turno.`,
        yoyHook,
        ``,
        `*Foco #3 — Cierre impecable (Letras I-C-E del Modelo SERVICE):*`,
        `• *[I]* Acompañar al cliente a caja recordándole tu nombre y presentándolo al cajero.`,
        `• *[C]* Felicitar su compra, ofrecer accesorio en caja, actualizar sus datos y ofrecer empaque de regalo.`,
        `• *[E]* Explicar la política de cambios (30 días con factura o cédula, prenda sin uso y con etiquetas), agradecer e invitar a seguir a *Quest / QST* en Instagram y TikTok.`,
        ``,
        `¡Vamos con toda, equipo *${st.name}*! Cuéntenme al corte de mitad de turno cómo nos fue con los primeros Total Looks.`,
      ],
    };
  };

  // ==========================================================================
  // PLAN DE ACCIÓN CONVERSADO PARA LA ZONA / VISTA ACTIVA
  // ==========================================================================

  const buildPlanAccion = () => {
    // Si el usuario tiene filtrada una sola tienda en el dashboard, genera directamente su plan conversado
    if (analytics.storesList.length === 1) {
      return buildStoreActionPlan(analytics.storesList[0]);
    }

    const lever = analytics.topLosingLever;
    const leverKey = lever ? lever.key : null;
    const currentVal =
      leverKey === 'conv'
        ? analytics.cumConversion
        : leverKey === 'apf'
        ? analytics.cumAPF
        : analytics.cumPPF;
    const targetVal =
      leverKey === 'conv'
        ? config.targetConversion
        : leverKey === 'apf'
        ? config.targetAPF
        : config.targetPPF;

    const playbookLines = buildLeverPlaybookLines(
      leverKey,
      currentVal,
      targetVal,
      lever ? lever.impact : 0,
      false
    );

    const priorityStores = [...analytics.storesList]
      .filter((st) => st.debt < 0)
      .sort((a, b) => a.debt - b.debt)
      .slice(0, 3);

    const storeInterventionLines =
      priorityStores.length > 0
        ? priorityStores.map((s) => {
            const foco = s.topLosingLever ? s.topLosingLever.name : 'volumen';
            const receta =
              foco === 'PPF'
                ? 'armar Total Looks en probador + impulsar Addi/Sistecrédito y prendas de mayor valor (jeans, chaquetas, cápsula James Rodríguez)'
                : foco === 'APF'
                ? 'aplicar regla 1+1 en probador y ofrecimiento obligatorio de medias/gorras/correas en el 100% de las cajas'
                : foco === 'Conversión'
                ? 'corregir saludo [S] en primeros 10 seg, llevar más clientes a probador [V] y evitar clientes solos en piso'
                : 'activar base de clientes locales por WhatsApp y reforzar exhibición de Guía de Regalos';
            return `• *${s.name}* (${fmtMillions(s.debt, 1, true)}): Trabajar *${foco}* -> ${receta}.`;
          })
        : [
            `✓ Todas las tiendas visibles están cumpliendo presupuesto; enfocar seguimiento en mantener el estándar *SERVICE* y maximizar ticket con *Total Looks*.`,
          ];

    const remainingDays = Math.max(0, daysCount - effectiveCutoffDay);
    const remainingPpto = Math.max(0, analytics.monthPpto - analytics.cumSalesCutoff);
    const cuotaZona = remainingDays > 0 ? remainingPpto / remainingDays : remainingPpto;

    return {
      title: `Plan de Acción Operativo · Modelo SERVICE (${activeScopeLabel})`,
      lines: [
        `El indicador ya lo conocen las tiendas; aquí está el *CÓMO* ejecutarlo hoy en piso de venta con el *Protocolo SERVICE de NCS / Quest*:`,
        ``,
        ...playbookLines,
        ``,
        `*Foco #2 — Intervención dirigida en las 3 tiendas prioritarias hoy:*`,
        ...storeInterventionLines,
        `▪ *Tip:* Selecciona cualquiera de estas tiendas en el menú superior *"Plan por tienda"* para generarle su mensaje personalizado y enviárselo por WhatsApp.`,
        ``,
        `*Foco #3 — Disciplina comercial y control de turno:*`,
        remainingDays > 0
          ? `• *Cuota diaria de zona:* *${fmtMillions(cuotaZona, 2)} / día* en los ${remainingDays} días restantes. Bajar la meta diaria en pesos a cada tienda desde la apertura y pedir corte a las 2:00 p.m. con foco en cuántas facturas van con más de 1 prenda.`
          : `• *Remate de cierre:* Acompañar hora a hora las tiendas con mayor participación para asegurar cada factura del último día.`,
        `• *Ritual de 5 minutos en apertura:* Cada administrador valida que el equipo domine los 3 argumentos de hoy: (1) cápsulas vigentes (*QUEST LAB James Rodríguez / Británico Casual / Básicos Smart*), (2) medios de pago (*Addi / Sistecrédito / Club Quest*) y (3) cierre en caja *[C]* con accesorios y empaque de regalo.`,
      ],
    };
  };

  // ==========================================================================
  // GUIONES PRÁCTICOS DEL MODELO SERVICE (LISTOS PARA BRIEFING DE APERTURA)
  // ==========================================================================

  const buildServiceGuiones = () => ({
    title: 'Protocolo SERVICE · NCS SAS / QUEST - QST (Guía de Piso)',
    lines: [
      `Guía rápida para entrenar a los equipos en el briefing de apertura (5 minutos):`,
      ``,
      `• *S — Saludo y primer contacto:* Sonrisa genuina, actitud dinámica y bienvenida a la marca en los primeros 10 segundos.`,
      `  Guion: *"¡Hola! Te damos la bienvenida a Quest/QST, mi nombre es [Nombre], mucho gusto. ¿Es primera vez que nos visitas?"*`,
      `• *E — Escuchar e identificar necesidades:* Preguntas abiertas para detectar ocasión de uso (oficina, noche, fin de semana o regalo).`,
      `  Guion: *"¿Buscas algo en especial o deseas explorar la tienda? ¿Es para ti o para un regalo? ¿Qué tipo de prendas estás buscando?"*`,
      `• *R — Resaltar activaciones comerciales:* Conectar con beneficios reales desde el inicio para dar confianza de compra.`,
      `  Guion: *"¿Ya haces parte de nuestro Club Quest / QST Insiders? Tenemos beneficios activos y facilidades de pago con Addi y Sistecrédito."*`,
      `• *V — Valor y atributos del producto:* Hablar de tela/tecnología + beneficio, invitar a probarse y armar siempre un *Total Look* (ej. Jean Regular/Loose + Camiseta Premium o Polo + Chaqueta Nimbus / cápsula James Rodríguez).`,
      `  Guion: *"Esta prenda tiene [característica] que te da [beneficio]. Además, combina increíble con esta otra para armar el look completo, ¿te la paso al probador?"*`,
      `• *I — Impulsa el cierre de la venta:* Reafirmar su elección, recibir la prenda y llevarla al counter para liberar sus manos; al terminar, acompañar a caja y presentar al cajero.`,
      `  Guion: *"Ese look te queda genial, muy buena elección. ¿Deseas ver algo más? Te acompaño a caja, recuerda mi nombre es [Nombre] y te dejo con [Cajero] para la facturación."*`,
      `• *C — Cierre efectivo en caja:* Agilizar el pago, felicitar la elección, ofrecer accesorio en caja (*gorras, correas, medias, morrales*), actualizar datos y preguntar por empaque de regalo.`,
      `  Guion: *"¡Gran elección! ¿Te gustaría agregar este [accesorio] para combinar con tu look? ¿Quieres que lo empaquemos como regalo?"*`,
      `• *E — Experiencia postventa y fidelización:* Explicar garantías y cambios (30 días calendario con factura o cédula, prenda sin uso y con etiquetas; política completa en hablador/web), agradecer e invitar a seguirnos en redes sociales.`,
      `  Guion: *"Aquí está tu factura; recuerda que tienes 30 días para cambios con tu cédula o factura. ¡Gracias por tu compra! Síguenos en redes para ver las nuevas colecciones."*`,
    ],
  });

  // ==========================================================================
  // CONSULTAS ANALÍTICAS CON DATOS EN VIVO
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
        `▪ Pulsa *"Plan de acción (Cómo hacerlo)"* para ver las tácticas exactas con el modelo *SERVICE*.`,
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
        )}): reforzar captación desde puerta *[S]* y contacto a clientes frecuentes de *Club Quest*.`;
      } else {
        driverMsg = `caída principalmente en *ticket promedio PPF* (${fmtPct(
          analytics.varPPFYoY,
          1,
          true
        )}): priorizar *Total Looks* en probador *[V]* y financiación *Addi / Sistecrédito* *[R]*.`;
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
        `▪ Recuerda la letra *[R]* de *SERVICE*: mencionar la activación comercial y *Club Quest* a cada cliente desde el primer minuto en tienda.`,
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
        `▪ *Cómo capitalizarlo:* En los *${worst.dayType}* programar envío de catálogo/novedades por WhatsApp a clientes *Club Quest* y reforzar exhibición frontal; en los *${best.dayType}* asegurar cobertura total en probadores y caja rápida *[I + C]*.`,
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

  const resolveAnswer = (queryText, presetId = null, forcedStoreId = null) => {
    if (forcedStoreId) {
      const targetSt = analytics.allStoresMetrics.find((s) => s.id === forcedStoreId);
      if (targetSt) return buildStoreActionPlan(targetSt);
    }

    if (presetId === 'plan_accion') return buildPlanAccion();
    if (presetId === 'service_guiones') return buildServiceGuiones();
    if (presetId === 'diagnostico') return buildDiagnostico();
    if (presetId === 'venta_perdida') return buildVentaPerdida();
    if (presetId === 'proyeccion') return buildProyeccion();
    if (presetId === 'ranking') return buildRanking();
    if (presetId === 'yoy') return buildYoY();
    if (presetId === 'activaciones') return buildActivaciones();
    if (presetId === 'dias_semana') return buildDiasSemana();

    const q = normalizeQuery(queryText);

    // 1. Detectar si nombra alguna tienda específica -> genera su plan de acción conversado con SERVICE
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
      return buildStoreActionPlan(matchedStore);
    }

    // 2. Detección por intención
    if (/(service|guion|protocolo|saludo|probador|caja|discurso|cliente)/.test(q)) {
      return buildServiceGuiones();
    }
    if (/(plan|accion|como|estrateg|recuperar|que hago|recomiend|sugier|mejorar|subir)/.test(q)) {
      return buildPlanAccion();
    }
    if (/(proyec|cierre|cuota|falta|cuanto falta|ritmo)/.test(q)) {
      return buildProyeccion();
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
        `Puedo generarte planes conversados con el *Protocolo SERVICE* de *Quest / QST* para toda la zona o para cualquier tienda puntual:`,
        `• Elige una tienda en el menú *"Plan por tienda"* arriba y pulsa *"Generar Plan"* para enviárselo por WhatsApp.`,
        `• O pregúntame por *Plan de acción*, *Guiones SERVICE*, *Venta Perdida*, *Proyección*, *Variación vs ${prevYear}*, *Activaciones* o escribe el nombre de una tienda (ej. *${
          analytics.storesList[0]?.name || 'Arauca'
        }*).`,
      ],
    };
  };

  const handleAsk = (text, presetId = null, forcedStoreId = null) => {
    const clean = String(text || '').trim();
    if (!clean) return;

    const answer = resolveAnswer(clean, presetId, forcedStoreId);
    const ts = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `u_${ts}`, role: 'user', text: clean },
      { id: `a_${ts + 1}`, role: 'ai', title: answer.title, lines: answer.lines },
    ]);
    setInputText('');
  };

  const handleGenerateSelectedStorePlan = () => {
    if (!selectedStoreId) return;
    const st = analytics.allStoresMetrics.find((s) => s.id === selectedStoreId);
    if (!st) return;
    handleAsk(`Plan de acción conversado para ${st.name}`, null, st.id);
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
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* ENCABEZADO */}
        <div className="bg-[#0F172A] text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-300 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide truncate">
                Coach Comercial IA · QUEST / SERVICE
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

        {/* BARRA DE PLAN PERSONALIZADO POR TIENDA */}
        <div className="px-4 py-2.5 bg-teal-50/70 border-b border-teal-200 flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-teal-950 shrink-0">
            <Store className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>Plan conversado por tienda:</span>
          </div>
          <div className="flex items-center gap-2 flex-1">
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="flex-1 px-2.5 py-1.5 bg-white border border-teal-300 rounded-lg text-xs font-bold text-slate-950 focus:outline-none cursor-pointer"
            >
              <option value="">Selecciona una tienda para armarle su plan SERVICE...</option>
              {analytics.allStoresMetrics.map((st) => (
                <option key={st.id} value={st.id}>
                  [{st.canal}] {st.name} · Cumpl. {fmtPct(st.compliance, 1)}
                  {st.topLosingLever ? ` · Foco ${st.topLosingLever.name}` : ' · En meta'}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedStoreId}
              onClick={handleGenerateSelectedStorePlan}
              className="px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-extrabold shrink-0 cursor-pointer"
            >
              Generar Plan
            </button>
          </div>
        </div>

        {/* BOTONES DE PREGUNTAS PREDETERMINADAS */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleAsk(item.label, item.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                  item.id === 'plan_accion' || item.id === 'service_guiones'
                    ? 'bg-teal-600 hover:bg-teal-700 text-white border-teal-600'
                    : 'bg-white hover:bg-teal-50 text-slate-900 hover:text-teal-900 border-slate-300 hover:border-teal-400'
                }`}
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
                  <div className="space-y-1.5 text-xs sm:text-[13px] text-slate-800 leading-relaxed">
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
            placeholder="Escribe una tienda (ej. Leticia, Q155) o pregunta algo..."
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
