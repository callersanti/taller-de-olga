import { z } from 'zod';

/**
 * CONTRATO DE LA COTIZACIÓN
 * ---------------------------------------------------------------------------
 * Regla no negociable: **la salida de un LLM es entrada no confiable.**
 * Un modelo puede devolver JSON válido y semánticamente basura — un precio
 * negativo, un rango invertido, una máquina que no existe en el taller.
 * Todo eso se valida aquí antes de que llegue al DOM.
 *
 * El schema vive en un solo archivo y lo importan tanto el endpoint como el
 * cliente, así el tipo nunca se desincroniza entre los dos lados.
 */

export const TIPOS_TRABAJO = ['Arreglo', 'A la medida', 'Pieza propia'] as const;
export const MAQUINAS_VALIDAS = ['Plana', 'Fileteadora', 'Recubridora'] as const;
export const COMPLEJIDADES = ['Baja', 'Media', 'Alta'] as const;

/** Cotización de un trabajo que el taller sí puede hacer. */
const viableSchema = z.object({
  viable: z.literal(true),
  tipo: z.enum(TIPOS_TRABAJO),
  titulo: z.string().min(3).max(70),
  maquinas: z.array(z.enum(MAQUINAS_VALIDAS)).min(1).max(3),
  complejidad: z.enum(COMPLEJIDADES),
  tiempo: z.string().min(3).max(48),
  precio_min: z.number().int().positive().max(5_000_000),
  precio_max: z.number().int().positive().max(5_000_000),
  notas: z.array(z.string().max(220)).max(4).default([]),
  preguntas: z.array(z.string().max(160)).max(3).default([]),
  resumen_whatsapp: z.string().min(10).max(900),
});

/** Trabajo fuera de la capacidad del taller. Decir que no también es servicio. */
const noViableSchema = z.object({
  viable: z.literal(false),
  titulo: z.string().min(3).max(70),
  motivo: z.string().min(5).max(280),
  alternativa: z.string().max(280).optional(),
  resumen_whatsapp: z.string().min(10).max(900),
});

export const cotizacionSchema = z
  .discriminatedUnion('viable', [viableSchema, noViableSchema])
  // Un rango invertido ($60.000 – $20.000) es JSON perfectamente válido
  // y una cotización perfectamente rota. Zod no lo detecta solo.
  .refine((c) => !c.viable || c.precio_max >= c.precio_min, {
    message: 'precio_max no puede ser menor que precio_min',
  });

export type Cotizacion = z.infer<typeof cotizacionSchema>;
export type CotizacionViable = z.infer<typeof viableSchema>;
export type CotizacionNoViable = z.infer<typeof noViableSchema>;

/** Petición del cliente. Se valida en el servidor, nunca solo en el navegador. */
export const peticionSchema = z.object({
  descripcion: z.string().trim().max(1200).default(''),
  imagen: z
    .object({
      mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
      // Base64 de ~5 MB de imagen ≈ 6.8 MB de string. Cortamos antes para no
      // pagar tokens de una foto que además tardaría una eternidad en subir.
      data: z.string().min(1).max(7_000_000),
    })
    .nullable()
    .default(null),
  turnstileToken: z.string().optional(),
})
  // Sin foto y sin texto no hay nada que cotizar. Falla rápido, gratis.
  .refine((p) => p.descripcion.length > 0 || p.imagen !== null, {
    message: 'Se necesita una descripción o una foto',
  });

export type Peticion = z.infer<typeof peticionSchema>;

/** Respuesta de error tipada. El cliente distingue "reintenta" de "no insistas". */
export interface ErrorCotizacion {
  error: string;
  codigo: 'peticion_invalida' | 'captcha' | 'limite' | 'modelo' | 'interno';
}
