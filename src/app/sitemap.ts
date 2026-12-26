import type { MetadataRoute } from 'next'
import { places, questions, regions, week } from '@/lib/data'
import { regionPath, siteUrl } from '@/lib/text'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/places/stroller', '/places/wheelchair', '/explore', ...regions.map((r) => regionPath(r.name)), ...questions.map((q) => `/question/${q.slug}`), ...places.map((p) => `/place/${p.id}`)]
    .map((path) => ({ url: siteUrl + path, lastModified: week }))
}
