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
  })

  it('does not claim measured recovery objectives', () => {
    render(<MemoryRouter><RecoveryPage /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Recovery planning', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('RTO not measured')).toBeInTheDocument()
    expect(screen.getByText('RPO not measured')).toBeInTheDocument()
    expect(screen.getByText(/No simulated operational data is presented as a measured result/)).toBeInTheDocument()
  })
})
