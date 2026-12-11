import { z } from 'zod'

export const templateBlockSchema = z.object({
  id: z.string().min(1).optional(),
  type: z.enum(['text', 'image', 'table', 'placeholder']),
  position: z.coerce.number().int().min(0).default(0),
  props: z.record(z.string(), z.unknown()).default({}),
})

export const templateConfigSchema = z.object({
  width: z.coerce.number().positive().optional(),
  height: z.coerce.number().positive().optional(),
  background: z.string().max(64).nullable().optional(),
  blocks: z.array(templateBlockSchema).max(500).optional(),
})

export const pageUpdateSchema = z.object({
  title: z.string().max(255).optional(),
  backgroundAssetId: z.string().uuid().nullable().optional(),
  templateId: z.string().uuid().nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
})

export const reorderSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(2000),
})
