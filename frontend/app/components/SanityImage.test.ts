import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import Image from './SanityImage'

describe('SanityImage', () => {
  it('requests WebP with negotiated format so crawlers and browsers see an optimised image', () => {
    const html = renderToStaticMarkup(
      createElement(Image, {
        id: 'image-abc123def456abc123def456abc123def456abcd-1200x630-jpg',
        alt: '',
        width: 1200,
      }),
    )

    expect(html).toContain('fm=webp')
    expect(html).toContain('auto=format')
  })
})
