import type { Cotizacion, ErrorCotizacion } from '@/lib/cotizacion';

/**
 * CLIENTE DEL COTIZADOR
 * ---------------------------------------------------------------------------
 * Este es el único JavaScript que se envía al navegador en toda la página.
 * Todo lo demás es HTML estático — por eso la página abre en menos de un
 * segundo en 4G, que es la condición real del cliente de Olga, no una métrica
 * de vanidad.
 *
 * Importa los tipos de `@/lib/cotizacion`, los mismos que valida el endpoint.
 * Si el contrato cambia, el build rompe aquí en vez de romper en producción.
 */

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const TIPOS_OK = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
type TipoImagen = (typeof TIPOS_OK)[number];

interface Adjunto {
  mediaType: TipoImagen;
  data: string; // base64 sin el prefijo data:
  url: string;  // data URL para la vista previa
}

/** Estado del componente. Explícito y en un solo sitio, no repartido por el DOM. */
interface Estado {
  adjunto: Adjunto | null;
  cargando: boolean;
}

export interface Refs {
  drop: HTMLElement;
  file: HTMLInputElement;
  prev: HTMLElement;
  prevImg: HTMLImageElement;
  quitar: HTMLButtonElement;
  desc: HTMLTextAreaElement;
  go: HTMLButtonElement;
  res: HTMLElement;
  turnstile?: HTMLElement;
}

