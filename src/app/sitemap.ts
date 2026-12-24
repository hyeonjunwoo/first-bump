import type { MetadataRoute } from 'next'
import { places, questions, week } from '@/lib/data'
import { siteUrl } from '@/lib/text'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', ...questions.map((q) => `/question/${q.slug}`), ...places.map((p) => `/place/${p.id}`)]
    .map((path) => ({ url: siteUrl + path, lastModified: week }))
}
