/**
 * RATE LIMIT — ventana deslizante en memoria
 * ---------------------------------------------------------------------------
 * ⚠ LIMITACIÓN REAL, LÉELA: esto vive en la memoria de UNA instancia
 *   serverless. Vercel levanta varias en paralelo y las recicla, así que el
 *   límite efectivo es "más o menos N por instancia", no N globales.
 *
 *   Sirve para frenar el abuso torpe (alguien dándole clic 40 veces).
 *   NO sirve contra un ataque distribuido. Para eso hace falta un store
 *   compartido — Upstash Redis o Vercel KV — y son ~15 líneas.
 *
 *   Mientras tanto, la defensa de verdad es Turnstile. Este módulo es el
 *   cinturón; el captcha son los tirantes.
 */

interface Ventana {
  conteo: number;
  reinicia: number;
}

const LIMITE = 8;                    // cotizaciones
const VENTANA_MS = 10 * 60 * 1000;   // por IP cada 10 minutos
const MAX_ENTRADAS = 5_000;          // techo duro: un Map sin poda es un leak

const visitas = new Map<string, Ventana>();

/** Elimina ventanas expiradas. O(n), pero n está acotado por MAX_ENTRADAS. */
function podar(ahora: number): void {
  for (const [ip, v] of visitas) {
    if (v.reinicia <= ahora) visitas.delete(ip);
  }
}

export interface ResultadoLimite {
  permitido: boolean;
  restantes: number;
  reiniciaEn: number; // segundos
}

export function verificarLimite(ip: string): ResultadoLimite {
  const ahora = Date.now();

  if (visitas.size > MAX_ENTRADAS) podar(ahora);

  const actual = visitas.get(ip);

  // Sin ventana o ya expiró → arranca una nueva.
  if (!actual || actual.reinicia <= ahora) {
    visitas.set(ip, { conteo: 1, reinicia: ahora + VENTANA_MS });
    return { permitido: true, restantes: LIMITE - 1, reiniciaEn: VENTANA_MS / 1000 };
  }

  const reiniciaEn = Math.ceil((actual.reinicia - ahora) / 1000);

  if (actual.conteo >= LIMITE) {
    return { permitido: false, restantes: 0, reiniciaEn };
  }

  actual.conteo += 1;
  return { permitido: true, restantes: LIMITE - actual.conteo, reiniciaEn };
}

/**
 * Extrae la IP del cliente. En Vercel, `x-forwarded-for` es una lista y la
 * primera entrada es la real; las demás son proxies intermedios.
 */
export function ipDe(request: Request, fallback = "desconocida"): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() ?? fallback;
  return request.headers.get("x-real-ip") ?? fallback;
}
