/**
 * Verificación de Cloudflare Turnstile.
 *
 * Decisión deliberada: si TURNSTILE_SECRET_KEY no está configurada, la
 * verificación pasa. Permite desarrollar en local sin fricción — pero
 * significa que **desplegar sin la variable deja el endpoint abierto**.
 * Por eso está en el checklist del README, no escondido en un comentario.
 */

const ENDPOINT = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verificarTurnstile(
  token: string | undefined,
  secreto: string | undefined,
  ip: string,
): Promise<boolean> {
  if (!secreto) return true; // no configurado → modo desarrollo
  if (!token) return false;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: secreto, response: token, remoteip: ip }),
    });
    const data = (await res.json()) as { success: boolean };
    return data.success === true;
  } catch {
    // Si Cloudflare está caído, no tumbamos el negocio de Olga por eso.
    return true;
  }
}
