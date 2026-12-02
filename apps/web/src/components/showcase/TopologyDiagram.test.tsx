import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TopologyDiagram } from './Diagrams'

const status = { state: 'ready' as const, health: { status: 'UP', application: 'cloudresilience-api' }, retry: vi.fn() }

describe('TopologyDiagram', () => {
  afterEach(() => cleanup())

  it('documents sync/async flows with a text alternative and live API status', () => {
    const { container } = render(<TopologyDiagram status={status} />)
    expect(screen.getByRole('group', { name: /browser makes synchronous requests/i })).toBeInTheDocument()
    expect(screen.getByText(/Solid arrows: synchronous request\/response/)).toBeInTheDocument()
    expect(screen.getByText(/Dashed arrows: asynchronous outbox publication/)).toBeInTheDocument()
    expect(screen.getByText(/PostgreSQL is the sole authoritative persistence layer for application data/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Local API status: UP')
    expect(container.querySelectorAll('.cr-topo-arrow-sync').length).toBeGreaterThan(0)
    expect(container.querySelectorAll('.cr-topo-arrow-async').length).toBeGreaterThan(0)
    expect(container.querySelector('[data-cr-illustrative]')).toHaveAttribute('data-cr-illustrative', 'Illustrative simulation')
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('shows a distinct non-live status while the health request is pending', () => {
    render(<TopologyDiagram status={{ state: 'loading', health: null, retry: vi.fn() }} />)
    expect(screen.getByRole('status')).toHaveTextContent('Local API status: checking…')
  })
})
