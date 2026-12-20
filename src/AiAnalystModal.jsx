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
  ChevronRight,
} from 'lucide-react';
import {
  fmtCOP,
  fmtMillions,
  fmtThousandsK,
  fmtPct,
  fmtDec,
  fmtInt,
  getDayMetadata,
} from './data';

const QUICK_PROMPTS = [
  { id: 'historia_mes', label: 'Historia del mes', highlight: true },
  { id: 'plan_accion', label: 'Plan de acción 360° (KPIs)', highlight: true },
  { id: 'service_viaje', label: 'Viaje Minuto 0 · SERVICE' },
  { id: 'proyeccion', label: 'Proyección y reto facturas' },
  { id: 'diagnostico', label: 'Diagnóstico ejecutivo' },
  { id: 'venta_perdida', label: '¿Dónde dejamos ir la plata?' },
  { id: 'ranking', label: 'Top 3 mejores vs apretar' },
  { id: 'yoy', label: 'Variación vs año anterior' },
  { id: 'activaciones', label: 'Activaciones vs Base' },
  { id: 'dias_semana', label: 'Rendimiento por día' },
];

// ============================================================================
// BANCO 360° DE AUTOCUESTIONAMIENTO Y HERRAMIENTAS ATEMPORALES (QUEST SERVICE)
// ============================================================================

