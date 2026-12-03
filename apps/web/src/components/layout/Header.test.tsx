import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeContext } from '../../theme-context'
import { makeThemeState } from '../../test-utils'
import { Header } from './Header'

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderHeader(entry: string) {
  return render(<MemoryRouter initialEntries={[entry]}>
    <ThemeContext.Provider value={makeThemeState()}>
      <Header menuOpen={false} onMenu={vi.fn()} />
      <Routes><Route path="*" element={<LocationProbe />} /></Routes>
    </ThemeContext.Provider>
  </MemoryRouter>)
}

describe('header search', () => {
  afterEach(cleanup)

  it('submits a labelled query to the catalog', () => {
    renderHeader('/')
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'cable' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search catalog' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/catalog?q=cable')
  })

  it('preserves existing catalog filters', () => {
    renderHeader('/catalog?categoryId=c1&sort=name&direction=asc')
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'switch' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search catalog' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/catalog?categoryId=c1&sort=name&direction=asc&q=switch')
  })

  it('exposes shared storefront departments and mobile navigation controls', () => {
    renderHeader('/catalog')
    expect(screen.getByRole('link', { name: 'CloudResilience shop' }).querySelector('.cr-brand-symbol')).toBeInTheDocument()
    expect(screen.getByText('AURORA SIGNATURE')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Shop departments' })).toBeInTheDocument()
    expect(screen.getByText('All departments')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false')
  })
})
