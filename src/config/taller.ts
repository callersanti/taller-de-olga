/**
 * CAPACIDAD Y TARIFAS DEL TALLER
 * ---------------------------------------------------------------------------
 * Este archivo es el que hace honesto al cotizador. El modelo no "sabe" qué
 * puede hacer Olga: se lo decimos aquí. Si algo falta en esta lista, el
 * cotizador lo va a inventar — y quien paga el invento es ella cuando le
 * llega a la puerta una prenda que no puede coser.
 *
 * Está separado de negocio.ts a propósito: esto cambia cuando cambia el
 * taller (una máquina nueva, una tarifa nueva), no cuando cambia el marketing.
 */

export const MAQUINAS = [
  {
    id: 'plana',
    nombre: 'Plana',
    resumen: 'Puntada recta.',
    detalle:
      'Une piezas, hace costuras estructurales y pespuntes. Es el esqueleto de todo.',
  },
  {
    id: 'fileteadora',
    nombre: 'Fileteadora',
    resumen: 'Overlock.',
    detalle:
      'Sella el borde para que la tela no se deshilache. Es lo que separa una ' +
      'prenda de un remiendo.',
  },
  {
    id: 'recubridora',
    nombre: 'Recubridora',
    resumen: 'Cover stitch.',
    detalle:
      'Dobladillos elásticos en camisetas y ropa deportiva sin que la puntada ' +
      'reviente al estirar.',
  },
] as const;

export type MaquinaId = (typeof MAQUINAS)[number]['id'];

/**
 * Los límites reales. Con plana + fileteadora + recubridora hay cosas que
 * simplemente NO salen, y decirlo antes de recibir el trabajo es la diferencia
 * entre un taller serio y uno que improvisa.
 */
export const LIMITES = [
  {
    que: 'Ropa interior y lencería',
    porque: 'Decisión del taller, no limitación técnica. Olga no lo hace.',
    publico: true,
  },
  {
    que: 'Bordado a máquina',
    porque: 'No hay bordadora.',
    publico: true,
  },
  {
    que: 'Ojales y botones automáticos',
    porque:
      'No hay ojaladora ni botonadora. Se hacen a mano o se tercerizan, con ' +
      'sobrecosto y tiempo extra.',
    publico: true,
  },
  {
    que: 'Cuero grueso, talabartería y lona pesada',
    porque: 'La plana no tiene triple arrastre.',
    publico: true,
  },
  {
    que: 'Producción masiva (más de 50 unidades por lote)',
    porque: 'Es un taller de una persona.',
    publico: false,
  },
  {
    que: 'Tejido de punto industrial',
    porque: 'Requiere máquina rectilínea.',
    publico: false,
  },
] as const;

/**
 * TARIFAS — TODO CRÍTICO
 * ---------------------------------------------------------------------------
 * ⚠ ESTOS NÚMEROS SON INVENTADOS. Siéntate con Olga una tarde y llénalos con
 *   sus precios reales. Es el dato más importante del proyecto: si están mal,
 *   la página miente y el negocio paga la diferencia.
 *
 * Son RANGOS a propósito. Un taller a la medida que promete precio cerrado
 * sin ver la prenda está mintiendo o va a perder plata.
 */
export interface Tarifa {
  readonly trabajo: string;
  readonly min: number;
  readonly max: number;
  readonly nota?: string;
}

export const TARIFAS: Readonly<Record<string, readonly Tarifa[]>> = {
  Arreglos: [
    { trabajo: 'Dobladillo pantalón de tela', min: 12_000, max: 18_000 },
    { trabajo: 'Dobladillo jean con puntada original', min: 18_000, max: 25_000 },
    { trabajo: 'Dobladillo camiseta', min: 12_000, max: 18_000, nota: 'Recubridora' },
    { trabajo: 'Cambio de cierre pantalón o falda', min: 22_000, max: 32_000 },
    { trabajo: 'Cambio de cierre chaqueta', min: 35_000, max: 60_000 },
    { trabajo: 'Entallar camisa o blusa', min: 25_000, max: 40_000 },
    { trabajo: 'Achicar cintura pantalón', min: 20_000, max: 35_000 },
    { trabajo: 'Cambio de forro chaqueta', min: 60_000, max: 110_000 },
  ],
  'A la medida': [
    { trabajo: 'Camisa', min: 90_000, max: 160_000, nota: 'Sin tela' },
    { trabajo: 'Blusa', min: 80_000, max: 150_000, nota: 'Sin tela' },
    { trabajo: 'Pantalón de tela', min: 110_000, max: 190_000, nota: 'Sin tela' },
  ],
  'Piezas propias': [
    { trabajo: 'Cojín 45x45', min: 35_000, max: 60_000, nota: 'Con tela básica' },
    { trabajo: 'Bolso de tela', min: 45_000, max: 90_000, nota: 'Con tela básica' },
    { trabajo: 'Delantal', min: 40_000, max: 65_000, nota: 'Con tela básica' },
  ],
};

/** Serializa las tarifas para inyectarlas en el prompt sin duplicar los datos. */
export function tarifasComoTexto(): string {
  return Object.entries(TARIFAS)
    .map(([categoria, items]) => {
      const filas = items
        .map(
          (t) =>
            `- ${t.trabajo}: ${t.min.toLocaleString('es-CO')} - ` +
            `${t.max.toLocaleString('es-CO')} COP` +
            (t.nota ? ` (${t.nota})` : ''),
        )
        .join('\n');
      return `${categoria.toUpperCase()}\n${filas}`;
    })
    .join('\n\n');
}

/** Serializa la capacidad para el prompt. Mismo motivo: una sola fuente. */
export function capacidadComoTexto(): string {
  const maquinas = MAQUINAS.map((m) => `- ${m.nombre}: ${m.detalle}`).join('\n');
  const limites = LIMITES.map((l) => `- ${l.que} → ${l.porque}`).join('\n');
  return `MÁQUINAS DISPONIBLES:\n${maquinas}\n\nNO SE HACE:\n${limites}`;
}