const KPI_COACH_CONFIG = {
  apf: {
    name: 'APF (Más unidades por factura)',
    shortName: 'APF',
    serviceLetters: 'E · V · I · C',
    introTag: 'Vender bien · Más unidades por cliente',
    questions: [
      {
        id: 'afan_pago',
        topic: 'El afán de llevar al punto de pago',
        question:
          'Pregunta 1 de 5 (Seamos sinceros): cuando un cliente ya eligió su primera prenda, *¿tu equipo se afana por llevarlo rápido al punto de pago por miedo a que se arrepienta, o frena ese afán y le ofrece un complemento con sentido?*',
        options: [
          { score: 'low', label: 'Se afanan a cobrar' },
          { score: 'mid', label: 'Solo a veces' },
          { score: 'high', label: 'Frenan y complementan' },
        ],
        reactions: {
          low: 'Ahí se nos están quedando muchas segundas prendas. Cuando el cliente ya dijo "me la llevo", es justo el momento de mayor confianza para seguir construyendo la compra.',
          mid: 'Esa inconsistencia entre asesores es la que frena el indicador. Vamos a volverlo hábito de todo el equipo.',
          high: 'Excelente base. Si ya manejan bien el ritmo en piso, revisemos qué pasa en el probador.',
        },
        toolTitle: '1. Frenar el afán — Regla de "Manos Libres" [Letra I · SERVICE]',
        toolLines: [
          '• Cuando el cliente elija su primera prenda, *NO lo mandes todavía al punto de pago*. Recíbesela con seguridad: *"Excelente elección, te la voy guardando en el punto de pago para que tengas las manos libres mientras miramos con qué combinarla"*.',
          '• Un cliente con las manos ocupadas deja de tocar ropa; con las manos libres sigue explorando y comprando.',
        ],
      },
      {
        id: 'outfits_probador',
        topic: 'Armado de outfits con sentido',
        question:
          'Pregunta 2 de 5: cuando un cliente pasa al probador o recorre la tienda, *¿tus asesores arman outfits completos con sentido (combinando prendas que realmente conversan entre sí) o solo pasan la talla que pidió el cliente?*',
        options: [
          { score: 'low', label: 'Solo pasan lo que pidió' },
          { score: 'mid', label: 'A veces llevan 2 prendas' },
          { score: 'high', label: 'Siempre arman outfit' },
        ],
        reactions: {
          low: 'Un probador de 1 sola prenda casi siempre termina en factura de 1 sola prenda. El cliente compra lo que se ve puesto completo.',
          mid: 'Bien, pero hay que sistematizarlo: el complemento nunca debe ser al azar, siempre con sentido de color, horma y ocasión.',
          high: 'Muy bien. Ese es el corazón de la letra [V] de SERVICE.',
        },
        toolTitle: '2. Outfits con sentido en piso y probador [Letras E + V · SERVICE]',
        toolLines: [
          '• *Nunca pasar una sola prenda al probador:* por cada prenda que el cliente toque, el asesor muestra su pareja natural (parte inferior + superior + tercera pieza o complemento que realmente combine).',
          '• Cuando el cliente salga al espejo, ya debes tener en la mano el complemento exacto para que se vea vestido completo, no a medias.',
        ],
      },
      {
        id: 'regalos_novedades',
        topic: 'Ocasiones de regalo y novedades',
        question:
          'Pregunta 3 de 5: mucha gente entra comprando para sí misma, pero tiene un cumpleaños, una fecha pendiente o ganas de ver novedades. *¿El equipo pregunta por opciones de regalo y muestra nuevas colecciones, o se conforma con despachar lo primero que señaló el cliente?*',
        options: [
          { score: 'low', label: 'Despachan solo lo pedido' },
          { score: 'mid', label: 'Rara vez preguntan' },
          { score: 'high', label: 'Sí indagan regalos/novedades' },
        ],
        reactions: {
          low: 'Ahí hay unidades fáciles sin presionar al cliente. Una pregunta abierta a tiempo abre una segunda necesidad.',
          mid: 'Meter esa pregunta en la conversación natural cambia por completo el volumen de unidades del turno.',
          high: 'Súper. Aprovechar regalos y novedades mantiene el piso vivo.',
        },
        toolTitle: '3. Abrir nuevas ocasiones: regalos, novedades y dinámicas [Letras E + R]',
        toolLines: [
          '• Incluir siempre una pregunta abierta natural: *"¿Hoy vienes por algo solo para ti o tienes algún regalo pendiente?"* y guiar hacia novedades recién llegadas.',
          '• Conectar con las *dinámicas comerciales vigentes* (beneficios por segunda prenda, combos o escalonados) haciendo la cuenta clara frente al cliente para que vea el ahorro real de sumar otra unidad.',
        ],
      },
      {
        id: 'punto_pago_economico',
        topic: 'Artículos de punto de precio económico en punto de pago',
        question:
          'Pregunta 4 de 5: miremos el punto de pago. *¿Tu equipo tiene siempre visibles artículos de punto de precio bien económico (complementos/impulso) y los ofrece en el 100% de las facturas, o solo preguntan "efectivo o tarjeta"?*',
        options: [
          { score: 'low', label: 'Solo cobran y ya' },
          { score: 'mid', label: 'Ofrecen solo a veces' },
          { score: 'high', label: 'Ofrecen en cada factura' },
        ],
        reactions: {
          low: 'Un punto de pago mudo regala el indicador todos los días. Con que 3 de cada 10 clientes acepten un artículo económico de complemento, el APF despega solo.',
          mid: 'Si se ofrece en 3 de cada 10 clientes no alcanza; la regla tiene que ser 10 de cada 10.',
          high: 'Excelente disciplina en punto de pago.',
        },
        toolTitle: '4. Regla 100% en punto de pago con punto de precio económico [Letra C]',
        toolLines: [
          '• Mantener impecables y a la mano los artículos de *punto de precio más accesible* (accesorios, básicos de impulso y detalles de regalo).',
          '• Guion obligatorio en el 100% de las facturas: *"¡Gran elección! Para completar el look —o para un detalle— mira este complemento que está a muy buen precio, ¿lo sumamos de una vez?"*.',
        ],
      },
      {
        id: 'control_turno_apf',
        topic: 'Control en vivo de facturas de 1 prenda',
        question:
          'Última pregunta (5 de 5 · Gestión del encargado): *¿revisan a mitad de turno cuántas facturas de 1 sola prenda lleva cada asesor para corregir ahí mismo, o se enteran del APF al cierre cuando ya no hay nada que hacer?*',
        options: [
          { score: 'low', label: 'Solo lo miramos al cierre' },
          { score: 'mid', label: 'Revisamos de vez en cuando' },
          { score: 'high', label: 'Hacemos cortes en turno' },
        ],
        reactions: {
          low: '¡Listo! Ya tenemos la radiografía exacta. Medir al cierre es hacer autopsia; corregir a las 2:00 p.m. es ganar el partido.',
          mid: 'Con dos cortes fijos en el turno la disciplina del equipo cambia de inmediato.',
          high: 'Gran control de turno. Ya tengo listo tu plan 360° a la medida.',
        },
        toolTitle: '5. Control 360° en turno (Cero autopsias al cierre)',
        toolLines: [
          '• Llevar conteo visible en turno por asesor de *"Facturas de 1 prenda vs. Facturas múltiples"*.',
          '• Corte rápido a mitad de jornada: si un asesor suma varias facturas de 1 unidad, hacer un ejercicio de 2 minutos en piso repasando *Manos Libres + Ofrecimiento en punto de pago* antes del siguiente cliente.',
        ],
      },
    ],
  },

  ppf: {
    name: 'PPF (Vender más costoso / Ticket alto)',
    shortName: 'PPF',
    serviceLetters: 'E · V · R · I',
    introTag: 'Vender bien · Subir el valor de cada factura',
    questions: [
      {
        id: 'top_down',
        topic: 'Anclaje Top-Down (No mostrar lo más económico primero)',
        question:
          'Pregunta 1 de 5 (Sin filtro): cuando un cliente pregunta por una categoría, *¿tus asesores arrancan mostrándole lo más costoso y de mejor propuesta, o le muestran primero lo más económico prejuzgando su bolsillo?*',
        options: [
          { score: 'low', label: 'Arrancan por lo económico' },
          { score: 'mid', label: 'Depende del asesor' },
          { score: 'high', label: 'Arrancan por lo de mayor valor' },
        ],
        reactions: {
          low: 'Ese es el error #1 que tumba el PPF: vender con el bolsillo propio. Si arrancas abajo, el cliente casi nunca sube; si arrancas arriba, fijas un estándar alto.',
          mid: 'Cuando depende del asesor, el ticket de la tienda oscila demasiado. Hay que volver estándar el arranque de arriba hacia abajo.',
          high: 'Excelente hábito comercial. Ahora veamos cómo defienden ese precio.',
        },
        toolTitle: '1. Venta Top-Down: siempre de arriba hacia abajo [Letras E + V]',
        toolLines: [
          '• *Prohibido iniciar por lo más barato:* ante cualquier búsqueda, presenta primero la prenda de *mayor valor y mejor diseño/confección*.',
          '• Psicológicamente eso ancla la percepción de calidad: si la compra, el PPF se dispara; si pide algo más suave, baja a un rango medio-alto y no al piso más económico.',
        ],
      },
      {
        id: 'cbv_producto',
        topic: 'Dominio de Características, Beneficios y Ventajas (CBV)',
        question:
          'Pregunta 2 de 5: si le pasas hoy a tu equipo las 3 prendas más costosas de la tienda, *¿saben explicar con precisión sus Características, Beneficios y Ventajas (tela, horma, confección, durabilidad), o solo dicen "está bonita y sale buena"?*',
        options: [
          { score: 'low', label: 'Dicen "está bonita" y ya' },
          { score: 'mid', label: 'Conocen solo algunas' },
          { score: 'high', label: 'Dominan CBV al detalle' },
        ],
        reactions: {
          low: 'Nadie paga más por algo que el vendedor no sabe explicar. Quien no domina el producto termina refugiándose en vender lo más económico.',
          mid: 'Hay que cerrar ese vacío de producto en los 5 minutos de apertura cada mañana.',
          high: 'Dominar el producto da autoridad inmediata frente al cliente.',
        },
        toolTitle: '2. Método CBV para justificar productos costosos [Letra V · SERVICE]',
        toolLines: [
          '• Entrenar cada argumento en 3 frases claras: *Característica* (qué tiene: tela, gramaje, tecnología, costuras) -> *Beneficio* (qué hace por el cliente: no pierde horma ni color, frescura, fit superior) -> *Ventaja* (por qué supera a una básica: dura más y sirve para varias ocasiones, mejor costo por uso).',
          '• *Briefing de apertura (5 min):* cada mañana elegir 2 prendas de alto valor y que cada asesor diga su CBV en 20 segundos antes de abrir la tienda.',
        ],
      },
      {
        id: 'seguridad_precio',
        topic: 'Hablar con seguridad y sostener el precio',
        question:
          'Pregunta 3 de 5: cuando el cliente pregunta cuánto vale una prenda costosa y hace una pausa o dice "está cariñosa", *¿tu asesor responde con seguridad defendiendo el valor, o se asusta y lo baja corriendo a algo barato?*',
        options: [
          { score: 'low', label: 'Se asustan y bajan rápido' },
          { score: 'mid', label: 'Dudan un poco' },
          { score: 'high', label: 'Defienden valor con firmeza' },
        ],
        reactions: {
          low: 'Si el asesor duda al decir el precio, el cliente siente que está caro. La seguridad en el tono y el contacto visual venden tanto como la prenda.',
          mid: 'Con un guion claro de respuesta ante el "está costoso" se acaba la duda.',
          high: 'Esa seguridad es oro puro para cuidar el ticket promedio.',
        },
        toolTitle: '3. Postura, seguridad y escudo ante el "está costoso" [Letras V + R]',
        toolLines: [
          '• *Decir el precio sin pena ni bajar la voz:* tono firme, sonrisa y contacto visual. Quien se disculpa por el precio, destruye el valor.',
          '• *Escudo en 3 pasos:* Validar + Reencuadrar con CBV + Facilitar el pago: *"Entiendo que es una inversión mayor, justamente por [beneficio CBV] que te va a durar muchísimo. Y con nuestros medios de pago a cuotas / dinámicas vigentes te la llevas hoy sin desacomodar tu presupuesto"*.',
        ],
      },
      {
        id: 'upselling_probador',
        topic: 'Up-selling comparativo en probador',
        question:
          'Pregunta 4 de 5: si un cliente entra buscando una prenda básica o de precio medio, *¿tu equipo le pasa al probador esa opción junto a una versión de mayor valor para que sienta la diferencia puesta, o solo entrega lo básico?*',
        options: [
          { score: 'low', label: 'Entregan solo lo básico' },
          { score: 'mid', label: 'A veces hacen up-selling' },
          { score: 'high', label: 'Siempre comparan en probador' },
        ],
        reactions: {
          low: 'En el gancho todas las prendas parecen iguales; en el cuerpo la de mayor valor se vende sola. El probador es la mejor herramienta de up-selling.',
          mid: 'Convertir esa comparación en rutina sube el PPF sin que el cliente sienta presión.',
          high: 'Muy bien aplicado. Dejar que el cliente compare la horma cierra tickets altos con naturalidad.',
        },
        toolTitle: '4. Up-selling en probador y dinámicas de ticket alto [Letras V + I]',
        toolLines: [
          '• *Comparación en el cuerpo:* llevar al probador lo que pidió el cliente + la versión superior (*"Pruébate también esta para que sientas la caída de la tela y la diferencia en la horma"*).',
          '• Usar la *financiación a cuotas, programas de fidelización y dinámicas por monto* de forma proactiva cuando el cliente se enamoró de la prenda de alto valor, no solo cuando ya dijo que no le alcanza.',
        ],
      },
      {
        id: 'exhibicion_ppf',
        topic: 'Exhibición que jala el ticket hacia arriba',
        question:
          'Última pregunta (5 de 5 · Visual en tienda): al cruzar la puerta de tu tienda hoy, *¿lo primero que impacta la vista son outfits completos de ticket alto, o mesas llenas de lo más económico que anclan al cliente hacia abajo?*',
        options: [
          { score: 'low', label: 'Se ve más lo económico' },
          { score: 'mid', label: 'Está mezclado' },
          { score: 'high', label: 'Outfits de alto valor al frente' },
        ],
        reactions: {
          low: 'Lo primero que ve el cliente al entrar define cuánto está dispuesto a gastar. Ya tenemos el mapa completo para subir ese PPF.',
          mid: 'Ordenar los focos visuales con prendas hero al frente te hace la mitad del trabajo antes de hablar.',
          high: 'Excelente visual. Aquí tienes tu plan 360° de PPF listo para ejecutar.',
        },
        toolTitle: '5. Visual aspiracional y foco de piso [Minuto 0 · Control 360°]',
        toolLines: [
          '• Ubicar en vitrina, maniquíes y mesas frontales los *outfits de mayor valor* (prendas protagonistas, capas y combinaciones completas); los básicos económicos van como apoyo estratégico, no como primera impresión.',
          '• Revisar a mitad de turno el ticket promedio por asesor para detectar quién está vendiendo solo prendas de precio bajo y acompañarlo en su siguiente atención.',
        ],
      },
    ],
  },

  conv: {
    name: 'Conversión (Que el que entre, compre)',
    shortName: 'Conversión',
    serviceLetters: 'S · E · R · V · I',
    introTag: 'Vender · Convertir cada visita en factura',
    questions: [
      {
        id: 'multicliente',
        topic: 'Atención Multicliente (Regla 10–3)',
        question:
          'Pregunta 1 de 5 (Clave en horas pico): cuando entran 4 o 5 clientes al tiempo y hay pocos asesores, *¿tu equipo aplica atención multicliente (contacto visual, saludo a menos de 10 segundos y rotación entre clientes), o atienden de a uno dejando que el resto dé la vuelta y se vaya?*',
        options: [
          { score: 'low', label: 'Atienden de a uno y se van' },
          { score: 'mid', label: 'A veces se les escapan' },
          { score: 'high', label: 'Dominan multicliente' },
        ],
        reactions: {
          low: 'Cada cliente que se va sin que nadie lo mire es tráfico perdido que ya pagó la tienda para atraer. El multicliente se entrena.',
          mid: 'En horas pico esos 15 segundos sin saludo son la diferencia entre convertir o perder el cliente.',
          high: 'Muy bien. El contacto visual inmediato abre la mitad de la venta.',
        },
        toolTitle: '1. Atención Multicliente — Regla 10–3 [Letra S · SERVICE]',
        toolLines: [
          '• *Regla de oro:* nadie pasa más de *10 segundos o 3 metros* sin contacto visual, sonrisa y bienvenida a la marca.',
          '• Si estás atendiendo a un cliente y entra otro, saluda sin soltar al primero: *"¡Hola, bienvenido! Ya termino aquí un segundo y paso contigo; mientras tanto mira que hoy tenemos [actividad vigente] en esa zona"*. Así el cliente se siente atendido y espera.',
        ],
      },
      {
        id: 'pivot_no_hay',
        topic: 'Manejo del "No hay" + Dinámicas y descuentos',
        question:
          'Pregunta 2 de 5: cuando un cliente pregunta por una talla o prenda que no tienes disponible, *¿tu asesor suelta un "no hay" seco y se acaba la charla, o le ofrece de inmediato un sustituto, descuentos o actividades vigentes para que no se vaya?*',
        options: [
          { score: 'low', label: 'Dicen "no hay" y se va' },
          { score: 'mid', label: 'Ofrecen alternativa a veces' },
          { score: 'high', label: 'Siempre dan sustituto y gancho' },
        ],
        reactions: {
          low: 'El "no hay" seco es el asesino silencioso de la conversión. El cliente ya venía con intención de compra; no podemos regalarlo a la competencia.',
          mid: 'Hay que quitar la palabra "no hay" del vocabulario de todo el equipo y atarla siempre a una alternativa en mano.',
          high: 'Brutal. Retener al cliente en un quiebre demuestra oficio comercial.',
        },
        toolTitle: '2. Pivot de Quiebre: "No hay, pero mira..." [Letras R + V]',
        toolLines: [
          '• *Borrar el "no hay" seco.* Aplicar siempre 3 pasos en 5 segundos: (1) *Validar* ("Esa referencia gustó muchísimo"), (2) *Sustituto en mano* ("Mira esta opción con la misma horma/estilo que acaba de llegar"), (3) *Gancho comercial* ("Además hoy aplica en nuestros descuentos/actividades vigentes o medios de pago").',
          '• Todo asesor debe saber de memoria las *actividades, descuentos y beneficios activos del día* antes de abrir la tienda.',
        ],
      },
      {
        id: 'solo_mirando',
        topic: 'Romper el "solo estoy mirando"',
        question:
          'Pregunta 3 de 5: cuando el cliente responde "gracias, solo estoy mirando", *¿tu equipo se aleja y no vuelve a hablarle, o le da 30 segundos de aire y regresa con un gancho real (una actividad vigente, un beneficio o una prenda ganadora)?*',
        options: [
          { score: 'low', label: 'Lo dejan solo y se va' },
          { score: 'mid', label: 'Depende del cliente' },
          { score: 'high', label: 'Vuelven con gancho comercial' },
        ],
        reactions: {
          low: 'El "solo estoy mirando" es reflejo automático frente al típico "¿en qué te ayudo?". Si no cambiamos la pregunta ni volvemos con un gancho, lo perdemos.',
          mid: 'Un segundo acercamiento suave con un beneficio real recupera muchísimas ventas.',
          high: 'Gran lectura del cliente. Dar espacio sin soltarlo es clave.',
        },
        toolTitle: '3. Superar el "solo estoy mirando" sin invadir [Letras E + R]',
        toolLines: [
          '• Cambiar el *"¿en qué te ayudo?"* (que invita al "no") por preguntas abiertas de marca: *"¿Es primera vez que nos visitas?"* o *"¿Buscas algo para un plan puntual o explorando novedades?"*.',
          '• Si dice que solo mira: dale 30 segundos de espacio y vuelve con un gancho real de *Letra [R]*: *"Te cuento rápido para que aproveches: hoy tenemos [actividad/descuento vigente] y facilidades de pago; si quieres probarte alguna talla me avisas"*.',
        ],
      },
      {
        id: 'probador_conv',
        topic: 'Paso activo al probador',
        question:
          'Pregunta 4 de 5: el cliente que entra al probador triplica la probabilidad de comprar. *¿Tu equipo está invitando activamente a probarse las prendas resaltando atributos, o deja que el cliente decida solo mirando en el gancho?*',
        options: [
          { score: 'low', label: 'Deciden en el gancho' },
          { score: 'mid', label: 'Pocos pasan a probador' },
          { score: 'high', label: 'Llevan fuerte al probador' },
        ],
        reactions: {
          low: 'Llevar al probador es el puente más corto hacia la factura. Sin probador, la duda gana.',
          mid: 'Proponer el probador sin presión dispara la conversión en menos de un turno.',
          high: 'Perfecto. Un probador activo siempre cierra ventas.',
        },
        toolTitle: '4. Dominio del probador y acompañamiento al cierre [Letras V + I]',
        toolLines: [
          '• No esperar a que el cliente pida probárselo; invitar con naturalidad: *"La horma de esta prenda cambia totalmente puesta; pruébatela sin compromiso mientras te paso otra talla por si acaso"*.',
          '• Cuando decida, acompañarlo hasta el punto de pago presentándolo por nombre al compañero para evitar abandonos de último segundo.',
        ],
      },
      {
        id: 'disciplina_piso_conv',
        topic: 'Barreras invisibles en piso y postventa',
        question:
          'Última pregunta (5 de 5 · Disciplina 360°): siendo críticos, *¿hay momentos del día con asesores pegados al celular, en corrillos en el punto de pago o dándole la espalda a la puerta, y están guardando datos de clientes para generar tráfico propio?*',
        options: [
          { score: 'low', label: 'Nos falta disciplina en piso' },
          { score: 'mid', label: 'En horas suaves se relajan' },
          { score: 'high', label: 'Piso impecable y fidelizan' },
        ],
        reactions: {
          low: 'Qué bueno reconocerlo a tiempo: un equipo mirando el celular le dice al cliente "no me molestes". Ya armé tu plan 360°.',
          mid: 'Las horas suaves son justo donde hay que sostener postura y activar contactos de clientes frecuentes.',
          high: 'Excelente disciplina. Aquí tienes tu plan 360° de Conversión listo para aplicar.',
        },
        toolTitle: '5. Postura de piso + Recompra en postventa [Minuto 0 + Letra E]',
        toolLines: [
          '• *Cero barreras en entrada:* nada de celulares en piso, cero corrillos en el punto de pago y en horas pico el encargado actúa como director de tráfico asignando clientes y vigilando que nadie quede solo.',
          '• *Letra [E] Postventa:* explicar garantías y cambios con claridad, invitar a redes y pedir autorización de datos para avisar futuras dinámicas comerciales (tráfico propio para días suaves).',
        ],
      },
    ],
  },
};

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
  records = null,
  eventsMap = {},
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
  const [coachSession, setCoachSession] = useState(null);
  const bottomRef = useRef(null);

  const prevYear = (Number(config.year) || 2026) - 1;
  const remainingDays = Math.max(0, daysCount - effectiveCutoffDay);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'ai',
          title: `Coach Comercial · ${config.zoneCode}`,
          lines: [
            `¡Hola! Estoy conectado en vivo con tus cifras de *${activeScopeLabel}* (${dateRangeLabel} · ${activeMonthName} ${config.year}).`,
            `Te puedo contar la **historia completa del mes** (qué pasó día a día y lo que viene), armar el **Plan 360° por KPI** para tu equipo o calcular en cuántas facturas borramos la deuda.`,
            `¿Por dónde arrancamos hoy?`,
          ],
          actions: [
            {
              label: 'Cuéntame la historia del mes',
              type: 'preset',
              presetId: 'historia_mes',
              tone: 'primary',
            },
            {
              label: 'Armar Plan 360° (APF / PPF / Conv.)',
              type: 'preset',
              presetId: 'plan_accion',
              tone: 'secondary',
            },
            {
              label: 'Proyección y reto facturas',
              type: 'preset',
              presetId: 'proyeccion',
              tone: 'subtle',
            },
          ],
          onlyWhenLatest: false,
          copyable: false,
        },
      ]);
    }
  }, [
    isOpen,
    messages.length,
    config.zoneCode,
    activeScopeLabel,
    dateRangeLabel,
    activeMonthName,
    config.year,
  ]);

  useEffect(() => {
    if (isOpen && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  // ==========================================================================
  // SERIE DIARIA PARA NARRACIÓN HISTÓRICA (ZONA GLOBAL O TIENDA PUNTUAL)
  // ==========================================================================

  const getDailySeriesForStory = (storeId = null) => {
    if (!storeId) {
      return {
        label: activeScopeLabel,
        hasSensor: analytics.hasTrafficScope,
        series: analytics.dailyAll || [],
        storeObj: null,
      };
    }

    const st = analytics.allStoresMetrics.find((s) => s.id === storeId);
    const storeRows = records?.stores?.[storeId];
    if (!st) {
      return {
        label: activeScopeLabel,
        hasSensor: analytics.hasTrafficScope,
        series: analytics.dailyAll || [],
        storeObj: null,
      };
    }

    if (!Array.isArray(storeRows)) {
      return {
        label: st.name,
        hasSensor: st.hasSensor,
        series: [],
        storeObj: st,
        missingRecords: true,
      };
    }

    const built = Array.from({ length: daysCount }, (_, idx) => {
      const day = idx + 1;
      const meta = getDayMetadata(
        day,
        config.year,
        config.monthNum,
        config.holidays,
        eventsMap || {}
      );
      const r = storeRows[idx] || {
        ppto: 0,
        sales: 0,
        units: 0,
        tickets: 0,
        traffic: 0,
        salesLY: 0,
      };
      const ppto = Number(r.ppto) || 0;
      const sales = Number(r.sales) || 0;
      const units = Number(r.units) || 0;
      const tickets = Number(r.tickets) || 0;
      const traffic = Number(r.traffic) || 0;
      const salesLY = Number(r.salesLY) || 0;

      const sensorTickets = st.hasSensor && traffic > 0 ? tickets : 0;
      const sensorTraffic = st.hasSensor && traffic > 0 ? traffic : 0;

      return {
        ...meta,
        ppto,
        sales,
        units,
        tickets,
        traffic,
        salesLY,
        sensorTickets,
        sensorTraffic,
        complianceDay: ppto > 0 ? (sales / ppto) * 100 : 0,
        debtDay: sales - ppto,
        conversion: sensorTraffic > 0 ? (sensorTickets / sensorTraffic) * 100 : 0,
        apf: tickets > 0 ? units / tickets : 0,
        ppf: tickets > 0 ? sales / tickets : 0,
        hasData: sales > 0 || tickets > 0,
      };
    });

    return {
      label: st.name,
      hasSensor: st.hasSensor,
      series: built,
      storeObj: st,
    };
  };

  const summarizeStoryDays = (daysArr, hasSensor) => {
    const ppto = daysArr.reduce((a, d) => a + (Number(d.ppto) || 0), 0);
    const sales = daysArr.reduce((a, d) => a + (Number(d.sales) || 0), 0);
    const units = daysArr.reduce((a, d) => a + (Number(d.units) || 0), 0);
    const tickets = daysArr.reduce((a, d) => a + (Number(d.tickets) || 0), 0);
    const sTickets = daysArr.reduce((a, d) => a + (Number(d.sensorTickets) || 0), 0);
    const sTraffic = daysArr.reduce((a, d) => a + (Number(d.sensorTraffic) || 0), 0);
    const salesLY = daysArr.reduce((a, d) => a + (Number(d.salesLY) || 0), 0);

    const compliance = ppto > 0 ? (sales / ppto) * 100 : 0;
    const debt = sales - ppto;
    const apf = tickets > 0 ? units / tickets : 0;
    const ppf = tickets > 0 ? sales / tickets : 0;
    const conv = hasSensor && sTraffic > 0 ? (sTickets / sTraffic) * 100 : 0;
    const varYoY = salesLY > 0 ? ((sales - salesLY) / salesLY) * 100 : null;

    return {
      count: daysArr.length,
      ppto,
      sales,
      units,
      tickets,
      sTraffic,
      salesLY,
      compliance,
      debt,
      apf,
      ppf,
      conv,
      varYoY,
    };
  };

  const buildHistoriaPromptOrResult = (mode = 'ask', storeId = null) => {
    if (mode === 'ask' && !storeId && analytics.storesList.length > 1) {
      return {
        title: `Historia del Mes · ${activeMonthName} ${config.year}`,
        lines: [
          `¡De una! Te cuento la película completa de *${activeMonthName}*: cómo arrancamos, en qué días y por qué indicadores nos movimos, qué pasó con las activaciones y qué se nos viene en los días restantes.`,
          `¿Quieres escuchar la historia de *toda la zona* o prefieres una *tienda puntual*?`,
        ],
        actions: [
          {
            label: `Historia de toda la zona (${activeScopeLabel})`,
            type: 'show_historia_global',
            tone: 'primary',
          },
          {
            label: 'Elegir una tienda puntual',
            type: 'pick_store_menu',
            targetTopic: 'historia',
            tone: 'secondary',
          },
        ],
        onlyWhenLatest: false,
        copyable: false,
      };
    }

    const effectiveStoreId =
      storeId || (analytics.storesList.length === 1 ? analytics.storesList[0].id : null);
    const { label, hasSensor, series, storeObj, missingRecords } =
      getDailySeriesForStory(effectiveStoreId);

    if (missingRecords) {
      return {
        title: `Historia de ${label}`,
        lines: [
          `Actualiza primero ` + '`src/App.jsx`' + ` para conectarme el detalle diario de cada tienda y poder narrarte día por día la historia de *${label}*.`,
        ],
        onlyWhenLatest: false,
        copyable: false,
      };
    }

    const daysWithSales = series.filter((d) => d.sales > 0);
    if (daysWithSales.length === 0) {
      return {
        title: `Historia de ${activeMonthName} · ${label}`,
        lines: [
          `Todavía no hay ventas cargadas en *${activeMonthName}* para *${label}*. Apenas subas los primeros días desde *Cargue Masivo (Excel)*, te cuento cómo va la película del mes.`,
        ],
        onlyWhenLatest: false,
        copyable: false,
      };
    }

    const lastSalesDay = daysWithSales[daysWithSales.length - 1].day;
    const playedDays = series.filter((d) => d.day >= 1 && d.day <= lastSalesDay);
    const totalMonthPpto = series.reduce((a, d) => a + (Number(d.ppto) || 0), 0);
    const overall = summarizeStoryDays(playedDays, hasSensor);

    // 1. ARRANQUE (primeros 5 días o tramo inicial disponible)
    const startCut = lastSalesDay >= 5 ? 5 : lastSalesDay;
    const startDays = playedDays.filter((d) => d.day <= startCut);
    const startStats = summarizeStoryDays(startDays, hasSensor);

    const arranqueAdj =
      startStats.compliance >= 105
        ? 'arrancamos volando'
        : startStats.compliance >= 98
        ? 'tuvimos un excelente arranque'
        : startStats.compliance >= 90
        ? 'tuvimos un arranque parejo, peleando el presupuesto'
        : 'nos costó calentar motores en el arranque';

    const startKpiTxt = hasSensor && startStats.sTraffic > 0
      ? `Conv. *${fmtPct(startStats.conv, 1)}*, APF *${fmtDec(startStats.apf, 2)}* y PPF *${fmtCOP(startStats.ppf)}*`
      : `APF *${fmtDec(startStats.apf, 2)}* y PPF *${fmtCOP(startStats.ppf)}*`;

    const startLine = `En los primeros *${startDays.length} días* (del 1 al ${startCut} de ${activeMonthName}) ${arranqueAdj}, cumpliendo al *${fmtPct(
      startStats.compliance,
      1
    )}* con ventas de *${fmtMillions(startStats.sales, 1)}* (${
      startStats.debt >= 0 ? 'colchón' : 'deuda'
    } de *${fmtMillions(startStats.debt, 1, true)}*) y unos indicadores de ${startKpiTxt}.`;

    // 2. BLOQUES CONTIGUOS DE ACTIVACIÓN VS BASE (TRAMOS DEL MES)
    const runs = [];
    playedDays.forEach((d) => {
      const evName = d.event || 'Día Regular';
      const lastRun = runs[runs.length - 1];
      if (lastRun && lastRun.event === evName) {
        lastRun.days.push(d);
        lastRun.endDay = d.day;
      } else {
        runs.push({
          event: evName,
          hasActivation: Boolean(d.hasActivation),
          startDay: d.day,
          endDay: d.day,
          days: [d],
        });
      }
    });

    const enrichedRuns = runs.map((r) => ({
      ...r,
      stats: summarizeStoryDays(r.days, hasSensor),
    }));

    const transitionLines = [];
    if (enrichedRuns.length >= 2) {
      // Buscar el cambio más fuerte entre un tramo y el siguiente (especialmente activación <-> sin activación)
      let sharpestShift = null;
      for (let i = 1; i < enrichedRuns.length; i++) {
        const prev = enrichedRuns[i - 1];
        const curr = enrichedRuns[i];
        if (prev.stats.ppto <= 0 || curr.stats.ppto <= 0) continue;
        const deltaComp = curr.stats.compliance - prev.stats.compliance;
        const isActSwitch = prev.hasActivation !== curr.hasActivation;
        const weight = Math.abs(deltaComp) + (isActSwitch ? 12 : 0);
        if (!sharpestShift || weight > sharpestShift.weight) {
          sharpestShift = { prev, curr, deltaComp, weight };
        }
      }

      if (sharpestShift) {
        const { prev, curr, deltaComp } = sharpestShift;
        const prevRange =
          prev.startDay === prev.endDay
            ? `el día ${prev.startDay}`
            : `del día ${prev.startDay} al ${prev.endDay}`;
        const currRange =
          curr.startDay === curr.endDay
            ? `el día ${curr.startDay}`
            : `del día ${curr.startDay} al ${curr.endDay}`;
        const prevTag = prev.hasActivation
          ? `con la activación *${prev.event}*`
          : `sin activación (*${prev.event}*)`;
        const currTag = curr.hasActivation
          ? `cuando entró *${curr.event}*`
          : `cuando ya no tuvimos activación (*${curr.event}*)`;

        if (deltaComp < -2) {
          transitionLines.push(
            `Después vino un cambio clave en el ritmo: ${prevRange} ${prevTag} veníamos cumpliendo al *${fmtPct(
              prev.stats.compliance,
              1
            )}*, pero ${currRange} ${currTag} el cumplimiento se nos cayó al *${fmtPct(
              curr.stats.compliance,
              1
            )}* (${fmtDec(deltaComp, 1)} pp menos).`
          );
        } else if (deltaComp > 2) {
          transitionLines.push(
            `El impulso más claro se sintió entre tramos: ${prevRange} ${prevTag} estábamos en *${fmtPct(
              prev.stats.compliance,
              1
            )}*, y ${currRange} ${currTag} logramos acelerar hasta el *${fmtPct(
              curr.stats.compliance,
              1
            )}* (+${fmtDec(deltaComp, 1)} pp).`
          );
        }
      }
    }

    // 3. MEJOR DÍA, DÍA MÁS DURO Y QUIEBRE DE INDICADORES
    const scoredDays = daysWithSales.filter((d) => d.ppto > 0);
    const bestDay =
      scoredDays.length > 0
        ? [...scoredDays].sort((a, b) => b.complianceDay - a.complianceDay)[0]
        : daysWithSales[0];
    const worstDay =
      scoredDays.length > 1
        ? [...scoredDays].sort((a, b) => a.debtDay - b.debtDay)[0]
        : null;

    const kpiEventLines = [];
    if (bestDay) {
      kpiEventLines.push(
        `Nuestro punto más alto hasta ahora fue el *${bestDay.shortLabel} (${bestDay.dayType} · ${bestDay.event})*, donde facturamos *${fmtMillions(
          bestDay.sales,
          1
        )}* cumpliendo al *${fmtPct(bestDay.complianceDay, 1)}* (APF ${fmtDec(
          bestDay.apf,
          2
        )} · PPF ${fmtCOP(bestDay.ppf)}).`
      );
    }

    if (worstDay && worstDay.day !== bestDay?.day && worstDay.debtDay < 0) {
      const kpiGlitches = [];
      if (worstDay.apf > 0 && worstDay.apf < config.targetAPF) {
        kpiGlitches.push(`el APF bajó a *${fmtDec(worstDay.apf, 2)}*`);
      }
      if (worstDay.ppf > 0 && worstDay.ppf < config.targetPPF) {
        kpiGlitches.push(`el PPF se nos cayó a *${fmtCOP(worstDay.ppf)}*`);
      }
      if (hasSensor && worstDay.sensorTraffic > 0 && worstDay.conversion < config.targetConversion) {
        kpiGlitches.push(`la Conversión bajó al *${fmtPct(worstDay.conversion, 1)}*`);
      }
      const glitchTxt =
        kpiGlitches.length > 0
          ? ` —ese día ${kpiGlitches.join(' y ')}`
          : '';
      const yoyHitTxt =
        worstDay.salesLY > 0 && worstDay.sales < worstDay.salesLY
          ? `, llevándonos a decrecer *${fmtPct(
              ((worstDay.sales - worstDay.salesLY) / worstDay.salesLY) * 100,
              1,
              true
            )}* frente a ${prevYear}`
          : '';

      kpiEventLines.push(
        `Por otro lado, el golpe más fuerte fue el *${worstDay.shortLabel} (${worstDay.dayType} · ${worstDay.event})*, cerrando al *${fmtPct(
          worstDay.complianceDay,
          1
        )}* con una deuda de *${fmtMillions(worstDay.debtDay, 1, true)}*${glitchTxt}${yoyHitTxt}.`
      );
    }

    // Comparación arranque vs tramo reciente (últimos 4-5 días con venta)
    if (lastSalesDay >= 8) {
      const recentDays = playedDays.slice(-Math.min(5, Math.floor(playedDays.length / 2)));
      const recentStats = summarizeStoryDays(recentDays, hasSensor);
      const changes = [];
      const diffApf = recentStats.apf - startStats.apf;
      const diffPpf = recentStats.ppf - startStats.ppf;

      if (Math.abs(diffApf) >= 0.08 && startStats.apf > 0) {
        changes.push(
          diffApf < 0
            ? `el *APF* nos aflojó de *${fmtDec(startStats.apf, 2)}* a *${fmtDec(recentStats.apf, 2)}*`
            : `logramos levantar el *APF* de *${fmtDec(startStats.apf, 2)}* a *${fmtDec(recentStats.apf, 2)}*`
        );
      }
      if (Math.abs(diffPpf) >= 6000 && startStats.ppf > 0) {
        changes.push(
          diffPpf < 0
            ? `el *PPF* nos bajó de *${fmtCOP(startStats.ppf)}* a *${fmtCOP(recentStats.ppf)}*`
            : `subimos el *PPF* de *${fmtCOP(startStats.ppf)}* a *${fmtCOP(recentStats.ppf)}*`
        );
      }
      if (changes.length > 0) {
        kpiEventLines.push(
          `Si comparamos el arranque contra los últimos días (del ${recentDays[0].day} al ${
            recentDays[recentDays.length - 1].day
          }), ${changes.join(' y ')}.`
        );
      }
    }

    // 4. FOTO AL CORTE HOY (ÚLTIMO DÍA CON VENTA)
    const yoyGlobalTxt =
      overall.varYoY !== null
        ? ` y frente a ${prevYear} vamos en *${fmtPct(overall.varYoY, 1, true)}*`
        : '';

    const todayLine = `Al último día con venta (*${
      playedDays[playedDays.length - 1]?.shortLabel || `día ${lastSalesDay}`
    }*), llevamos acumulados *${fmtMillions(overall.sales, 1)}* frente a un presupuesto de *${fmtMillions(
      overall.ppto,
      1
    )}* (*${fmtPct(overall.compliance, 1)}* · ${
      overall.debt >= 0 ? 'colchón' : 'deuda'
    } de *${fmtMillions(overall.debt, 2, true)}*)${yoyGlobalTxt}.`;

    // 5. LO QUE VIENE EN LOS SIGUIENTES DÍAS
    const upcomingDays = series.filter((d) => d.day > lastSalesDay);
    const upcomingLines = [];

    if (upcomingDays.length === 0) {
      upcomingLines.push(
        `Ya tenemos cargadas las ventas hasta el último día de *${activeMonthName}* (${daysCount}). Cerramos el mes al *${fmtPct(
          overall.compliance,
          1
        )}* (${overall.debt >= 0 ? 'colchón' : 'deuda'} final de *${fmtMillions(
          overall.debt,
          2,
          true
        )}*).`
      );
    } else {
      const upcomingPpto = upcomingDays.reduce((a, d) => a + (Number(d.ppto) || 0), 0);
      const shareUpcoming =
        totalMonthPpto > 0 ? (upcomingPpto / totalMonthPpto) * 100 : 0;
      const saldoMes = Math.max(0, totalMonthPpto - overall.sales);
      const reqCompUpcoming =
        upcomingPpto > 0 ? (saldoMes / upcomingPpto) * 100 : 0;
      const projTotal = overall.sales + upcomingPpto * (overall.compliance / 100);
      const projComp = totalMonthPpto > 0 ? (projTotal / totalMonthPpto) * 100 : 0;

      upcomingLines.push(
        `Todavía nos quedan *${upcomingDays.length} días* por jugar (del ${upcomingDays[0].day} al ${daysCount} de ${activeMonthName}), donde está el *${fmtPct(
          shareUpcoming,
          1
        )}* del presupuesto del mes (*${fmtMillions(upcomingPpto, 1)}*).`
      );

      // Próximas activaciones agrupadas
      const upActRuns = [];
      upcomingDays.forEach((d) => {
        if (!d.hasActivation) return;
        const last = upActRuns[upActRuns.length - 1];
        if (last && last.event === d.event && last.endDay === d.day - 1) {
          last.endDay = d.day;
        } else {
          upActRuns.push({ event: d.event, startDay: d.day, endDay: d.day });
        }
      });

      const upHolidays = upcomingDays.filter((d) => d.isHoliday);
      const peakUpcoming = [...upcomingDays].sort((a, b) => b.ppto - a.ppto)[0];

      if (upActRuns.length > 0) {
        const actStr = upActRuns
          .map(
            (r) =>
              `*${r.event}* (${
                r.startDay === r.endDay ? `día ${r.startDay}` : `días ${r.startDay}-${r.endDay}`
              })`
          )
          .join(', ');
        upcomingLines.push(`• *Activaciones que se vienen:* ${actStr}.`);
      } else {
        upcomingLines.push(
          `• *Activaciones pendientes:* no hay activaciones cargadas en el calendario para estos días; el resultado dependerá 100% de ejecución en piso (*SERVICE*) y base de clientes.`
        );
      }

      if (upHolidays.length > 0) {
        upcomingLines.push(
          `• *Festivos Colombia próximos:* ${upHolidays
            .map((h) => `${h.shortLabel}${h.holidayName ? ` (${h.holidayName})` : ''}`)
            .join(', ')}.`
        );
      }

      if (peakUpcoming && peakUpcoming.ppto > 0) {
        upcomingLines.push(
          `• *Día más fuerte en presupuesto que viene:* *${peakUpcoming.shortLabel} (${peakUpcoming.dayType})* con *${fmtMillions(
            peakUpcoming.ppto,
            1
          )}* —clave llegar con equipos completos y atención multicliente.`
        );
      }

      upcomingLines.push(
        `▪ *Escenario de cierre:* manteniendo el cumplimiento actual (*${fmtPct(
          overall.compliance,
          1
        )}*) cerraríamos el mes en *${fmtMillions(projTotal, 1)}* (*${fmtPct(
          projComp,
          1
        )}*). Para cerrar al *100%*, los días que faltan debemos jugarlos al *${fmtPct(
          reqCompUpcoming,
          1
        )}*.`
      );
    }

    return {
      title: `Historia de ${activeMonthName} · ${label}`,
      lines: [
        `*1. Cómo arrancamos:*`,
        startLine,
        ``,
        `*2. Los giros del mes (Activaciones y KPIs):*`,
        ...(transitionLines.length > 0 ? transitionLines : []),
        ...kpiEventLines,
        ``,
        `*3. Dónde estamos parados hoy:*`,
        todayLine,
        ``,
        `*4. Lo que se viene para rematar el mes:*`,
        ...upcomingLines,
      ],
      actions: [
        {
          label: '¿En cuántas facturas cerramos la deuda?',
          type: 'show_challenge',
          storeId: effectiveStoreId,
          tone: 'primary',
        },
        {
          label: 'Armar Plan 360° (APF / PPF / Conv.)',
          type: 'open_plan_menu',
          storeId: effectiveStoreId,
          tone: 'secondary',
        },
        {
          label: 'Historia de otra tienda',
          type: 'pick_store_menu',
          targetTopic: 'historia',
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  // ==========================================================================
  // CÁLCULOS DE PROYECCIÓN POR % CUMPLIMIENTO Y RETO EN "X FACTURAS"
  // ==========================================================================

  const getGlobalProjectionStats = () => {
    const remainingPptoCalendar = (analytics.dailyAll || [])
      .filter((d) => d.day > effectiveCutoffDay && d.matchesFilter)
      .reduce((acc, d) => acc + (Number(d.ppto) || 0), 0);

    const salesUpToCutoff = (analytics.dailyAll || [])
      .filter((d) => d.day <= effectiveCutoffDay && d.matchesFilter)
      .reduce((acc, d) => acc + (Number(d.sales) || 0), 0);

    const complianceRate = (Number(analytics.cumCompliance) || 0) / 100;
    const projectedRemainingSales = remainingPptoCalendar * complianceRate;
    const projectedMonthTotal = salesUpToCutoff + projectedRemainingSales;
    const projectedMonthComp =
      analytics.monthPpto > 0
        ? (projectedMonthTotal / analytics.monthPpto) * 100
        : 0;
    const projectedDiff = projectedMonthTotal - analytics.monthPpto;

    const saldoMes = Math.max(0, analytics.monthPpto - salesUpToCutoff);
    const requiredCompRemaining =
      remainingPptoCalendar > 0 ? (saldoMes / remainingPptoCalendar) * 100 : 0;

    return {
      remainingPptoCalendar,
      salesUpToCutoff,
      projectedRemainingSales,
      projectedMonthTotal,
      projectedMonthComp,
      projectedDiff,
      saldoMes,
      requiredCompRemaining,
    };
  };

  const getStoreProjectionStats = (st) => {
    const globalStats = getGlobalProjectionStats();
    const remainingShare =
      analytics.monthPpto > 0
        ? globalStats.remainingPptoCalendar / analytics.monthPpto
        : 0;

    const remainingPptoStore =
      effectiveStartDay === 1
        ? Math.max(0, st.monthPptoStore - st.ppto)
        : Math.max(0, st.monthPptoStore * remainingShare);

    const complianceRate = (Number(st.compliance) || 0) / 100;
    const projectedRemaining = remainingPptoStore * complianceRate;
    const projectedMonthTotal = st.sales + projectedRemaining;
    const projectedMonthComp =
      st.monthPptoStore > 0
        ? (projectedMonthTotal / st.monthPptoStore) * 100
        : st.compliance;
    const projectedDiff = projectedMonthTotal - st.monthPptoStore;

    const saldoMes = Math.max(0, st.monthPptoStore - st.sales);
    const requiredCompRemaining =
      remainingPptoStore > 0 ? (saldoMes / remainingPptoStore) * 100 : 0;

    return {
      remainingPptoStore,
      projectedRemaining,
      projectedMonthTotal,
      projectedMonthComp,
      projectedDiff,
      saldoMes,
      requiredCompRemaining,
    };
  };

  const buildInvoicesChallengeLines = ({
    scopeName,
    compliance,
    debt,
    projectedDiff,
    apf,
    ppf,
    ppa,
  }) => {
    const ppaBase = ppa > 0 ? ppa : analytics.ppaTarget || 95000;
    const targetGap =
      debt < -1000
        ? Math.abs(debt)
        : projectedDiff < -1000
        ? Math.abs(projectedDiff)
        : 0;

    if (targetGap <= 0) {
      const extraGoal = Math.round(ppaBase * 30);
      return [
        `✓ *${scopeName}* va al *${fmtPct(compliance, 1)}* con colchón a favor (*${fmtMillions(
          debt,
          2,
          true
        )}*).`,
        `Para blindar el cierre y agrandar el colchón en *+${fmtMillions(extraGoal, 1)}* adicionales:`,
        `• *Reto APF:* Si meten *1 prenda adicional* en las próximas *30 facturas*, suman *+${fmtMillions(
          extraGoal,
          1
        )}* directos a la venta.`,
        `• *Reto PPF:* Si suben el ticket en *+$25.000* en las próximas *40 facturas* (arrancando siempre por lo de mayor valor), suman *+$1.0M* extra sin necesitar más tráfico.`,
      ];
    }

    const gapLabel =
      debt < -1000
        ? `una deuda de *${fmtMillions(debt, 2, true)}*`
        : `una deuda proyectada al cierre de *${fmtMillions(projectedDiff, 2, true)}*`;

    const facturasMasUna = Math.max(1, Math.ceil(targetGap / ppaBase));
    const facturasMasUnaDia =
      remainingDays > 0 ? Math.max(1, Math.ceil(facturasMasUna / remainingDays)) : facturasMasUna;

    const apfGoalStep =
      apf < config.targetAPF
        ? config.targetAPF
        : Number((apf + 0.3).toFixed(2));
    const deltaApf = Math.max(0.2, Number((apfGoalStep - apf).toFixed(2)));
    const facturasSubiendoApf = Math.max(
      1,
      Math.ceil(targetGap / (deltaApf * ppaBase))
    );

    const deltaPpf =
      ppf > 0 && ppf < config.targetPPF
        ? Math.max(15000, Math.round((config.targetPPF - ppf) / 1000) * 1000)
        : 25000;
    const ppfGoalStep = (ppf > 0 ? ppf : config.targetPPF) + deltaPpf;
    const facturasSubiendoPpf = Math.max(1, Math.ceil(targetGap / deltaPpf));
    const facturasPpfDia =
      remainingDays > 0
        ? Math.max(1, Math.ceil(facturasSubiendoPpf / remainingDays))
        : facturasSubiendoPpf;

    return [
      `*${scopeName}* va al *${fmtPct(compliance, 1)}* con ${gapLabel}. Mira cómo se borra esa deuda en el piso de venta:`,
      ``,
      `• *Ruta APF (+1 prenda extra):* Con su precio promedio actual por prenda (*${fmtCOP(
        ppaBase
      )}*), si logran meter *1 prenda adicional* en las siguientes *${fmtInt(
        facturasMasUna
      )} facturas*${
        remainingDays > 0 ? ` (unas *${fmtInt(facturasMasUnaDia)} por día* en los ${remainingDays} días que quedan)` : ''
      }, borran la deuda completa.`,
      `• *Ruta APF gradual:* Subiendo el APF de *${fmtDec(apf, 2)}* a *${fmtDec(
        apfGoalStep,
        2
      )}* (+${fmtDec(deltaApf, 2)} unds/fact.) durante las siguientes *${fmtInt(
        facturasSubiendoApf
      )} facturas*, alcanzan el cierre al 100%.`,
      `• *Ruta PPF (Vender más costoso):* Si suben el ticket promedio en *+${fmtCOP(
        deltaPpf
      )}* (de ${fmtCOP(ppf)} hacia *${fmtCOP(
        ppfGoalStep
      )}*) en las próximas *${fmtInt(facturasSubiendoPpf)} facturas*${
        remainingDays > 0 ? ` (~*${fmtInt(facturasPpfDia)} diarias*)` : ''
      }, también le dan la vuelta al mes.`,
    ];
  };

  // ==========================================================================
  // MOTOR INTERACTIVO DEL PLAN DE ACCIÓN 360° POR KPI
  // ==========================================================================

  const getScopeKpiSnapshot = (storeId) => {
    if (storeId) {
      const st = analytics.allStoresMetrics.find((s) => s.id === storeId);
      if (st) {
        return {
          store: st,
          label: st.name,
          apf: st.apf,
          ppf: st.ppf,
          conv: st.conversion,
          hasSensor: st.hasSensor,
        };
      }
    }
    return {
      store: null,
      label: activeScopeLabel,
      apf: analytics.cumAPF,
      ppf: analytics.cumPPF,
      conv: analytics.cumConversion,
      hasSensor: analytics.hasTrafficScope,
    };
  };

  const buildPlanKpiMenuMsg = (storeId = null) => {
    const snap = getScopeKpiSnapshot(storeId);
    const recommendedKey = snap.store?.topLosingLever
      ? snap.store.topLosingLever.name === 'Conversión'
        ? 'conv'
        : snap.store.topLosingLever.name === 'APF'
        ? 'apf'
        : 'ppf'
      : analytics.topLosingLever?.key || 'apf';

    const recLabel =
      recommendedKey === 'conv'
        ? 'Conversión'
        : recommendedKey === 'ppf'
        ? 'PPF'
        : 'APF';

    return {
      title: `Plan de Acción 360° · Enfoque en KPIs`,
      lines: [
        `Dejemos el presupuesto a un lado un momento y concentrémonos en lo que sí controlamos en piso para *${snap.label}*: **Vender (Convertir)** y **Vender bien (APF + PPF)**.`,
        `▪ Hoy donde más oportunidad tenemos de apretar es en *${recLabel}*, pero tú eliges qué indicador entrenamos primero.`,
        `Con 5 preguntas rápidas sin filtro vamos a descubrir qué se está escapando en la tienda y armamos el plan exacto para pasarlo a su mejor versión:`,
      ],
      actions: [
        {
          label: `Subir APF (Actual: ${fmtDec(snap.apf, 2)})`,
          type: 'start_coach',
          kpi: 'apf',
          storeId,
          tone: recommendedKey === 'apf' ? 'primary' : 'secondary',
        },
        {
          label: `Subir PPF (Actual: ${fmtCOP(snap.ppf)})`,
          type: 'start_coach',
          kpi: 'ppf',
          storeId,
          tone: recommendedKey === 'ppf' ? 'primary' : 'secondary',
        },
        {
          label: snap.hasSensor
            ? `Subir Conversión (Actual: ${fmtPct(snap.conv || 0, 1)})`
            : 'Subir Conversión (Multicliente + Pivot)',
          type: 'start_coach',
          kpi: 'conv',
          storeId,
          tone: recommendedKey === 'conv' ? 'primary' : 'secondary',
        },
        {
          label: 'Ver Viaje Minuto 0 · SERVICE',
          type: 'preset',
          presetId: 'service_viaje',
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: false,
    };
  };

  const buildCoachQuestionMsg = (kpi, storeId, stepIndex, prevReaction = null) => {
    const cfg = KPI_COACH_CONFIG[kpi];
    const q = cfg.questions[stepIndex];
    const snap = getScopeKpiSnapshot(storeId);

    const metricHook =
      kpi === 'apf'
        ? `Mira, con este plan te voy a ayudar a pasar tu APF actual (*${fmtDec(
            snap.apf,
            2
          )}*) a tu mejor versión en *${snap.label}*.`
        : kpi === 'ppf'
        ? `Mira, con este plan te voy a ayudar a llevar tu PPF actual (*${fmtCOP(
            snap.ppf
          )}*) a otro nivel vendiendo prendas de mayor valor en *${snap.label}*.`
        : `Mira, con este plan vamos a asegurar que nadie salga con las manos vacías en *${
            snap.label
          }*${snap.hasSensor ? ` (Conversión actual: *${fmtPct(snap.conv || 0, 1)}*)` : ''}.`;

    const lines = [];
    if (stepIndex === 0) {
      lines.push(metricHook);
      lines.push(``);
    } else if (prevReaction) {
      lines.push(`▪ ${prevReaction}`);
      lines.push(``);
    }
    lines.push(q.question);

    return {
      title: `Diagnóstico 360° · ${cfg.shortName} (${stepIndex + 1}/5)`,
      lines,
      actions: [
        ...q.options.map((opt) => ({
          label: opt.label,
          type: 'coach_answer',
          kpi,
          storeId,
          stepIndex,
          qId: q.id,
          score: opt.score,
          tone: opt.score === 'low' ? 'secondary' : 'subtle',
        })),
        {
          label: 'Ir directo al Plan 360° completo →',
          type: 'coach_finish_all',
          kpi,
          storeId,
          tone: 'primary',
        },
      ],
      onlyWhenLatest: true,
      copyable: false,
    };
  };

  const buildCoachFinalPlanMsg = (kpi, storeId, answers = [], lastReaction = null) => {
    const cfg = KPI_COACH_CONFIG[kpi];
    const snap = getScopeKpiSnapshot(storeId);
    const answerMap = new Map(answers.map((a) => [a.qId, a.score]));

    const weakQuestions = cfg.questions.filter((q) => {
      const sc = answerMap.get(q.id);
      return sc === 'low' || sc === 'mid' || !sc;
    });

    const strongQuestions = cfg.questions.filter(
      (q) => answerMap.get(q.id) === 'high'
    );

    const priorityList =
      weakQuestions.length > 0 ? weakQuestions : cfg.questions;

    const currentTxt =
      kpi === 'apf'
        ? `APF actual *${fmtDec(snap.apf, 2)}* -> meta *${fmtDec(config.targetAPF, 2)}+*`
        : kpi === 'ppf'
        ? `PPF actual *${fmtCOP(snap.ppf)}* -> meta *${fmtCOP(config.targetPPF)}+*`
        : snap.hasSensor
        ? `Conversión actual *${fmtPct(snap.conv || 0, 1)}* -> meta *${fmtPct(
            config.targetConversion,
            1
          )}+*`
        : `Foco en *Conversión 360°* (que cada visita termine en factura)`;

    const lines = [];
    if (lastReaction) {
      lines.push(`▪ ${lastReaction}`);
      lines.push(``);
    }

    lines.push(
      `Equipo *${snap.label}*, este es nuestro *Plan de Acción 360° en ${cfg.shortName}* (${currentTxt}) anclado al *Protocolo SERVICE* (${cfg.serviceLetters}):`
    );

    if (strongQuestions.length > 0 && weakQuestions.length > 0) {
      lines.push(
        `✓ *Lo que ya hacemos bien y debemos cuidar:* ${strongQuestions
          .map((q) => q.topic)
          .join(', ')}.`
      );
    }

    lines.push(``);
    lines.push(
      `*Dónde vamos a marcar la diferencia hoy (El CÓMO paso a paso):*`
    );

    priorityList.forEach((q) => {
      lines.push(``);
      lines.push(`*${q.toolTitle}*`);
      q.toolLines.forEach((ln) => lines.push(ln));
    });

    lines.push(``);
    lines.push(
      `*Compromiso del turno (Palanca transversal):* Antes de abrir, alinear las *dinámicas comerciales y medios de pago vigentes* del día y hacer corte a mitad de turno para corregir en caliente.`
    );
    lines.push(
      `¡Vamos con toda a llevar ese *${cfg.shortName}* a su mejor versión!`
    );

    const otherKpis = ['apf', 'ppf', 'conv'].filter((k) => k !== kpi);

    return {
      title: `Plan de Acción 360° · ${cfg.shortName} · ${snap.label}`,
      lines,
      actions: [
        ...otherKpis.map((other) => ({
          label: `Ahora trabajar ${KPI_COACH_CONFIG[other].shortName}`,
          type: 'start_coach',
          kpi: other,
          storeId,
          tone: 'secondary',
        })),
        {
          label: 'Ver reto en X facturas',
          type: 'show_challenge',
          storeId,
          tone: 'primary',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  // ==========================================================================
  // VIAJE MINUTO 0 · MODELO SERVICE DE QUEST 360°
  // ==========================================================================

  const buildServiceViajeMsg = () => ({
    title: 'Viaje en Tienda desde el Minuto 0 · Modelo SERVICE 360°',
    lines: [
      `Así se vive una atención que **vende (convierte)** y **vende bien (varias unidades + ticket alto)** desde que el cliente cruza la puerta:`,
      ``,
      `• *Minuto 0 (Antes de abrir):* Vitrina y mesas frontales con *outfits completos de alto valor* (nunca lo más económico al frente), cero celulares en piso y briefing de 5 min repasando 2 prendas de ticket alto (CBV) + dinámicas comerciales vigentes.`,
      `• *[S] Saludo (0 a 15 seg · Regla 10–3):* Contacto visual, sonrisa genuina y bienvenida a la marca. En hora pico aplicar *atención multicliente*: saludas al que entra sin soltar al que atiendes para que nadie se sienta ignorado. -> *Impacta: Conversión.*`,
      `• *[E] Escuchar (Min 1 a 3):* Cambiar el *"¿en qué te ayudo?"* por preguntas abiertas de ocasión de uso (*"¿Vienes buscando para un plan puntual, para renovar o para un regalo?"*). -> *Impacta: Conversión · APF · PPF.*`,
      `• *[R] Resaltar dinámicas (Min 2 a 4):* Contar desde temprano los descuentos, actividades vigentes, beneficios de fidelización y facilidades de pago. Clave cuando un cliente duda o cuando aplicamos el *"No hay, pero mira..."*. -> *Impacta: Conversión · PPF.*`,
      `• *[V] Valor y atributos (Min 3 a 8):* Arrancar siempre por lo de *mayor valor (Top-Down)*, defenderlo con seguridad usando *CBV (Característica–Beneficio–Ventaja)* y entrar al probador con *outfits armados con sentido* (mínimo 2–3 prendas). -> *Impacta: PPF · APF.*`,
      `• *[I] Impulsar el cierre (Min 8 a 10 · Manos libres):* Sin afán de llevar al punto de pago. Recibe la prenda elegida, llévala al punto de pago para liberar sus manos y muestra complementos o novedades. Al cerrar, acompáñalo y preséntalo al cajero. -> *Impacta: APF · Conversión.*`,
      `• *[C] Cierre en punto de pago (Min 10 a 12):* Felicitar su compra, ofrecer en el *100% de las facturas* un artículo de punto de precio económico (impulso/regalo), ofrecer empaque y actualizar datos. -> *Impacta: APF · PPF.*`,
      `• *[E] Experiencia postventa (Salida):* Explicar garantías y cambios, invitar a redes y solicitar autorización de contacto para avisar próximas actividades comerciales (recompra). -> *Impacta: Conversión futura.*`,
    ],
    actions: [
      {
        label: 'Entrenar APF (5 preguntas)',
        type: 'start_coach',
        kpi: 'apf',
        storeId: selectedStoreId || null,
        tone: 'secondary',
      },
      {
        label: 'Entrenar PPF (5 preguntas)',
        type: 'start_coach',
        kpi: 'ppf',
        storeId: selectedStoreId || null,
        tone: 'secondary',
      },
      {
        label: 'Entrenar Conversión (5 preguntas)',
        type: 'start_coach',
        kpi: 'conv',
        storeId: selectedStoreId || null,
        tone: 'secondary',
      },
    ],
    onlyWhenLatest: false,
    copyable: true,
  });

  // ==========================================================================
  // VISTAS CONVERSACIONALES (GLOBAL VS TIENDA) + REPORTES EN VIVO
  // ==========================================================================

  const buildStorePickerMsg = (targetTopic, introText) => {
    const sorted = [...analytics.allStoresMetrics].sort(
      (a, b) => a.compliance - b.compliance
    );
    return {
      title: 'Elige la tienda que quieres revisar',
      lines: [
        introText,
        `▪ Las ordené de menor a mayor cumplimiento para que ubiques rápido dónde hay que apretar:`,
      ],
      actions: sorted.map((st) => ({
        label: `${st.name} (${fmtPct(st.compliance, 0)})`,
        type: 'store_topic_selected',
        storeId: st.id,
        targetTopic,
        tone: st.debt < 0 ? 'secondary' : 'subtle',
      })),
      onlyWhenLatest: true,
      copyable: false,
    };
  };

  const buildProyeccionPromptOrResult = (mode = 'ask', storeId = null) => {
    if (mode === 'ask' && !storeId && analytics.storesList.length > 1) {
      return {
        title: `Proyección de Cierre · ${activeMonthName} ${config.year}`,
        lines: [
          `Veo que quieres revisar la *proyección de cierre de ${activeMonthName}*. Como la venta cambia mucho según el día (fines de semana, quincenas y fechas fuertes), la calculo usando el *% de cumplimiento real sobre el presupuesto que falta del mes*.`,
          `¿Cómo prefieres verla?`,
        ],
        actions: [
          {
            label: `Ver global (${activeScopeLabel})`,
            type: 'show_proyeccion_global',
            tone: 'primary',
          },
          {
            label: 'Elegir una tienda puntual',
            type: 'pick_store_menu',
            targetTopic: 'proyeccion',
            tone: 'secondary',
          },
          {
            label: '¿En cuántas facturas cerramos la deuda?',
            type: 'show_challenge',
            storeId: null,
            tone: 'subtle',
          },
        ],
        onlyWhenLatest: false,
        copyable: false,
      };
    }

    const effectiveStore =
      storeId
        ? analytics.allStoresMetrics.find((s) => s.id === storeId)
        : analytics.storesList.length === 1
        ? analytics.storesList[0]
        : null;

    if (effectiveStore) {
      const sp = getStoreProjectionStats(effectiveStore);
      const statusClose =
        sp.projectedDiff >= 0
          ? `✓ A este ritmo cerraría con un colchón de *${fmtMillions(
              sp.projectedDiff,
              2,
              true
            )}*.`
          : `▼ A este ritmo cerraría con una deuda de *${fmtMillions(
              sp.projectedDiff,
              2,
              true
            )}*.`;

      return {
        title: `Proyección de Cierre · ${effectiveStore.name}`,
        lines: [
          `• Presupuesto del mes: *${fmtMillions(
            effectiveStore.monthPptoStore,
            1
          )}* | Venta acumulada: *${fmtMillions(effectiveStore.sales, 1)}* (*${fmtPct(
            effectiveStore.compliance,
            1
          )}* al corte).`,
          remainingDays > 0
            ? `• Quedan *${remainingDays} días* con un presupuesto pendiente de *${fmtMillions(
                sp.remainingPptoStore,
                1
              )}*.`
            : `• Ya estamos en el último día del mes (${daysCount}).`,
          `• Proyección al cierre (aplicando *${fmtPct(
            effectiveStore.compliance,
            1
          )}* al ppto restante): *${fmtMillions(
            sp.projectedMonthTotal,
            1
          )}* (*${fmtPct(sp.projectedMonthComp, 1)}* del mes).`,
          statusClose,
          remainingDays > 0 && sp.remainingPptoStore > 0
            ? `▪ *Para cerrar al 100% del mes:* los días que faltan deben cumplirse al *${fmtPct(
                sp.requiredCompRemaining,
                1
              )}* (saldo por vender: *${fmtMillions(sp.saldoMes, 1)}*).`
            : `▪ Cierre definitivo sobre ppto mes: *${fmtPct(
                sp.projectedMonthComp,
                1
              )}*.`,
        ],
        actions: [
          {
            label: '¿En cuántas facturas borra la deuda?',
            type: 'show_challenge',
            storeId: effectiveStore.id,
            tone: 'primary',
          },
          {
            label: `Historia del mes · ${effectiveStore.name}`,
            type: 'store_topic_selected',
            storeId: effectiveStore.id,
            targetTopic: 'historia',
            tone: 'secondary',
          },
        ],
        onlyWhenLatest: false,
        copyable: true,
      };
    }

    const gp = getGlobalProjectionStats();
    const statusGlobal =
      gp.projectedDiff >= 0
        ? `✓ A este paso cerramos el mes con un colchón de *${fmtMillions(
            gp.projectedDiff,
            2,
            true
          )}*.`
        : `▼ Si seguimos al mismo cumplimiento, cerraríamos con una deuda de *${fmtMillions(
            gp.projectedDiff,
            2,
            true
          )}*.`;

    return {
      title: `Proyección de Cierre · ${activeScopeLabel} (${activeMonthName})`,
      lines: [
        `• Presupuesto del mes: *${fmtMillions(
          analytics.monthPpto,
          1
        )}* | Venta cargada: *${fmtMillions(gp.salesUpToCutoff, 1)}* (cumplimiento actual: *${fmtPct(
          analytics.cumCompliance,
          1
        )}*).`,
        remainingDays > 0
          ? `• Días restantes: *${remainingDays} días* | Presupuesto que falta por jugar: *${fmtMillions(
              gp.remainingPptoCalendar,
              1
            )}*.`
          : `• El corte está en el último día del mes (${daysCount}).`,
        `• *Proyección al cierre* (manteniendo *${fmtPct(
          analytics.cumCompliance,
          1
        )}* sobre el ppto restante): *${fmtMillions(
          gp.projectedMonthTotal,
          1
        )}* (*${fmtPct(gp.projectedMonthComp, 1)}* del mes).`,
        statusGlobal,
        remainingDays > 0 && gp.remainingPptoCalendar > 0
          ? `▪ *Meta para lograr el 100%:* lo que queda del mes debemos cumplirlo al *${fmtPct(
              gp.requiredCompRemaining,
              1
            )}* (nos faltan por vender *${fmtMillions(gp.saldoMes, 1)}*).`
          : `▪ Cierre frente a presupuesto mes: *${fmtPct(gp.projectedMonthComp, 1)}*.`,
      ],
      actions: [
        {
          label: 'Ver reto en X facturas (Global)',
          type: 'show_challenge',
          storeId: null,
          tone: 'primary',
        },
        {
          label: 'Ver proyección de una tienda',
          type: 'pick_store_menu',
          targetTopic: 'proyeccion',
          tone: 'secondary',
        },
        {
          label: 'Historia del mes (Global)',
          type: 'show_historia_global',
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildChallengeMsg = (storeId = null) => {
    const st = storeId
      ? analytics.allStoresMetrics.find((s) => s.id === storeId)
      : analytics.storesList.length === 1
      ? analytics.storesList[0]
      : null;

    if (st) {
      const sp = getStoreProjectionStats(st);
      return {
        title: `Reto Táctico en Facturas · ${st.name}`,
        lines: buildInvoicesChallengeLines({
          scopeName: st.name,
          compliance: st.compliance,
          debt: st.debt,
          projectedDiff: sp.projectedDiff,
          apf: st.apf,
          ppf: st.ppf,
          ppa: st.ppa,
        }),
        actions: [
          {
            label: `Plan 360° en APF (${st.name})`,
            type: 'start_coach',
            kpi: 'apf',
            storeId: st.id,
            tone: 'primary',
          },
          {
            label: `Plan 360° en PPF (${st.name})`,
            type: 'start_coach',
            kpi: 'ppf',
            storeId: st.id,
            tone: 'secondary',
          },
          {
            label: 'Elegir otra tienda',
            type: 'pick_store_menu',
            targetTopic: 'challenge',
            tone: 'subtle',
          },
        ],
        onlyWhenLatest: false,
        copyable: true,
      };
    }

    const gp = getGlobalProjectionStats();
    return {
      title: `Reto Táctico en Facturas · ${activeScopeLabel}`,
      lines: buildInvoicesChallengeLines({
        scopeName: activeScopeLabel,
        compliance: analytics.cumCompliance,
        debt: analytics.cumDebt,
        projectedDiff: gp.projectedDiff,
        apf: analytics.cumAPF,
        ppf: analytics.cumPPF,
        ppa: analytics.cumPPA,
      }),
      actions: [
        {
          label: 'Ver este reto para una tienda',
          type: 'pick_store_menu',
          targetTopic: 'challenge',
          tone: 'primary',
        },
        {
          label: 'Trabajar APF (Plan 360°)',
          type: 'start_coach',
          kpi: 'apf',
          storeId: null,
          tone: 'secondary',
        },
        {
          label: 'Trabajar PPF (Plan 360°)',
          type: 'start_coach',
          kpi: 'ppf',
          storeId: null,
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildDiagnosticoPromptOrResult = (mode = 'ask', storeId = null) => {
    if (mode === 'ask' && !storeId && analytics.storesList.length > 1) {
      return {
        title: 'Diagnóstico Ejecutivo',
        lines: [
          `Veo que quieres revisar cómo vamos (${dateRangeLabel}). ¿Te muestro el pulso global de *${activeScopeLabel}* o prefieres entrar directo a una tienda?`,
        ],
        actions: [
          {
            label: 'Ver global de la zona',
            type: 'show_diagnostico_global',
            tone: 'primary',
          },
          {
            label: 'Elegir una tienda',
            type: 'pick_store_menu',
            targetTopic: 'store_radiografia',
            tone: 'secondary',
          },
        ],
        onlyWhenLatest: false,
        copyable: false,
      };
    }

    if (storeId) {
      const st = analytics.allStoresMetrics.find((s) => s.id === storeId);
      if (st) return buildStoreRadiografia(st);
    }

    const hasSales = analytics.cumSalesCutoff > 0;
    if (!hasSales) {
      return {
        title: 'Diagnóstico Ejecutivo',
        lines: [
          `Todavía no hay ventas cargadas para *${activeScopeLabel}* (${dateRangeLabel}).`,
          `• Presupuesto del rango: *${fmtMillions(analytics.cumPptoCutoff, 1)}* (Mes: *${fmtMillions(
            analytics.monthPpto,
            1
          )}*).`,
          `▪ Sube el informe diario desde *Cargue Masivo (Excel)* y revisamos el pulso al instante.`,
        ],
        onlyWhenLatest: false,
        copyable: false,
      };
    }

    const yoyTxt =
      analytics.lySalesCutoff > 0
        ? `• Frente a ${prevYear}: *${fmtPct(analytics.varSalesYoY, 1, true)}* (${fmtMillions(
            analytics.cumSalesCutoff,
            1
          )} vs ${fmtMillions(analytics.lySalesCutoff, 1)}).`
        : `• Frente a ${prevYear}: sin base ${prevYear} cargada en este rango.`;

    const statusTxt =
      analytics.cumCompliance >= 100
        ? `✓ Vamos *cumpliendo* con un colchón de *${fmtMillions(analytics.cumDebt, 2, true)}*.`
        : `▼ Hoy cargamos una deuda de *${fmtMillions(analytics.cumDebt, 2, true)}* frente al presupuesto del rango.`;

    const leverTxt = analytics.topLosingLever
      ? `• Donde más plata estamos dejando ir: *${analytics.topLosingLever.name}* (*${fmtMillions(
          analytics.topLosingLever.impact,
          2
        )}*).`
      : `• Indicadores comerciales: *todos en meta ✓*.`;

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

    return {
      title: `Pulso Ejecutivo · ${activeScopeLabel} (${dateRangeLabel})`,
      lines: [
        statusTxt,
        `• Venta: *${fmtMillions(analytics.cumSalesCutoff, 1)}* vs Ppto *${fmtMillions(
          analytics.cumPptoCutoff,
          1
        )}* (*${fmtPct(analytics.cumCompliance, 1)}*).`,
        yoyTxt,
        kpiSummary,
        `• Venta Perdida Real Neta: *${fmtMillions(analytics.impactAllThree, 2, true)}*.`,
        leverTxt,
      ],
      actions: [
        {
          label: 'Ver historia del mes',
          type: 'show_historia_global',
          tone: 'primary',
        },
        {
          label: 'Armar Plan 360° (Cómo mejorar)',
          type: 'preset',
          presetId: 'plan_accion',
          tone: 'secondary',
        },
        {
          label: 'Revisar una tienda',
          type: 'pick_store_menu',
          targetTopic: 'store_radiografia',
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildStoreRadiografia = (st) => {
    const sp = getStoreProjectionStats(st);
    const yoyTxt =
      st.salesLY > 0
        ? `• Frente a ${prevYear}: *${fmtPct(st.varSalesYoY, 1, true)}* (${fmtMillions(
            st.sales,
            1
          )} vs ${fmtMillions(st.salesLY, 1)}).`
        : `• Frente a ${prevYear}: sin base ${prevYear} cargada.`;

    const convTxt = st.hasSensor
      ? `Conv. *${st.conversion !== null ? fmtPct(st.conversion, 1) : '0.0%'}* (meta ${fmtPct(
          config.targetConversion,
          1
        )}) | `
      : '';

    const focoTxt = st.topLosingLever
      ? `▼ Donde más plata está dejando ir: *${st.topLosingLever.name}* (*${fmtMillions(
          st.topLosingLever.impact,
          2
        )}*).`
      : `✓ Todos los indicadores de esta tienda están en meta.`;

    return {
      title: `Radiografía · [${st.canal}] ${st.name}`,
      lines: [
        `• Venta (${dateRangeLabel}): *${fmtMillions(st.sales, 1)}* vs Ppto *${fmtMillions(
          st.ppto,
          1
        )}* (*${fmtPct(st.compliance, 1)}* | ${st.debt < 0 ? 'Deuda' : 'Colchón'} *${fmtMillions(
          st.debt,
          2,
          true
        )}*).`,
        `• Proyección al cierre del mes (por % cumpl.): *${fmtMillions(
          sp.projectedMonthTotal,
          1
        )}* (*${fmtPct(sp.projectedMonthComp, 1)}* del mes).`,
        yoyTxt,
        `• KPIs: ${convTxt}APF *${fmtDec(st.apf, 2)}* | PPF *${fmtCOP(st.ppf)}* | PPA *${fmtCOP(
          st.ppa
        )}*.`,
        focoTxt,
      ],
      actions: [
        {
          label: `Historia del mes · ${st.name}`,
          type: 'store_topic_selected',
          storeId: st.id,
          targetTopic: 'historia',
          tone: 'primary',
        },
        {
          label: `Plan 360° para ${st.name}`,
          type: 'open_plan_menu',
          storeId: st.id,
          tone: 'secondary',
        },
        {
          label: '¿En cuántas facturas borra la deuda?',
          type: 'show_challenge',
          storeId: st.id,
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildStoreHubMsg = (st) => {
    const focoTxt = st.topLosingLever
      ? `su mayor oportunidad hoy está en *${st.topLosingLever.name}*`
      : `hoy va en meta en sus palancas`;
    return {
      title: `Tienda seleccionada · ${st.name}`,
      lines: [
        `Listo, ya tengo en pantalla a *${st.name}*: va al *${fmtPct(
          st.compliance,
          1
        )}* (${st.debt < 0 ? 'deuda' : 'colchón'} *${fmtMillions(
          st.debt,
          1,
          true
        )}*) y ${focoTxt}.`,
        `¿Qué hacemos con esta tienda?`,
      ],
      actions: [
        {
          label: 'Historia del mes (Día a día)',
          type: 'store_topic_selected',
          storeId: st.id,
          targetTopic: 'historia',
          tone: 'primary',
        },
        {
          label: 'Armar Plan 360° (Preguntas + Guion)',
          type: 'open_plan_menu',
          storeId: st.id,
          tone: 'secondary',
        },
        {
          label: 'Reto en X facturas para cumplir',
          type: 'show_challenge',
          storeId: st.id,
          tone: 'subtle',
        },
        {
          label: 'Proyección al cierre del mes',
          type: 'store_topic_selected',
          storeId: st.id,
          targetTopic: 'proyeccion',
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: false,
    };
  };

  const buildVentaPerdidaMsg = () => {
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
                  ? ` · Donde más deja ir: *${st.topLosingLever.name}* (${fmtMillions(
                      st.topLosingLever.impact,
                      2
                    )})`
                  : ''
              }`
          )
        : [`✓ Ninguna tienda registra pérdida neta en el rango.`];

    return {
      title: `¿Dónde estamos dejando ir la plata? (${dateRangeLabel})`,
      lines: [
        `• Impacto neto de palancas: *${fmtMillions(analytics.impactAllThree, 2, true)}*.`,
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
          : `✓ Todas las palancas están en meta.`,
        ``,
        `*Top 3 tiendas que más plata dejan ir por KPIs:*`,
        ...storeLines,
      ],
      actions: [
        {
          label: analytics.topLosingLever
            ? `Atacar ${analytics.topLosingLever.name} con Plan 360°`
            : 'Entrenar KPIs (Plan 360°)',
          type: analytics.topLosingLever ? 'start_coach' : 'preset',
          kpi: analytics.topLosingLever?.key,
          presetId: 'plan_accion',
          storeId: null,
          tone: 'primary',
        },
        {
          label: 'Ver una tienda puntual',
          type: 'pick_store_menu',
          targetTopic: 'store_hub',
          tone: 'secondary',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildRankingMsg = () => {
    const withPpto = analytics.storesList.filter((st) => st.ppto > 0);
    const best3 = [...withPpto].sort((a, b) => b.compliance - a.compliance).slice(0, 3);
    const bestIds = new Set(best3.map((s) => s.id));
    const worstPool =
      withPpto.length > 3 ? withPpto.filter((s) => !bestIds.has(s.id)) : withPpto;
    const worst3 = [...worstPool].sort((a, b) => a.compliance - b.compliance).slice(0, 3);

    return {
      title: `Top 3 Mejores vs. Tiendas para Apretar (${dateRangeLabel})`,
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
        `*Top 3 Tiendas para Apretar Hoy (Menor Cumplimiento):*`,
        ...(worst3.length > 0
          ? worst3.map(
              (st) =>
                `▼ *${st.name}*: *${fmtPct(st.compliance, 1)}* · Deuda *${fmtMillions(
                  st.debt,
                  1,
                  true
                )}*${
                  st.topLosingLever ? ` · Apretar en: *${st.topLosingLever.name}*` : ''
                }`
            )
          : ['• Sin tiendas rezagadas.']),
      ],
      actions: worst3.map((st) => ({
        label: `Historia · ${st.name}`,
        type: 'store_topic_selected',
        storeId: st.id,
        targetTopic: 'historia',
        tone: 'secondary',
      })),
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildYoYMsg = () => {
    if (analytics.lySalesCutoff <= 0) {
      return {
        title: `Variación vs ${prevYear}`,
        lines: [
          `No hay ventas de *${prevYear}* cargadas para *${activeScopeLabel}* en el rango ${dateRangeLabel}.`,
          `▪ Puedes subir la base ${prevYear} en un clic desde *Cargue Masivo (Excel)*.`,
        ],
        onlyWhenLatest: false,
        copyable: false,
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

    let driverMsg = 'comportamiento balanceado entre volumen de facturas y ticket promedio.';
    if (analytics.varSalesYoY < 0) {
      if (analytics.varTicketsYoY < analytics.varPPFYoY) {
        driverMsg = `estamos cayendo sobre todo en *volumen de facturas* (${fmtPct(
          analytics.varTicketsYoY,
          1,
          true
        )}): toca apretar *Conversión* (multicliente + Pivot ante el "no hay") y activar base de clientes frecuentes.`;
      } else {
        driverMsg = `estamos cayendo sobre todo en *ticket promedio PPF* (${fmtPct(
          analytics.varPPFYoY,
          1,
          true
        )}): toca apretar *venta Top-Down* (mostrar primero lo más costoso) y argumentos *CBV*.`;
      }
    } else if (analytics.varTicketsYoY > analytics.varPPFYoY) {
      driverMsg = `crecimiento jalado por *más facturas* (${fmtPct(
        analytics.varTicketsYoY,
        1,
        true
      )}).`;
    } else {
      driverMsg = `crecimiento jalado por *mejor ticket promedio PPF* (${fmtPct(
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
        `▪ Lectura directa: ${driverMsg}`,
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
      actions: [
        {
          label: 'Atacar con Plan 360°',
          type: 'preset',
          presetId: 'plan_accion',
          tone: 'primary',
        },
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildActivacionesMsg = () => {
    const { con, sin, deltas } = analytics.activationComparison;
    const actsOnly = analytics.eventSummary
      .filter((e) => e.isActivation && e.sales > 0)
      .sort((a, b) => b.compliance - a.compliance);

    return {
      title: `Activaciones vs. Días Base (${dateRangeLabel})`,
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
          ? `▪ Efecto de activar: *${fmtPct(
              deltas.ventaDiariaPct,
              1,
              true
            )}* en venta diaria promedio y *${
              deltas.compliancePts !== null
                ? `${deltas.compliancePts > 0 ? '+' : ''}${fmtDec(deltas.compliancePts, 1)} pp`
                : 'N/A'
            }* en cumplimiento.`
          : `▪ Necesitas días con y sin activación en el rango para comparar el efecto.`,
        ...(actsOnly.length > 0
          ? [
              `• Activación más fuerte del rango: *${actsOnly[0].event}* (*${fmtPct(
                actsOnly[0].compliance,
                1
              )}* · Venta ${fmtMillions(actsOnly[0].sales, 1)}).`,
            ]
          : []),
        `▪ Clave de piso (*Letra [R] SERVICE*): de nada sirve tener una gran activación si el equipo no la comunica desde los primeros segundos a cada cliente que entra.`,
      ],
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  const buildDiasSemanaMsg = () => {
    const valid = analytics.dayTypeSummary.filter((d) => d.ppto > 0);
    if (valid.length === 0) {
      return {
        title: `Rendimiento por Día de la Semana`,
        lines: [`No hay días con presupuesto en el rango ${dateRangeLabel}.`],
        onlyWhenLatest: false,
        copyable: false,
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
        `▼ Día con mayor deuda: *${worst.dayType}* (${worst.count} día(s)) -> *${fmtPct(
          worst.compliance,
          1
        )}* · ${worst.debt < 0 ? 'Deuda' : 'Colchón'} *${fmtMillions(
          worst.debt,
          2,
          true
        )}*.`,
        `▪ *Cómo jugarlos:* En los *${worst.dayType}* activar seguimiento a clientes frecuentes por WhatsApp y cuidar cada persona que entra; en los *${best.dayType}* asegurar *atención multicliente* y agilidad en probador y punto de pago.`,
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
      onlyWhenLatest: false,
      copyable: true,
    };
  };

  // ==========================================================================
  // ORQUESTADOR DE MENSAJES Y ACCIONES DENTRO DEL CHAT
  // ==========================================================================

  const pushExchange = (userText, aiMsg) => {
    const ts = Date.now();
    setMessages((prev) => [
      ...prev,
      ...(userText ? [{ id: `u_${ts}`, role: 'user', text: userText }] : []),
      { id: `a_${ts + 1}`, role: 'ai', ...aiMsg },
    ]);
  };

  const handleAction = (action) => {
    if (!action) return;

    if (action.type === 'preset') {
      handlePresetClick(action.presetId, action.label);
      return;
    }

    if (action.type === 'show_historia_global') {
      setCoachSession(null);
      pushExchange(action.label, buildHistoriaPromptOrResult('result', null));
      return;
    }

    if (action.type === 'open_plan_menu') {
      setCoachSession(null);
      pushExchange(action.label, buildPlanKpiMenuMsg(action.storeId || null));
      return;
    }

    if (action.type === 'start_coach') {
      const kpi = action.kpi || 'apf';
      const stId = action.storeId || null;
      setCoachSession({ kpi, storeId: stId, stepIndex: 0, answers: [] });
      pushExchange(action.label, buildCoachQuestionMsg(kpi, stId, 0));
      return;
    }

    if (action.type === 'coach_answer') {
      const cfg = KPI_COACH_CONFIG[action.kpi];
      const q = cfg.questions[action.stepIndex];
      const reaction = q.reactions[action.score];
      const prevAnswers =
        coachSession &&
        coachSession.kpi === action.kpi &&
        coachSession.storeId === action.storeId
          ? coachSession.answers.filter((a) => a.qId !== action.qId)
          : [];
      const nextAnswers = [...prevAnswers, { qId: action.qId, score: action.score }];
      const nextStep = action.stepIndex + 1;

      if (nextStep < cfg.questions.length) {
        setCoachSession({
          kpi: action.kpi,
          storeId: action.storeId,
          stepIndex: nextStep,
          answers: nextAnswers,
        });
        pushExchange(
          action.label,
          buildCoachQuestionMsg(action.kpi, action.storeId, nextStep, reaction)
        );
      } else {
        setCoachSession(null);
        pushExchange(
          action.label,
          buildCoachFinalPlanMsg(action.kpi, action.storeId, nextAnswers, reaction)
        );
      }
      return;
    }

    if (action.type === 'coach_finish_all') {
      const prevAnswers =
        coachSession && coachSession.kpi === action.kpi ? coachSession.answers : [];
      setCoachSession(null);
      pushExchange(
        action.label,
        buildCoachFinalPlanMsg(
          action.kpi,
          action.storeId,
          prevAnswers,
          'Perfecto, vamos directo al grano con tu Plan 360° completo.'
        )
      );
      return;
    }

    if (action.type === 'pick_store_menu') {
      setCoachSession(null);
      const introMap = {
        historia: '¿De cuál tienda quieres que te cuente la historia completa del mes?',
        proyeccion: '¿De cuál tienda quieres ver la proyección de cierre por % de cumplimiento?',
        challenge: '¿Para cuál tienda calculamos el reto de facturas para borrar la deuda?',
        store_radiografia: '¿De cuál tienda quieres sacar la radiografía completa?',
        store_hub: '¿Con qué tienda quieres trabajar hoy?',
      };
      pushExchange(
        action.label,
        buildStorePickerMsg(
          action.targetTopic || 'store_hub',
          introMap[action.targetTopic] || '¿Qué tienda revisamos?'
        )
      );
      return;
    }

    if (action.type === 'store_topic_selected') {
      setCoachSession(null);
      const st = analytics.allStoresMetrics.find((s) => s.id === action.storeId);
      if (!st) return;
      setSelectedStoreId(st.id);
      if (action.targetTopic === 'historia') {
        pushExchange(
          `Historia del mes · ${st.name}`,
          buildHistoriaPromptOrResult('result', st.id)
        );
      } else if (action.targetTopic === 'proyeccion') {
        pushExchange(
          `Proyección de ${st.name}`,
          buildProyeccionPromptOrResult('result', st.id)
        );
      } else if (action.targetTopic === 'challenge') {
        pushExchange(`Reto facturas · ${st.name}`, buildChallengeMsg(st.id));
      } else if (action.targetTopic === 'store_radiografia') {
        pushExchange(`Radiografía · ${st.name}`, buildStoreRadiografia(st));
      } else {
        pushExchange(`Revisar ${st.name}`, buildStoreHubMsg(st));
      }
      return;
    }

    if (action.type === 'show_proyeccion_global') {
      setCoachSession(null);
      pushExchange(action.label, buildProyeccionPromptOrResult('result', null));
      return;
    }

    if (action.type === 'show_diagnostico_global') {
      setCoachSession(null);
      pushExchange(action.label, buildDiagnosticoPromptOrResult('result', null));
      return;
    }

    if (action.type === 'show_challenge') {
      setCoachSession(null);
      pushExchange(action.label, buildChallengeMsg(action.storeId || null));
    }
  };

  const handlePresetClick = (presetId, labelOverride = null) => {
    setCoachSession(null);
    const label =
      labelOverride ||
      QUICK_PROMPTS.find((p) => p.id === presetId)?.label ||
      presetId;

    if (presetId === 'historia_mes') {
      pushExchange(
        label,
        buildHistoriaPromptOrResult(
          selectedStoreId ? 'result' : 'ask',
          selectedStoreId || null
        )
      );
    } else if (presetId === 'plan_accion') {
      pushExchange(label, buildPlanKpiMenuMsg(selectedStoreId || null));
    } else if (presetId === 'service_viaje') {
      pushExchange(label, buildServiceViajeMsg());
    } else if (presetId === 'proyeccion') {
      pushExchange(
        label,
        buildProyeccionPromptOrResult(
          selectedStoreId ? 'result' : 'ask',
          selectedStoreId || null
        )
      );
    } else if (presetId === 'diagnostico') {
      pushExchange(
        label,
        buildDiagnosticoPromptOrResult(
          selectedStoreId ? 'result' : 'ask',
          selectedStoreId || null
        )
      );
    } else if (presetId === 'venta_perdida') {
      pushExchange(label, buildVentaPerdidaMsg());
    } else if (presetId === 'ranking') {
      pushExchange(label, buildRankingMsg());
    } else if (presetId === 'yoy') {
      pushExchange(label, buildYoYMsg());
    } else if (presetId === 'activaciones') {
      pushExchange(label, buildActivacionesMsg());
    } else if (presetId === 'dias_semana') {
      pushExchange(label, buildDiasSemanaMsg());
    }
  };

  const handleFreeTextSubmit = (rawText) => {
    const clean = String(rawText || '').trim();
    if (!clean) return;
    setInputText('');

    const q = normalizeQuery(clean);

    // 1. Detectar tienda mencionada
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
      setSelectedStoreId(matchedStore.id);
      if (/(histor|paso|pasado|cuento|pelicula|avance|que ha pasado)/.test(q)) {
        pushExchange(clean, buildHistoriaPromptOrResult('result', matchedStore.id));
        return;
      }
      if (/(proyec|cierre)/.test(q)) {
        pushExchange(clean, buildProyeccionPromptOrResult('result', matchedStore.id));
        return;
      }
      if (/(factura|reto|cuantas)/.test(q)) {
        pushExchange(clean, buildChallengeMsg(matchedStore.id));
        return;
      }
      if (/(apf)/.test(q)) {
        setCoachSession({ kpi: 'apf', storeId: matchedStore.id, stepIndex: 0, answers: [] });
        pushExchange(clean, buildCoachQuestionMsg('apf', matchedStore.id, 0));
        return;
      }
      if (/(ppf|ticket|costos)/.test(q)) {
        setCoachSession({ kpi: 'ppf', storeId: matchedStore.id, stepIndex: 0, answers: [] });
        pushExchange(clean, buildCoachQuestionMsg('ppf', matchedStore.id, 0));
        return;
      }
      if (/(conver|multicliente)/.test(q)) {
        setCoachSession({ kpi: 'conv', storeId: matchedStore.id, stepIndex: 0, answers: [] });
        pushExchange(clean, buildCoachQuestionMsg('conv', matchedStore.id, 0));
        return;
      }
      pushExchange(clean, buildStoreHubMsg(matchedStore));
      return;
    }

    // 2. Historia del mes
    if (/(histor|pasado|que paso|cuento|pelicula|avance|lo que viene)/.test(q)) {
      pushExchange(
        clean,
        buildHistoriaPromptOrResult(selectedStoreId ? 'result' : 'ask', selectedStoreId || null)
      );
      return;
    }

    // 3. Intenciones específicas de KPI coach
    if (/(apf|unidades|mas prendas|complemento)/.test(q)) {
      const stId = selectedStoreId || null;
      setCoachSession({ kpi: 'apf', storeId: stId, stepIndex: 0, answers: [] });
      pushExchange(clean, buildCoachQuestionMsg('apf', stId, 0));
      return;
    }
    if (/(ppf|ticket|costoso|caro|cbv)/.test(q)) {
      const stId = selectedStoreId || null;
      setCoachSession({ kpi: 'ppf', storeId: stId, stepIndex: 0, answers: [] });
      pushExchange(clean, buildCoachQuestionMsg('ppf', stId, 0));
      return;
    }
    if (/(conver|multicliente|no hay|probador)/.test(q)) {
      const stId = selectedStoreId || null;
      setCoachSession({ kpi: 'conv', storeId: stId, stepIndex: 0, answers: [] });
      pushExchange(clean, buildCoachQuestionMsg('conv', stId, 0));
      return;
    }

    // 4. Otras consultas analíticas
    if (/(factura|reto|cuantas)/.test(q)) {
      pushExchange(clean, buildChallengeMsg(selectedStoreId || null));
      return;
    }
    if (/(proyec|cierre|como cerramos|cuanto falta)/.test(q)) {
      pushExchange(clean, buildProyeccionPromptOrResult('ask', selectedStoreId || null));
      return;
    }
    if (/(service|minuto|protocolo|viaje|saludo)/.test(q)) {
      pushExchange(clean, buildServiceViajeMsg());
      return;
    }
    if (/(plan|accion|mejorar|como hago|estrateg)/.test(q)) {
      pushExchange(clean, buildPlanKpiMenuMsg(selectedStoreId || null));
      return;
    }
    if (/(perdid|plata|palanca|ppa|indicador)/.test(q)) {
      pushExchange(clean, buildVentaPerdidaMsg());
      return;
    }
    if (/(2025|ano pasado|anterior|yoy|crec|decrec|variacion)/.test(q)) {
      pushExchange(clean, buildYoYMsg());
      return;
    }
    if (/(activac|promo|evento|campana|base)/.test(q)) {
      pushExchange(clean, buildActivacionesMsg());
      return;
    }
    if (/(dia|semana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|festivo)/.test(q)) {
      pushExchange(clean, buildDiasSemanaMsg());
      return;
    }
    if (/(top|mejor|peor|apretar|rank|critic)/.test(q)) {
      pushExchange(clean, buildRankingMsg());
      return;
    }
    if (/(resumen|diagnost|como vamos|deuda|colchon|venta)/.test(q)) {
      pushExchange(clean, buildDiagnosticoPromptOrResult('ask', selectedStoreId || null));
      return;
    }

    pushExchange(clean, {
      title: '¿Por dónde quieres que arranquemos?',
      lines: [
        `Dime qué quieres revisar de *${activeScopeLabel}* (${dateRangeLabel}) o elige una ruta rápida aquí abajo:`,
      ],
      actions: [
        {
          label: 'Historia del mes',
          type: 'preset',
          presetId: 'historia_mes',
          tone: 'primary',
        },
        {
          label: 'Plan 360° (APF / PPF / Conv.)',
          type: 'preset',
          presetId: 'plan_accion',
          tone: 'secondary',
        },
        {
          label: 'Elegir una tienda',
          type: 'pick_store_menu',
          targetTopic: 'store_hub',
          tone: 'subtle',
        },
      ],
      onlyWhenLatest: false,
      copyable: false,
    });
  };

  const handleStoreDropdownChange = (newId) => {
    setSelectedStoreId(newId);
    if (!newId) return;
    const st = analytics.allStoresMetrics.find((s) => s.id === newId);
    if (st) {
      setCoachSession(null);
      pushExchange(`Quiero revisar ${st.name}`, buildStoreHubMsg(st));
    }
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
    const parts = String(line).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-extrabold text-slate-950">
            {part.slice(2, -2)}
          </strong>
        );
      }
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
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide truncate">
                  Coach Comercial IA · SERVICE 360°
                </h3>
                <span className="hidden sm:inline-block text-[9.5px] font-bold tracking-[0.18em] uppercase text-slate-400 border-l border-slate-700 pl-2">
                  BY FABIAN FLOREZ · QUEST
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {activeScopeLabel} · {dateRangeLabel} · {activationFilterLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCoachSession(null);
                setSelectedStoreId('');
                setMessages([]);
              }}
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

        {/* SELECTOR RÁPIDO DE TIENDA */}
        <div className="px-4 py-2 bg-teal-50/70 border-b border-teal-200 flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-teal-950 shrink-0">
            <Store className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>Enfocar tienda:</span>
          </div>
          <div className="flex items-center gap-2 flex-1">
            <select
              value={selectedStoreId}
              onChange={(e) => handleStoreDropdownChange(e.target.value)}
              className="flex-1 px-2.5 py-1.5 bg-white border border-teal-300 rounded-lg text-xs font-bold text-slate-950 focus:outline-none cursor-pointer"
            >
              <option value="">Vista global ({activeScopeLabel}) · o elige una tienda...</option>
              {analytics.allStoresMetrics.map((st) => (
                <option key={st.id} value={st.id}>
                  [{st.canal}] {st.name} · {fmtPct(st.compliance, 1)}
                  {st.topLosingLever ? ` · Apretar ${st.topLosingLever.name}` : ' · En meta'}
                </option>
              ))}
            </select>
            {selectedStoreId && (
              <button
                type="button"
                onClick={() => setSelectedStoreId('')}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-teal-300 text-teal-950 text-[11px] font-extrabold shrink-0 cursor-pointer"
              >
                Volver a global
              </button>
            )}
          </div>
        </div>

        {/* BOTONES DE PREGUNTAS PREDETERMINADAS */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePresetClick(item.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                  item.highlight
                    ? 'bg-[#0D9488] hover:bg-teal-700 text-white border-[#0D9488]'
                    : 'bg-white hover:bg-teal-50 text-slate-900 hover:text-teal-900 border-slate-300 hover:border-teal-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* ÁREA DE CONVERSACIÓN INTERACTIVA */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
          {messages.map((msg, msgIdx) => {
            const isLatest = msgIdx === messages.length - 1;
            const showActions =
              Array.isArray(msg.actions) &&
              msg.actions.length > 0 &&
              (!msg.onlyWhenLatest || isLatest);

            return msg.role === 'user' ? (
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
                <div className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl rounded-tl-sm p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                    <span className="text-xs font-extrabold uppercase text-[#0F172A]">
                      {msg.title}
                    </span>
                    {msg.copyable && (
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
                            <span>Copiar WA</span>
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

                  {showActions && (
                    <div className="pt-2 border-t border-slate-200/80 flex flex-wrap gap-1.5">
                      {msg.actions.map((act, aIdx) => (
                        <button
                          key={aIdx}
                          type="button"
                          onClick={() => handleAction(act)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer ${
                            act.tone === 'primary'
                              ? 'bg-[#0D9488] hover:bg-teal-700 text-white shadow-2xs'
                              : act.tone === 'secondary'
                              ? 'bg-[#0F172A] hover:bg-slate-800 text-white'
                              : 'bg-white hover:bg-teal-50 text-slate-900 border border-slate-300 hover:border-teal-400'
                          }`}
                        >
                          <span>{act.label}</span>
                          <ChevronRight className="w-3 h-3 opacity-80" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* BARRA DE ENTRADA + MARCA DE AGUA DISCRETA */}
        <div className="bg-slate-50 border-t border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleFreeTextSubmit(inputText);
            }}
            className="p-3 pb-2 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Escribe una tienda (ej. Arauca, Q155) o pregunta (ej. historia, APF, PPF, proyección)..."
              className="flex-1 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>
          <div className="pb-2 text-center text-[9.5px] font-bold tracking-[0.22em] uppercase text-slate-400 select-none">
            BY FABIAN FLOREZ · QUEST
          </div>
        </div>
      </div>
    </div>
  );
}
