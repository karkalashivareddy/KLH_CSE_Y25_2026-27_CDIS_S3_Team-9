import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { ScrollProgress } from './ScrollProgress'

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><ScrollProgress /></MemoryRouter>)
}

describe('scroll progress', () => {
  afterEach(cleanup)

  it('renders on the marketing routes', () => {
    const { container } = renderAt('/')
    expect(container.querySelector('.scroll-progress')).toBeInTheDocument()
    expect(container.querySelector('.scroll-progress line')).toHaveAttribute('stroke-dashoffset', '1')
  })

  it('is absent from the platform deep dive and shop routes', () => {
    expect(renderAt('/platform').container.querySelector('.scroll-progress')).toBeInTheDocument()
  })

  it('does not render on transactional routes', () => {
    expect(renderAt('/catalog').container.querySelector('.scroll-progress')).not.toBeInTheDocument()
  })
})
