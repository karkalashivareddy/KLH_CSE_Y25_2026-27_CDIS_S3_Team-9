import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Product, ProductCollection, ProductCollectionDetail } from '../api'
import { CollectionsPage } from './CollectionsPage'

const api = vi.hoisted(() => ({ getCollections: vi.fn(), getCollection: vi.fn() }))

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>()
  return { ...actual, getCollections: api.getCollections, getCollection: api.getCollection }
})

const workspace: ProductCollection = {
  id: 'collection-1', slug: 'workspace-edit', title: 'The Workspace Edit',
  description: 'Considered objects for the desk.', displayOrder: 10, productCount: 1,
  coverSku: 'CR-07-04-01', coverName: 'Archive Notebook set',
}

const notebook: Product = {
  id: 'product-1', sku: 'CR-07-04-01', name: 'Archive Notebook set', slug: 'archive-notebook-set',
  price: 24, currency: 'INR', category_id: 'category-1', category_name: 'Stationery',
  available_quantity: 3,
}

afterEach(() => { cleanup(); vi.resetAllMocks() })

describe('curated collections', () => {
  it('renders real collection links and SKU-backed cover media', async () => {
    api.getCollections.mockResolvedValue([workspace])
    render(<MemoryRouter><CollectionsPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Considered collections' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /The Workspace Edit/ })).toHaveAttribute('href', '/collections/workspace-edit')
    expect(screen.getByRole('img', { name: /Archive Notebook set/ })).toBeInTheDocument()
  })

  it('renders the persisted collection products with details and product links', async () => {
    const detail: ProductCollectionDetail = { ...workspace, products: [notebook] }
    api.getCollection.mockResolvedValue(detail)
    render(<MemoryRouter initialEntries={['/collections/workspace-edit']}>
      <Routes><Route path="/collections/:slug" element={<CollectionsPage />} /></Routes>
    </MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'The Workspace Edit' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: notebook.name })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `View ${notebook.name}` })).toHaveAttribute('href', `/products/${notebook.id}`)
    expect(screen.getByText('Available')).toBeInTheDocument()
  })

  it('offers a retry action after a collection request fails', async () => {
    api.getCollections.mockRejectedValue(new Error('temporary network failure'))
    render(<MemoryRouter><CollectionsPage /></MemoryRouter>)

    expect(await screen.findByRole('alert')).toHaveTextContent('Collections could not be loaded right now.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
