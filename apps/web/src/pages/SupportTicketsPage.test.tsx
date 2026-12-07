import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SupportTicketsPage } from './SupportTicketsPage'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' } })
const ticket = { id: 'ticket-1', subject: 'Delivery question', category: 'ORDER', message: 'Can you clarify my delivery status?', status: 'OPEN', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' }
const page = (content: typeof ticket[]) => ({ content, page: 0, size: 10, totalElements: content.length, totalPages: 1 })

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('customer support requests', () => {
  it('creates a persisted request and opens its server detail', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input); calls.push({ url, init })
      if (url.endsWith('/account/support/tickets?page=0&size=10') && !init?.method) return response(200, page([ticket]))
      if (url.endsWith('/auth/csrf')) return response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-test' })
      if (url.endsWith('/account/support/tickets') && init?.method === 'POST') return response(201, ticket)
      if (url.endsWith('/account/support/tickets/ticket-1') && !init?.method) return response(200, ticket)
      return response(404, { message: 'Unexpected request' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><SupportTicketsPage /></MemoryRouter>)

    expect(await screen.findByText('Delivery question')).toBeVisible()
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Delivery question' } })
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Can you clarify my delivery status?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send support request' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Your support request was submitted.')
    const mutation = calls.find(({ init }) => init?.method === 'POST')
    expect(JSON.parse(String(mutation?.init?.body))).toEqual({ subject: 'Delivery question', category: 'ORDER', message: 'Can you clarify my delivery status?' })
    fireEvent.click(screen.getByRole('button', { name: 'View request' }))
    expect(await screen.findByRole('article', { name: 'Support request details' })).toHaveTextContent('Can you clarify my delivery status?')
    expect(calls.some(({ url }) => url.endsWith('/account/support/tickets/ticket-1'))).toBe(true)
  })

  it('shows API errors without pretending the request was saved', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => String(input).endsWith('/account/support/tickets?page=0&size=10')
      ? response(200, page([])) : String(input).endsWith('/auth/csrf') ? response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-test' }) : response(503, { message: 'Support is temporarily unavailable.' }))
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><SupportTicketsPage /></MemoryRouter>)
    await screen.findByText('No support requests yet')
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Delivery question' } })
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Please help with the delivery status.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send support request' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Support is temporarily unavailable.'))
    expect(screen.queryByText('Your support request was submitted.')).not.toBeInTheDocument()
  })
})
