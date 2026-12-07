import { useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { getProduct, type Product } from '../api'
import { clearComparison, removeComparison, useComparison } from '../lib/compare'
import { formatCurrency } from '../lib/formatCurrency'
import { productMedia } from '../lib/merchandiseImage'
import { Button } from '../components/ui/Button'
import '../styles/compare.css'

export function ComparePage() {
  const selection = useComparison()
  const identity = selection.map((item) => item.id).join('|')
  const [retry, setRetry] = useState(0)
  const [differencesOnly, setDifferencesOnly] = useState(false)
  const [result, setResult] = useState<{ key: string; products: Array<Product | null> } | null>(null)

  useEffect(() => {
    if (!identity) return undefined
    let active = true
    void Promise.allSettled(identity.split('|').map(getProduct)).then((outcomes) => {
      if (!active) return
      setResult({ key: identity, products: outcomes.map((outcome) => outcome.status === 'fulfilled' ? outcome.value : null) })
    })
    return () => { active = false }
  }, [identity, retry])

  const products = result?.key === identity ? result.products : null
  const rows: Array<{ title: string; value: (product: Product) => string }> = [
    { title: 'Price', value: (product) => formatCurrency(product.price, product.currency) },
    { title: 'Availability', value: (product) => product.available_quantity > 0 ? 'In stock' : 'Out of stock' },
    { title: 'Department', value: (product) => product.category_name },
    { title: 'Item code', value: (product) => product.sku },
  ]
  const canCompare = Boolean(products && products.length > 1 && products.every(Boolean))
  const visibleRows = differencesOnly && canCompare && products
    ? rows.filter(({ value }) => new Set(products.map((product) => product ? value(product) : '')).size > 1)
    : rows
  function moveComparisonTable(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    const { currentTarget, key } = event
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    const left = key === 'Home' ? 0 : key === 'End' ? currentTarget.scrollWidth : currentTarget.scrollLeft + (key === 'ArrowRight' ? 180 : -180)
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    if (typeof currentTarget.scrollTo === 'function') currentTarget.scrollTo({ left, behavior })
    else currentTarget.scrollLeft = left
  }
  return <section className="page-content compare-page" aria-labelledby="compare-title">
    <Link to="/catalog">Back to the catalog</Link>
    <h1 id="compare-title">Compare products</h1>
    {selection.length === 0 && <p>Open a product and add it to your comparison. You can compare up to three products from the same department.</p>}
    {selection.length > 0 && <div className="compare-page-actions">
      <p aria-live="polite">{selection.length} of 3 products selected</p>
      <Button variant="ghost" size="sm" onClick={clearComparison}>Clear comparison</Button>
    </div>}
    {selection.length === 1 && <p>Select another product from the same department to compare them side by side.</p>}
    {selection.length > 0 && !products && <p role="status">Loading the latest product details…</p>}
    {products?.some((product) => product === null) && <p role="alert">Some product details are unavailable. <Button variant="ghost" size="sm" onClick={() => { setResult(null); setRetry((value) => value + 1) }}>Retry</Button></p>}
    {canCompare && <label className="compare-differences">
      <input type="checkbox" checked={differencesOnly} onChange={(event) => setDifferencesOnly(event.target.checked)} />
      Show differences only
    </label>}
    {products && <div className="compare-scroll" role="region" aria-label="Product comparison table" tabIndex={0} aria-keyshortcuts="ArrowLeft ArrowRight Home End" onKeyDown={moveComparisonTable}>
      <table>
        <caption>Current prices and availability from the catalog</caption>
        <thead><tr><th scope="col">Product details</th>{selection.map((item, index) => {
          const product = products[index]
          const media = product ? productMedia(product.sku) : undefined
          return <th key={item.id} scope="col">
            {media && <img src={media.primary} srcSet={media.srcSet} sizes="146px" alt={media.alt} width={media.width} height={media.height} loading="lazy" />}
            {product ? <Link to={`/products/${product.id}`}>{product.name}</Link> : <strong>{item.name}</strong>}
            <Button variant="ghost" size="sm" onClick={() => removeComparison(item.id)} aria-label={`Remove ${item.name} from comparison`}>Remove</Button>
          </th>
        })}</tr></thead>
        <tbody>{visibleRows.length === 0 && <tr><td colSpan={selection.length + 1} role="status">No differences found.</td></tr>}
          {visibleRows.map(({ title, value }) => <tr key={title}><th scope="row">{title}</th>
            {products.map((product, index) => <td key={selection[index].id}>{product ? value(product) : 'Unavailable'}</td>)}
          </tr>)}</tbody>
      </table>
    </div>}
  </section>
}
