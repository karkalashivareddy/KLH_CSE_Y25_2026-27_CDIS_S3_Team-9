import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { ArchitecturePage } from './Architecture'
import { RecoveryPage } from './Recovery'

describe('information pages', () => {
  afterEach(cleanup)

  it('separates implemented phases from in-progress work on architecture', () => {
    render(<MemoryRouter><ArchitecturePage /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Architecture', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Phases 1–8 implemented')).toBeInTheDocument()
    expect(screen.getByText('Phases 9–10 in progress')).toBeInTheDocument()
    expect(screen.getByText(/No AWS resources are deployed/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Current data architecture' })).toBeInTheDocument()
    expect(screen.getByText(/PostgreSQL is the current source of truth/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Event delivery and recovery' })).toBeInTheDocument()
    expect(screen.getByText(/Consumers record processed event IDs in PostgreSQL/)).toBeInTheDocument()
  })

  it('does not claim measured recovery objectives', () => {
    render(<MemoryRouter><RecoveryPage /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Recovery planning', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('RTO not measured')).toBeInTheDocument()
    expect(screen.getByText('RPO not measured')).toBeInTheDocument()
    expect(screen.getByText(/No simulated operational data is presented as a measured result/)).toBeInTheDocument()
    expect(screen.getAllByText('docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md').length).toBeGreaterThan(0)
    expect(screen.getByText('Synthetic catalog and inventory restore')).toBeInTheDocument()
    expect(screen.getByText('Outbox replay and dead-letter reconciliation')).toBeInTheDocument()
  })
})