/** Escapa antes de tocar innerHTML. La respuesta del modelo es texto ajeno. */
function esc(s: string): string {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

const pesos = (n: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(n);

function linkWa(numero: string, mensaje: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export function iniciarCotizador(refs: Refs, whatsapp: string): void {
  const estado: Estado = { adjunto: null, cargando: false };

  // ── Carga de imagen ─────────────────────────────────────────────────
  const abrirSelector = () => refs.file.click();

  refs.drop.addEventListener('click', abrirSelector);
  refs.drop.addEventListener('keydown', (e: KeyboardEvent) => {
    // La zona es un div con role=button: hay que replicar a mano el
    // comportamiento que un <button> nativo trae gratis.
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      abrirSelector();
    }
  });

  for (const ev of ['dragover', 'dragenter'] as const) {
    refs.drop.addEventListener(ev, (e) => {
      e.preventDefault();
      refs.drop.classList.add('on');
    });
  }
  for (const ev of ['dragleave', 'drop'] as const) {
    refs.drop.addEventListener(ev, (e) => {
      e.preventDefault();
      refs.drop.classList.remove('on');
    });
  }
  refs.drop.addEventListener('drop', (e: DragEvent) => {
    const f = e.dataTransfer?.files[0];
    if (f) void cargar(f);
  });

  refs.file.addEventListener('change', () => {
    const f = refs.file.files?.[0];
    if (f) void cargar(f);
  });

  refs.quitar.addEventListener('click', () => {
    estado.adjunto = null;
    refs.prev.hidden = true;
    refs.drop.hidden = false;
    refs.file.value = '';
  });

  async function cargar(archivo: File): Promise<void> {
    // Validar en el cliente es cortesía (feedback instantáneo), no seguridad.
    // El servidor vuelve a validar porque esto se salta con dos líneas.
    if (!TIPOS_OK.includes(archivo.type as TipoImagen)) {
      mostrarAviso('Ese archivo no es una imagen. Sube una foto (JPG o PNG).');
      return;
    }
    if (archivo.size > MAX_BYTES) {
      mostrarAviso('La foto pesa más de 5 MB. Tómala de nuevo con menos calidad.');
      return;
    }

    const url = await leerComoDataURL(archivo);
    estado.adjunto = {
      mediaType: archivo.type as TipoImagen,
      data: url.split(',')[1] ?? '',
      url,
    };
    refs.prevImg.src = url;
    refs.prev.hidden = false;
    refs.drop.hidden = true;
  }

  function leerComoDataURL(f: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('No se pudo leer el archivo'));
      r.readAsDataURL(f);
    });
  }

  // ── Cotizar ─────────────────────────────────────────────────────────
  refs.go.addEventListener('click', () => void cotizar());

  async function cotizar(): Promise<void> {
    if (estado.cargando) return;

    const descripcion = refs.desc.value.trim();
    if (!descripcion && !estado.adjunto) {
      refs.desc.focus();
      return;
    }

    cargando(true);

    // Turnstile inyecta un input oculto con el token dentro de su contenedor.
    const token = refs.turnstile
      ?.querySelector<HTMLInputElement>('[name="cf-turnstile-response"]')
      ?.value;

    try {
      const r = await fetch('/api/cotizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          descripcion,
          imagen: estado.adjunto
            ? { mediaType: estado.adjunto.mediaType, data: estado.adjunto.data }
            : null,
          turnstileToken: token,
        }),
      });

      const datos = (await r.json()) as Cotizacion | ErrorCotizacion;

      if (!r.ok) {
        mostrarAviso((datos as ErrorCotizacion).error);
        return;
      }
      pintar(datos as Cotizacion);
    } catch {
      // Red caída, DNS, avión. No es culpa del usuario: dale la salida manual.
      mostrarAviso('No hay conexión con el taller. Escríbele a Olga directo.');
    } finally {
      cargando(false);
    }
  }

  function cargando(v: boolean): void {
    estado.cargando = v;
    refs.go.disabled = v;
    refs.go.innerHTML = v
      ? '<span class="spin" aria-hidden="true"></span> Mirando…'
      : 'Cotizar';
    refs.go.setAttribute('aria-busy', String(v));
  }

  // ── Render del resultado ────────────────────────────────────────────
  function mostrarAviso(mensaje: string): void {
    refs.res.hidden = false;
    refs.res.innerHTML = `
      <h3>No se pudo cotizar</h3>
      <p class="res__p">${esc(mensaje)}</p>
      <a class="btn btn--coral btn--ancho" style="margin-top:14px"
         href="${linkWa(whatsapp, 'Hola Olga! Quiero cotizar un trabajo.')}"
         target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>`;
    anunciar();
  }

  function pintar(c: Cotizacion): void {
    refs.res.hidden = false;
    refs.res.innerHTML = c.viable ? plantillaViable(c) : plantillaNoViable(c);
    anunciar();
  }

  function plantillaNoViable(c: Extract<Cotizacion, { viable: false }>): string {
    return `
      <div class="res__head">
        <h3>${esc(c.titulo)}</h3>
        <span class="res__tag res__tag--no">No se hace aquí</span>
      </div>
      <p class="res__p">${esc(c.motivo)}</p>
      ${c.alternativa ? `<p class="res__p"><strong>Sí se puede:</strong> ${esc(c.alternativa)}</p>` : ''}
      <a class="btn btn--linea btn--ancho" style="margin-top:18px"
         href="${linkWa(whatsapp, c.resumen_whatsapp)}"
         target="_blank" rel="noopener noreferrer">Preguntarle igual a Olga</a>`;
  }

  function plantillaViable(c: Extract<Cotizacion, { viable: true }>): string {
    const lista = (items: string[]) =>
      items.map((i) => `<li>${esc(i)}</li>`).join('');

    return `
      <div class="res__head">
        <div>
          <h3>${esc(c.titulo)}</h3>
          <p class="anota">${c.maquinas.map(esc).join(' · ')}</p>
        </div>
        <span class="res__tag">${esc(c.tipo)}</span>
      </div>

      <p class="res__precio">${pesos(c.precio_min)} – ${pesos(c.precio_max)}</p>
      <p class="anota">Estimado · Olga confirma el precio final</p>

      <div class="res__grid">
        <div class="res__cell"><span class="k">Tiempo</span><span class="v">${esc(c.tiempo)}</span></div>
        <div class="res__cell"><span class="k">Complejidad</span><span class="v">${esc(c.complejidad)}</span></div>
        <div class="res__cell"><span class="k">Tipo</span><span class="v">${esc(c.tipo)}</span></div>
      </div>

      ${c.notas.length ? `<p class="anota res__label">Lo que implica</p><ul>${lista(c.notas)}</ul>` : ''}
      ${c.preguntas.length ? `<p class="anota res__label">Olga necesita saber</p><ul>${lista(c.preguntas)}</ul>` : ''}

      <a class="btn btn--coral btn--ancho" style="margin-top:20px"
         href="${linkWa(whatsapp, c.resumen_whatsapp)}"
         target="_blank" rel="noopener noreferrer">Enviarle esto a Olga por WhatsApp</a>
      <p class="anota res__nota">El mensaje ya va escrito. Solo dale enviar.</p>`;
  }

  /** El resultado aparece fuera del viewport en móvil si no lo traemos. */
  function anunciar(): void {
    refs.res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}
