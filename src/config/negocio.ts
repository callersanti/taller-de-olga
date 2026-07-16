/**
 * FUENTE ÚNICA DE VERDAD DEL NEGOCIO
 * ---------------------------------------------------------------------------
 * Ningún dato de este archivo se repite en el markup. Si el número de WhatsApp
 * cambia, se cambia aquí y en ningún otro lado. La razón no es elegancia: es
 * que Olga no va a editar HTML, y tú no vas a acordarte de los seis sitios
 * donde estaba escrito el número.
 *
 * EDITAR: todo lo marcado con TODO antes de publicar.
 */

export const NEGOCIO = {
  nombre: 'El Taller de Olga',
  costurera: 'Olga María Calle Rojas',
  aniosOficio: 40,

  /** TODO: número real. Formato E.164 sin '+': 57 + celular. */
  whatsapp: '573000000000',

  /**
   * Guayabal, no la dirección. Decisión de seguridad tomada a propósito:
   * la dirección exacta se pasa por WhatsApp una vez hay cita confirmada.
   */
  zona: 'Guayabal, Medellín',
  atencion: 'Con cita previa',
  pagos: ['Nequi', 'Bancolombia', 'Efectivo'] as const,

  tiempos: {
    arreglos: '2 a 4 días',
    aLaMedida: '1 a 3 semanas',
  },

  redes: {
    instagram: 'https://instagram.com/tallerdeolga',
    tiktok: 'https://tiktok.com/@tallerdeolga',
    facebook: 'https://facebook.com/tallerdeolga',
    handle: '@tallerdeolga',
  },

  seo: {
    titulo: 'El Taller de Olga — Costura a la medida en Medellín',
    descripcion:
      'Arreglos, prendas a la medida y piezas propias en Guayabal, Medellín. ' +
      '40 años de oficio. Cotiza con una foto.',
    locale: 'es_CO',
  },
} as const;

/**
 * Construye un enlace de WhatsApp con el mensaje ya escrito.
 * El objetivo del cotizador es que el cliente no tenga que redactar nada:
 * cada mensaje que le ahorramos a Olga es un pedido que no se cae.
 */
export function linkWhatsApp(mensaje: string): string {
  return `https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent(mensaje)}`;
}

/** Formato de peso colombiano. Sin decimales: nadie cotiza costura en centavos. */
export function pesos(valor: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor);
}
