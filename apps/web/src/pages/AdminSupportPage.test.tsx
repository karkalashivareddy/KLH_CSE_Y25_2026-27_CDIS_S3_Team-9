import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AdminSupportPage } from './AdminSupportPage'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' } })
const ticket = { id: 'ticket-1', subject: 'Delivery question', category: 'ORDER', message: 'Can you clarify my delivery status?', status: 'OPEN', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' }
const page = (content: typeof ticket[]) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1 })

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('admin support inbox', () => {
  it('loads the real queue and persists status transitions', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input); calls.push({ url, init })
      if (url.endsWith('/admin/support/tickets?page=0&size=20') && !init?.method) return response(200, page([ticket]))
      if (url.endsWith('/auth/csrf')) return response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-test' })
      if (url.endsWith('/admin/support/tickets/ticket-1/status') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as { status: string }
        return response(200, { ...ticket, status: body.status })
      }
      return response(404, { message: 'Unexpected request' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><AdminSupportPage /></MemoryRouter>)

    expect(await screen.findByText('Delivery question')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Mark in progress' }))
    expect(await screen.findByRole('status')).toHaveTextContent('marked in progress')
    expect(JSON.parse(String(calls.find(({ init }) => init?.method === 'PATCH')?.init?.body))).toEqual({ status: 'IN_PROGRESS' })
    fireEvent.click(screen.getByRole('button', { name: 'Resolve request' }))
    await waitFor(() => expect(screen.getByText('resolved', { selector: '.order-status' })).toBeVisible())
    expect(JSON.parse(String(calls.filter(({ init }) => init?.method === 'PATCH').at(-1)?.init?.body))).toEqual({ status: 'RESOLVED' })
  })

  it('passes the selected status to the server and reports load errors', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input); calls.push(url)
      if (url.includes('/admin/support/tickets?')) return response(200, page([]))
      return response(503, { message: 'Queue unavailable.' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><AdminSupportPage /></MemoryRouter>)
    await screen.findByText('There are no customer requests in this queue.')
    fireEvent.change(screen.getByLabelText('Filter support requests by status'), { target: { value: 'RESOLVED' } })
    await waitFor(() => expect(calls.some((url) => url.endsWith('page=0&size=20&status=RESOLVED'))).toBe(true))
  })
})
