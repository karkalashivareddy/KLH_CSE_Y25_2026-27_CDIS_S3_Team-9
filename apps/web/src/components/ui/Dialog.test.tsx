import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { Dialog } from './Dialog'

function Harness() {
  const [open, setOpen] = useState(false)
  return <>
    <button onClick={() => setOpen(true)}>Open navigation</button>
    <Dialog open={open} onClose={() => setOpen(false)} label="Navigation">
      <a href="/">Home</a>
      <button>Close drawer</button>
    </Dialog>
  </>
}

describe('Dialog', () => {
  afterEach(cleanup)

  it('traps focus, closes on Escape and restores the trigger focus', () => {
    render(<MemoryRouter><Harness /></MemoryRouter>)
    const trigger = screen.getByRole('button', { name: 'Open navigation' })
    trigger.focus()
    fireEvent.click(trigger)

    expect(screen.getByRole('dialog', { name: 'Navigation' })).toHaveAttribute('aria-modal', 'true')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Home' }))

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close drawer' }))

    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Home' }))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(trigger)
  })
})
