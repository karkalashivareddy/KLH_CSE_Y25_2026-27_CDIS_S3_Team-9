import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../../ThemeProvider'
import { MobileNav } from './MobileNav'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('keeps collapsed department links out of the dialog keyboard focus sequence', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([
    { id: 'workspace', name: 'Workspace', slug: 'workspace', active: true },
  ]), { status: 200, headers: { 'Content-Type': 'application/json' } })))
  const onClose = vi.fn()
  render(<MemoryRouter initialEntries={['/']}><ThemeProvider><MobileNav open onClose={onClose} user={null} cartCount={0} logoutError="" onLogout={vi.fn()} /></ThemeProvider></MemoryRouter>)

  expect(screen.queryByRole('navigation', { name: 'Shop departments' })).not.toBeInTheDocument()
  expect(screen.queryByText('Workspace')).not.toBeInTheDocument()
  fireEvent.click(screen.getByText('Shop departments'))
  expect(await screen.findByRole('navigation', { name: 'Shop departments' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Workspace' })).toHaveAttribute('href', '/catalog?categoryId=workspace')
})
