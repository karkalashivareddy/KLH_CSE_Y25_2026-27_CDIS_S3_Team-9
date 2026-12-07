import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { JOURNAL_STORIES, journalCatalogHref, journalStoryBySlug } from '../content/journal'
import { productMedia } from '../lib/merchandiseImage'
import { JournalArticlePage, JournalPage } from './Journal'

afterEach(cleanup)

describe('Aurora Journal', () => {
  it('lists editorial stories with resolved catalog imagery and readable labels', () => {
    render(<MemoryRouter><JournalPage /></MemoryRouter>)

    expect(screen.getByRole('heading', { level: 1, name: 'Journal' })).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(JOURNAL_STORIES.length)
    for (const story of JOURNAL_STORIES) {
      expect(screen.getByRole('heading', { name: story.title, level: 2 })).toBeInTheDocument()
      expect(productMedia(story.productSku)?.primary).toBeTruthy()
      expect(screen.getByRole('link', { name: `Read ${story.title}` })).toHaveAttribute('href', `/journal/${story.slug}`)
    }
    expect(screen.getAllByText('Representative product-type photo').length).toBeGreaterThan(0)
  })

  it('renders article copy and links its real SKU to catalog search', () => {
    const story = JOURNAL_STORIES[0]
    render(<MemoryRouter initialEntries={[`/journal/${story.slug}`]}>
      <Routes><Route path="/journal/:slug" element={<JournalArticlePage />} /></Routes>
    </MemoryRouter>)

    expect(screen.getByRole('heading', { level: 1, name: story.title })).toBeInTheDocument()
    expect(screen.getByText(story.opening)).toBeInTheDocument()
    expect(screen.getByText(story.productSku)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Find this item in the catalog/ })).toHaveAttribute('href', journalCatalogHref(story.productSku))
    expect(screen.getByRole('link', { name: 'Journal' })).toHaveAttribute('href', '/journal')
  })

  it('shows a useful not-found state for an unknown article slug', () => {
    render(<MemoryRouter initialEntries={['/journal/missing-story']}>
      <Routes><Route path="/journal/:slug" element={<JournalArticlePage />} /></Routes>
    </MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'This story is not here' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to the Journal/ })).toHaveAttribute('href', '/journal')
  })

  it('keeps slug lookup explicit and rejects unknown slugs', () => {
    expect(journalStoryBySlug(JOURNAL_STORIES[1].slug)).toEqual(JOURNAL_STORIES[1])
    expect(journalStoryBySlug('not-a-story')).toBeUndefined()
  })
})
