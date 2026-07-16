import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

/**
 * COLECCIÓN DE TIPS
 * ---------------------------------------------------------------------------
 * Los tips son markdown, no HTML pegado en un componente. Motivo: Olga (o tú
 * a las 11pm) tiene que poder escribir uno sin abrir un .astro ni romper el
 * build por una comilla.
 *
 * El schema no es burocracia: si publicas un tip sin `resumen`, el build falla
 * en tu máquina en vez de salir a producción con un hueco en la lista.
 */
const tips = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/tips" }),
  schema: z.object({
    titulo: z.string().max(80),
    resumen: z.string().max(180),
    categoria: z.enum(["Arreglos", "Máquinas", "Medidas", "Oficio", "Plata"]),
    fecha: z.coerce.date(),
    minutos: z.number().int().min(1).max(20),
    /** Orden de aparición. Explícito para no depender de la fecha. */
    orden: z.number().int(),
    /** Borradores: quedan fuera del build de producción. */
    borrador: z.boolean().default(false),
  }),
});

export const collections = { tips };
