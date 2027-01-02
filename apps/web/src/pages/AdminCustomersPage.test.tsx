import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { getAdminCustomer, getAdminCustomers } from '../api'
import { AdminCustomerDetailPage, AdminCustomersPage } from './AdminCustomersPage'

vi.mock('../api', () => ({ getAdminCustomer: vi.fn(), getAdminCustomers: vi.fn() }))

const ada = { id: 'customer-1', email: 'ada@example.test', firstName: 'Ada', lastName: 'Lovelace', enabled: true, accountLocked: false, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z', orderCount: 2, lastOrderAt: '2026-12-21T12:00:00Z' }

describe('AdminCustomersPage', () => {
  afterEach(() => cleanup())
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getAdminCustomers).mockResolvedValue({ content: [ada], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    vi.mocked(getAdminCustomer).mockResolvedValue({ customer: ada, recentOrders: [{ id: 'order-1', orderNumber: 'CR-ORDER-1', status: 'CONFIRMED', paymentStatus: 'SUCCEEDED', totalAmount: 25, currency: 'USD', createdAt: '2026-12-21T12:00:00Z' }] })
  })

  it('loads real-search parameters and displays account/order aggregates', async () => {
    render(<MemoryRouter><AdminCustomersPage /></MemoryRouter>)
    expect(await screen.findByText('ada@example.test')).toBeTruthy()
    expect(screen.getByText('2')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Search customers'), { target: { value: 'ada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(getAdminCustomers).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'ada', page: 0, status: 'ALL' })))
  })

  it('renders a direct-linked customer detail and order summary', async () => {
    render(<MemoryRouter initialEntries={['/admin/customers/customer-1']}><Routes><Route path="/admin/customers/:customerId" element={<AdminCustomerDetailPage />} /></Routes></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Ada Lovelace' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'CR-ORDER-1' })).toHaveAttribute('href', '/admin/orders/order-1')
  })
})
