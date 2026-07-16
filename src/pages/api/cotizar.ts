import type { APIRoute } from 'astro';
import Anthropic from '@anthropic-ai/sdk';

import { cotizacionSchema, peticionSchema, type ErrorCotizacion } from '@/lib/cotizacion';
import { construirPeticion, construirSystem } from '@/lib/prompt';
import { ipDe, verificarLimite } from '@/lib/rate-limit';
import { verificarTurnstile } from '@/lib/turnstile';

/**
 * POST /api/cotizar
 * ---------------------------------------------------------------------------
 * ESTA ES LA RAZÓN DE SER DEL BACKEND.
 *
 * En el prototipo, la llamada a la API salía del navegador. Eso significa que
 * cualquiera abre DevTools, copia la key y te factura su startup. No es un
 * riesgo teórico: los bots rastrean repos y bundles buscando `sk-ant-`.
 *
 * Aquí la key vive solo en el servidor y el navegador nunca la ve.
 *
 * Cadena de defensa, de la más barata a la más cara:
 *   1. Validación de forma (Zod)   → rechaza basura sin gastar nada
 *   2. Turnstile                   → rechaza bots, una llamada HTTP
 *   3. Rate limit por IP           → rechaza abuso torpe, en memoria
 *   4. Llamada al modelo           → lo único que cuesta plata
 *   5. Validación de la respuesta  → el modelo tampoco es de fiar
 */

// Fuerza render bajo demanda: el resto del sitio es estático, esto no.
export const prerender = false;

/**
 * El SDK no exporta un alias para "un bloque de contenido", así que lo
 * derivamos del propio tipo MessageParam. Ventaja sobre escribir la unión a
 * mano: si el SDK añade un tipo de bloque, esto lo hereda sin tocar nada.
 */
type BloqueContenido = Extract<Anthropic.MessageParam['content'], unknown[]>[number];

const MODELO = 'claude-sonnet-4-6';
const MAX_TOKENS = 1000;

/** Helper para respuestas de error consistentes y tipadas. */
function fallo(codigo: ErrorCotizacion['codigo'], error: string, status: number): Response {
  return new Response(JSON.stringify({ codigo, error } satisfies ErrorCotizacion), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const ip = ipDe(request);

  // ── 1 · Forma de la petición ──────────────────────────────────────────
  // Falla aquí es falla gratis. Todo lo que se rechace ahora no cuesta tokens.
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return fallo('peticion_invalida', 'El cuerpo no es JSON válido.', 400);
  }

  const peticion = peticionSchema.safeParse(cuerpo);
  if (!peticion.success) {
    return fallo('peticion_invalida', 'Escribe qué necesitas o sube una foto.', 400);
  }
  const { descripcion, imagen, turnstileToken } = peticion.data;

  // ── 2 · Captcha ───────────────────────────────────────────────────────
  const humano = await verificarTurnstile(
    turnstileToken,
    import.meta.env.TURNSTILE_SECRET_KEY,
    ip,
  );
  if (!humano) {
    return fallo('captcha', 'No pudimos verificar que eres una persona.', 403);
  }

  // ── 3 · Rate limit ────────────────────────────────────────────────────
  const limite = verificarLimite(ip);
  if (!limite.permitido) {
    return new Response(
      JSON.stringify({
        codigo: 'limite',
        error: 'Muchas cotizaciones seguidas. Escríbele a Olga directo por WhatsApp.',
      } satisfies ErrorCotizacion),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(limite.reiniciaEn),
        },
      },
    );
  }

  // ── 4 · El modelo ─────────────────────────────────────────────────────
  const apiKey = import.meta.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    // Falta de configuración, no del usuario. Se loguea; no se le echa la culpa.
    console.error('[cotizar] ANTHROPIC_API_KEY no está configurada');
    return fallo('interno', 'El cotizador no está disponible en este momento.', 503);
  }

  const anthropic = new Anthropic({ apiKey });

  // Bloques de contenido: la imagen primero. Claude lee mejor cuando el
  // contexto visual precede a la instrucción que lo interpreta.
  const contenido: BloqueContenido[] = [];
  if (imagen) {
    contenido.push({
      type: 'image',
      source: { type: 'base64', media_type: imagen.mediaType, data: imagen.data },
    });
  }
  contenido.push({ type: 'text', text: construirPeticion(descripcion, imagen !== null) });

  let crudo: string;
  try {
    const respuesta = await anthropic.messages.create({
      model: MODELO,
      max_tokens: MAX_TOKENS,
      // Lo estable va en `system` → se cachea y baja el coste por llamada.
      system: construirSystem(),
      messages: [{ role: 'user', content: contenido }],
    });

    // La respuesta es una lista de bloques, no un string. Se filtra por tipo
    // en vez de asumir posición: `content[0]` es una bomba de tiempo.
    crudo = respuesta.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
  } catch (err) {
    console.error('[cotizar] fallo en la API:', err);
    return fallo('modelo', 'No pudimos cotizar ahora. Escríbele a Olga directo.', 502);
  }

  // ── 5 · La respuesta del modelo tampoco es de fiar ────────────────────
  // A veces envuelve el JSON en ```json pese a que se le pidió que no.
  const limpio = crudo.replace(/```json\s*|```/g, '').trim();

  let json: unknown;
  try {
    json = JSON.parse(limpio);
  } catch {
    console.error('[cotizar] JSON inválido del modelo:', limpio.slice(0, 300));
    return fallo('modelo', 'No entendimos bien la cotización. Intenta de nuevo.', 502);
  }

  const cotizacion = cotizacionSchema.safeParse(json);
  if (!cotizacion.success) {
    // JSON válido pero fuera de contrato: precio negativo, rango invertido,
    // una máquina que Olga no tiene. Nunca llega al DOM.
    console.error('[cotizar] fuera de contrato:', cotizacion.error.issues);
    return fallo('modelo', 'La cotización salió incompleta. Intenta de nuevo.', 502);
  }

  return new Response(JSON.stringify(cotizacion.data), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-RateLimit-Remaining': String(limite.restantes),
    },
  });
};

/** Cualquier otro método es un error de integración, no una página. */
export const ALL: APIRoute = () =>
  new Response(JSON.stringify({ codigo: 'peticion_invalida', error: 'Usa POST.' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json', Allow: 'POST' },
  });
