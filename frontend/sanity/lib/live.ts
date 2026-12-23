import {type QueryParams} from 'next-sanity'
import {defineLive, resolvePerspectiveFromCookies, type LivePerspective} from 'next-sanity/live'
import {cacheLife} from 'next/cache'
import {cookies, draftMode} from 'next/headers'
import {client} from '@/sanity/lib/client'
import {token} from '@/sanity/lib/token'

const live = defineLive({
  client,
  // false = published CDN only; a revoked token would 401 every Live fetch (sitemap included).
  serverToken: token || false,
  browserToken: token || false,
  strict: true,
})

export const {SanityLive} = live

/**
 * Sanity Live refreshes a page only while a visitor has the site open when an article changes, and otherwise keeps it
 * for a year. Published pages are therefore read again after a minute at most.
 */
export const sanityFetch: typeof live.sanityFetch = (options) => {
  cacheLife({revalidate: 60})
  return live.sanityFetch(options)
}

export interface DynamicFetchOptions {
  perspective: LivePerspective
  stega: boolean
}

export async function getDynamicFetchOptions(): Promise<DynamicFetchOptions> {
  const {isEnabled: isDraftMode} = await draftMode()
  if (!isDraftMode) {
    return {perspective: 'published', stega: false}
  }

  const jar = await cookies()
  const perspective = await resolvePerspectiveFromCookies({cookies: jar})
  return {perspective: perspective ?? 'drafts', stega: true}
}

// For usage within `generateStaticParams`
export async function sanityFetchStaticParams<const QueryString extends string>({
  query,
  params = {},
}: {
  query: QueryString
  params?: QueryParams
}) {
  'use cache'
  const {data} = await sanityFetch({query, params, perspective: 'published', stega: false})
  return {data}
}

// For usage within `generateMetadata` and `generateViewport`
export async function sanityFetchMetadata<const QueryString extends string>({
  query,
  params = {},
  perspective,
}: {
  query: QueryString
  params?: QueryParams
  perspective: LivePerspective
}) {
  'use cache'
  const {data} = await sanityFetch({query, params, perspective, stega: false})
  return {data}
}
