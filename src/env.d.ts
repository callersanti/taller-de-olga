/// <reference types="astro/client" />

// Tipado de las variables de entorno. Sin esto, import.meta.env es `any`
// y un typo en el nombre de la key se descubre en producción, no en el build.
interface ImportMetaEnv {
  readonly ANTHROPIC_API_KEY: string;
  readonly TURNSTILE_SECRET_KEY?: string;
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
