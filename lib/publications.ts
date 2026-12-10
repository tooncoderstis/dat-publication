import { z } from 'zod'

export const createPublicationSchema = z.object({
  regionCode: z.string().min(1).max(20),
  regionName: z.string().min(1).max(160),
  year: z.coerce.number().int().min(2000).max(2100),
  edition: z.coerce.number().int().min(1).max(2100).default(1),
  title: z.string().min(3).max(255),
})

export type CreatePublicationInput = z.infer<typeof createPublicationSchema>

export function publicationPath(regionCode: string, year: number) {
  return `/${regionCode}/${year}`
}
