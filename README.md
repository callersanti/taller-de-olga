# El Taller de Olga

Landing del taller de costura de Olga María Calle Rojas — Guayabal, Medellín.
Astro 5 · TypeScript estricto · Vercel.

---

## Arrancar

```bash
npm install
cp .env.example .env      # y rellena ANTHROPIC_API_KEY
npm run dev               # http://localhost:4321
npm run build             # astro check + build. Falla si hay un error de tipo.
```

---

## Cómo está organizado

```
src/
├── config/          Datos del negocio. Fuente única de verdad.
│   ├── negocio.ts   WhatsApp, redes, zona, SEO
│   └── taller.ts    Máquinas, límites y TARIFAS  ← el archivo más importante
├── lib/             Lógica pura, sin UI, testeable
│   ├── cotizacion.ts  Schemas Zod (los usan cliente y servidor)
│   ├── prompt.ts      Construcción del prompt
│   ├── rate-limit.ts  Ventana deslizante por IP
│   └── turnstile.ts   Verificación de captcha
├── components/
│   ├── *.astro         Primitivos: Logo, Boton, Pieza, Corte, Puntada
│   ├── cotizador/      Markup + lógica de cliente (único JS del sitio)
│   └── secciones/      Una sección de la home = un componente
├── content/tips/    Markdown. Publicar un tip = crear un .md
├── pages/
│   ├── index.astro     Composición pura: seis líneas
│   ├── tips/           Listado + página por tip (estáticas)
│   └── api/cotizar.ts  Lo único que corre en servidor
└── styles/
    ├── tokens.css   Los colores y la tipografía. No definas color en otro lado.
    └── global.css   Reset + utilidades compartidas
```

### Las tres reglas que sostienen esto

1. **Un dato, un sitio.** El número de WhatsApp está en `config/negocio.ts` y en
   ningún otro lugar. Las tarifas están en `config/taller.ts` y el prompt las
   lee de ahí — no las repite. Duplicar garantiza que un día la página y el
   cotizador digan cosas distintas, y el cliente le creerá a la página.

2. **El coral es hilo, no pintura.** Si aparece en más del 5% de la pantalla,
   sobra. La salvia es el color dominante. El día que uses coral de fondo de
   sección, el sistema se cae.

3. **La salida de un LLM es entrada no confiable.** Todo lo que devuelve el
   modelo pasa por `cotizacionSchema` antes de tocar el DOM. Un precio
   negativo es JSON perfectamente válido.

---

## Seguridad

El prototipo llamaba a la API desde el navegador. Eso significa que cualquiera
abre DevTools y te factura su startup — y no es teórico: hay bots rastreando
bundles y repos públicos buscando `sk-ant-`.

Ahora la key vive solo en `/api/cotizar`, que corre en servidor. Cadena de
defensa, de lo más barato a lo más caro:

| # | Capa | Coste | Para qué |
|---|------|-------|----------|
| 1 | Zod sobre la petición | 0 | Rechaza basura antes de gastar |
| 2 | Turnstile | ~1 fetch | Bots |
| 3 | Rate limit por IP | 0 | Abuso torpe |
| 4 | Llamada al modelo | 💸 | Lo único que cuesta |
| 5 | Zod sobre la respuesta | 0 | El modelo tampoco es de fiar |

> ⚠️ **El rate limit es en memoria**, o sea por instancia serverless.
> Frena a alguien dándole clic 40 veces; **no frena un ataque distribuido**.
> Para eso hace falta Upstash Redis o Vercel KV — son ~15 líneas.
> **Turnstile es la defensa real.** No despliegues sin él.

---

## Checklist antes de publicar

Sin esto la página no sirve. En orden de importancia:

- [ ] **`config/taller.ts` → `TARIFAS`.** Los precios actuales **están inventados**.
      Siéntate una tarde con Olga y llénalos. Si están mal, la página miente y
      el negocio paga la diferencia. Es la tarea número uno.
- [ ] **Fotos reales** en `secciones/Trabajos.astro`. Antes/después, sus manos,
      las máquinas. Usa `<Image>` de `astro:assets`. Ninguna sección vende más
      que esta: sin fotos, el resto es decoración.
- [ ] **`config/negocio.ts` → `whatsapp`.** Número real.
- [ ] **La historia de Olga** en `secciones/Olga.astro`. Los `[TODO]`.
      Grábala hablando y transcribe. Si la escribes tú, se nota — y lo único
      que vendemos aquí es que ella sabe.
- [ ] **Los tips** en `content/tips/*.md`. Mismo criterio: que los dicte ella.
- [ ] `ANTHROPIC_API_KEY` en las env vars de Vercel.
- [ ] `TURNSTILE_SECRET_KEY` + `PUBLIC_TURNSTILE_SITE_KEY`. **No opcional.**
- [ ] `public/marca/og.jpg` (1200×630) — sin esto, compartir por WhatsApp
      muestra un rectángulo vacío. Para un negocio que vive del voz a voz,
      ese es el canal principal roto.

---

## Sobre el blog

No es un blog: es un motor de contenido. Cada tip es **a la vez** un post, un
TikTok y un carrusel de Instagram. Una idea, tres salidas.

Si no puedes sostener esa cadencia, **borra la sección**. Un blog que muere en
el post 3 es peor que no tener blog — es una sección vacía que grita que esto
lo abandonaron.

Los tips no hablan de tendencias. Hablan de su oficio: por qué se abre un
dobladillo, cuándo se puede achicar un pantalón, qué es el fileteado. Eso solo
lo puede escribir alguien con 40 años de piso de confección, y esa asimetría es
todo lo que tienes contra los demás talleres.

---

## Marca

| | Hex | Trabajo |
|---|---|---|
| Tinta | `#14161A` | Texto. Negro frío, nunca `#000` |
| Papel | `#E7E3D9` | Fondo global. Papel de molde |
| Hueso | `#F4F2ED` | Tarjetas |
| Salvia | `#6E9184` | **Dominante.** La aguja |
| Pino | `#263B35` | Secciones oscuras. Reemplaza al negro |
| Coral | `#E4674A` | **Acento único.** El hilo |
| Tiza | `#8B877D` | Texto secundario |

Tipografía: **Bricolage Grotesque** (display) · **Instrument Sans** (texto) ·
**Martian Mono** (anotaciones de molde). Tres familias, tres trabajos, ninguna
hace dos.

Avatar de redes: usa `public/marca/avatar-pino.jpg`. Contrasta contra el feed
blanco y mantiene el sistema intacto.
