import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";

// El sitio es estático salvo /api/cotizar, que se marca con
// `export const prerender = false` y sale como función serverless.
// Así el hosting cuesta ~0 y el TTFB se mantiene bajo en 4G,
// que es donde realmente está el cliente de Olga.
export default defineConfig({
  site: "https://tallerdeolga.com",
  output: "static",
  adapter: vercel({ imageService: true }),
  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
});
