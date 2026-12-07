import {describe, it, expect, vi, beforeEach} from 'vitest'
import {after, NextRequest} from 'next/server'
import {GET, POST} from './route'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: vi.fn(),
}))

vi.mock('next-sanity/webhook', () => ({
  parseBody: vi.fn(),
}))

import {revalidatePath} from 'next/cache'

describe('ISR Revalidation Route', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    delete process.env.SANITY_REVALIDATE_SECRET
  })

  it('rejects GET with 401 when secret is not configured on server', async () => {
    const req = new NextRequest('http://localhost:3000/api/revalidate?slug=test-article')
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(401)
    expect(json.message).toContain('Revalidation secret is not configured')
  })

  it('rejects GET when secret is set and missing', async () => {
    process.env.SANITY_REVALIDATE_SECRET = 'secret123'
    const req = new NextRequest('http://localhost:3000/api/revalidate')
    const res = await GET(req)

    expect(res.status).toBe(401)
    const json = await res.json()
    expect(json.message).toBe('Invalid secret')
  })

  it('accepts GET when correct secret is provided', async () => {
    process.env.SANITY_REVALIDATE_SECRET = 'secret123'
    const req = new NextRequest('http://localhost:3000/api/revalidate?secret=secret123&slug=test-article')
    const res = await GET(req)

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.revalidated).toBe(true)
    expect(json.slug).toBe('test-article')
    expect(revalidatePath).toHaveBeenCalledWith('/')
    expect(revalidatePath).toHaveBeenCalledWith('/blog')
    expect(revalidatePath).toHaveBeenCalledWith('/contact')
    expect(revalidatePath).toHaveBeenCalledWith('/sitemap.xml')
    expect(revalidatePath).toHaveBeenCalledWith('/blog/test-article')
    expect(revalidatePath).toHaveBeenCalledWith('/posts/test-article')
  })

  it('rejects POST when secret is missing', async () => {
    process.env.SANITY_REVALIDATE_SECRET = 'secret123'
    const req = new NextRequest('http://localhost:3000/api/revalidate', {
      method: 'POST',
      body: JSON.stringify({
        _type: 'blogPost',
        slug: {current: 'mon-nouvel-article'},
      }),
      headers: {
        'content-type': 'application/json',
      },
    })

    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('revalidates paths on POST with valid Bearer secret', async () => {
    process.env.SANITY_REVALIDATE_SECRET = 'secret123'
    const req = new NextRequest('http://localhost:3000/api/revalidate', {
      method: 'POST',
      body: JSON.stringify({
        _type: 'blogPost',
        slug: {current: 'mon-nouvel-article'},
      }),
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer secret123',
      },
    })

    const res = await POST(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.revalidated).toBe(true)
    expect(json.slug).toBe('mon-nouvel-article')
    expect(revalidatePath).toHaveBeenCalledWith('/blog/mon-nouvel-article')
  })

  it('schedules the IndexNow ping after the response instead of fire-and-forget', async () => {
    process.env.SANITY_REVALIDATE_SECRET = 'secret123'
    const req = new NextRequest('http://localhost:3000/api/revalidate?secret=secret123&slug=a')
    await GET(req)

    expect(after).toHaveBeenCalledTimes(1)
    expect(after).toHaveBeenCalledWith(expect.any(Function))
  })
})
