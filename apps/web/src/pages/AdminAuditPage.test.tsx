import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { AdminAuditPage } from './AdminAuditPage'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
})
const entry = { id: 'event-1', actorUserId: 'actor-1', action: 'ORDER_STATUS_CHANGED', resourceType: 'ORDER', resourceId: 'order-1',
  summary: 'Changed order status to PROCESSING.', correlationId: null, occurredAt: '2027-01-01T10:00:00Z' }

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('administrator audit activity', () => {
  it('loads the persisted action and sends bounded server-side filters', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      calls.push(String(input))
      return response(200, { content: [entry], page: 0, limit: 50, totalElements: 1, totalPages: 1 })
    }))
    render(<AdminAuditPage />)
    expect(await screen.findByText('ORDER_STATUS_CHANGED')).toBeVisible()
    expect(screen.getByText('Changed order status to PROCESSING.')).toBeVisible()
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'fulfillment_event_recorded' } })
    fireEvent.change(screen.getByLabelText('Resource type'), { target: { value: 'order' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filter activity' }))
    expect(await screen.findByText('ORDER_STATUS_CHANGED')).toBeVisible()
    expect(calls.at(-1)).toContain('action=FULFILLMENT_EVENT_RECORDED')
    expect(calls.at(-1)).toContain('resourceType=ORDER')
  })

  it('shows an accurate empty state for an empty filtered result', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response(200, { content: [], page: 0, limit: 50, totalElements: 0, totalPages: 0 })))
    render(<AdminAuditPage />)
    expect(await screen.findByRole('heading', { name: 'No matching activity' })).toBeVisible()
  })

  it('renders actor, event time and resource identity and exposes API filter rejection', async () => {
    let calls = 0
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1
      return calls === 1
        ? response(200, { content: [entry], page: 0, limit: 50, totalElements: 1, totalPages: 1 })
        : response(400, { message: 'Unsupported audit action filter.' })
    }))
    render(<AdminAuditPage />)

    const row = await screen.findByRole('row', { name: /ORDER_STATUS_CHANGED/ })
    expect(row).toHaveTextContent('ORDER_STATUS_CHANGED')
    expect(row).toHaveTextContent('ORDER · order-1')
    expect(row).toHaveTextContent('actor-1')
    expect(row).toHaveTextContent('Changed order status to PROCESSING.')
    expect(within(row).getByText((_, element) => element?.tagName === 'TIME' && element.getAttribute('datetime') === entry.occurredAt)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'UNKNOWN_ACTION' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filter activity' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Unsupported audit action filter.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible()
  })
})
