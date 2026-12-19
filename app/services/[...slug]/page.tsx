import { notFound } from 'next/navigation'
import ServiceDetailPageView from '@/components/ServiceDetailPageView'
import { loadServiceDetailProps } from '@/lib/servicePageLoader'

export const dynamic = 'force-dynamic'

export default async function ServiceCatchAllDetailPage({
  params,
}: {
  params: Promise<{ slug: string[] }>
}) {
  const { slug } = await params
  if (!slug || slug.length === 0 || slug.length > 2) {
    notFound()
  }

  const serviceSlug = slug[slug.length - 1]
  const props = await loadServiceDetailProps(serviceSlug)
  return <ServiceDetailPageView {...props} />
}
