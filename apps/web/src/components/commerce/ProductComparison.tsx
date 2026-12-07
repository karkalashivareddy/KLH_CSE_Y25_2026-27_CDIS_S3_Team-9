import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Product } from '../../api'
import { addComparison, clearComparison, removeComparison, useComparison } from '../../lib/compare'
import { Button } from '../ui/Button'
import '../../styles/compare.css'

export function CompareProduct({ product }: { product: Product }) {
  const items = useComparison()
  const selected = items.some((item) => item.id === product.id)
  const [error, setError] = useState('')

  function toggle() {
    setError('')
    if (selected) removeComparison(product.id)
    else setError(addComparison({ id: product.id, name: product.name, categoryId: product.category_id }) ?? '')
  }

  return <div className="compare-control">
    <Button variant="secondary" size="sm" aria-pressed={selected} onClick={toggle}>
      {selected ? 'Remove from comparison' : 'Add to comparison'}
    </Button>
    {error && <p role="alert" className="rc-inline-error">{error}</p>}
  </div>
}

export function CompareTray() {
  const items = useComparison()
  if (items.length === 0) return null
  return <aside className="compare-tray" aria-label="Product comparison">
    <div><p><strong>Compare products</strong> <span aria-live="polite">{items.length} of 3 selected</span></p>
      <ul>{items.map((item) => <li key={item.id}><span>{item.name}</span>
        <button type="button" aria-label={`Remove ${item.name} from comparison`} onClick={() => removeComparison(item.id)}>×</button>
      </li>)}</ul>
    </div>
    <div className="compare-tray-actions"><Link className="button-link" to="/compare">View comparison</Link>
      <Button variant="ghost" size="sm" onClick={clearComparison}>Clear</Button></div>
  </aside>
}
