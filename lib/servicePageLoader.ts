import { notFound } from 'next/navigation'
import { ApiClientError, getPublicServiceBySlug } from '@/lib/api'
import { findService } from '@/lib/services'
import { ServiceDetailViewProps } from '@/components/ServiceDetailPageView'

const DEFAULT_DISCLAIMER =
  'Document requirements are indicative and may vary depending on the financial institution, insurer, or credit bureau. Our advisor will contact you to confirm the exact requirements.'

const SLUG_ALIASES: Record<string, string> = {
  'score-assistance': 'cibil-score-assistance',
}

export async function loadServiceDetailProps(
  rawSlug: string,
): Promise<ServiceDetailViewProps> {
  const normalizedSlug = rawSlug.trim().toLowerCase()
  const slug = SLUG_ALIASES[normalizedSlug] ?? normalizedSlug

  try {
    const res = await getPublicServiceBySlug(slug)
    return {
      serviceId: res.service.id,
      serviceSlug: res.service.slug,
      serviceName: res.service.name,
      categoryName: res.service.category.name,
      categorySlug: res.service.category.slug,
      description: res.service.detailedDescription || res.service.shortDescription,
      documents: res.service.checklists.map((c) => ({
        name: c.documentName,
        description: c.description,
      })),
      disclaimer: res.disclaimer || DEFAULT_DISCLAIMER,
    }
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 404) {
      notFound()
    }
    const fallback = findService(slug)
    if (!fallback) notFound()
    return {
      serviceSlug: fallback.slug,
      serviceName: fallback.title,
      categoryName: fallback.category,
      categorySlug: fallback.category.toLowerCase().replaceAll(' ', '-'),
      description: fallback.detail,
      documents: fallback.documents.map((d) => ({ name: d })),
      disclaimer: DEFAULT_DISCLAIMER,
    }
  }
}
