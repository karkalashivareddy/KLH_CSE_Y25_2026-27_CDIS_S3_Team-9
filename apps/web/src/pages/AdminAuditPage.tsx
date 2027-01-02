import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, getAdminAuditActivity, type AdminAuditPage } from '../api'
import { Button } from '../components/ui/Button'
import '../styles/routes-commerce.css'

export function AdminAuditPage() {
  const [actionDraft, setActionDraft] = useState('')
  const [resourceDraft, setResourceDraft] = useState('')
  const [action, setAction] = useState('')
  const [resourceType, setResourceType] = useState('')
  const [page, setPage] = useState(0)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<AdminAuditPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getAdminAuditActivity(page, action || undefined, resourceType || undefined).then((data) => {
      if (active) { setResult(data); setError('') }
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof ApiError ? failure.message : 'Audit activity is unavailable.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, action, resourceType, retry])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setPage(0)
    setAction(actionDraft.trim().toUpperCase())
    setResourceType(resourceDraft.trim().toUpperCase())
  }

  return <main className="page-content rc-admin-audit">
    <header className="rc-page-heading"><span className="eyebrow">OPERATIONS</span><h1>Administrative activity</h1>
      <p className="page-lead">Data-minimized records of privileged order, fulfillment and return actions. Sensitive request values are not stored here.</p></header>
    <form className="rc-analytics-filters" aria-label="Audit activity filters" onSubmit={search}>
      <label>Action<input value={actionDraft} maxLength={48} pattern="[A-Za-z][A-Za-z0-9_]{1,47}" onChange={(event) => setActionDraft(event.target.value)} placeholder="FULFILLMENT_EVENT_RECORDED" /></label>
      <label>Resource type<input value={resourceDraft} maxLength={32} pattern="[A-Za-z][A-Za-z0-9_]{1,31}" onChange={(event) => setResourceDraft(event.target.value)} placeholder="ORDER" /></label>
      <Button type="submit" disabled={loading}>Filter activity</Button>
    </form>
    {error && <section className="rc-form-error" role="alert"><p>{error}</p><Button type="button" variant="secondary" onClick={() => { setLoading(true); setRetry((value) => value + 1) }}>Retry</Button></section>}
    {loading && <p role="status">Loading administrative activity…</p>}
    {!loading && result && result.content.length === 0 && <section className="empty-state"><h2>No matching activity</h2><p>Try another action or resource filter.</p></section>}
    {!loading && result && result.content.length > 0 && <>
      <p className="rc-analytics-period">{result.totalElements} recorded actions</p>
      <div className="rc-analytics-table-wrap"><table><caption>Administrative changes, newest first</caption><thead><tr><th scope="col">Time</th><th scope="col">Action</th><th scope="col">Resource</th><th scope="col">Actor ID</th><th scope="col">Summary</th></tr></thead><tbody>
        {result.content.map((entry) => <tr key={entry.id}><td><time dateTime={entry.occurredAt}>{new Date(entry.occurredAt).toLocaleString()}</time></td><td>{entry.action}</td><td>{entry.resourceType} · {entry.resourceId}</td><td className="rc-audit-actor">{entry.actorUserId}</td><td>{entry.summary}</td></tr>)}
      </tbody></table></div>
      <div className="rc-order-actions"><Button variant="secondary" disabled={loading || page <= 0} onClick={() => { setLoading(true); setPage((value) => Math.max(0, value - 1)) }}>Previous page</Button>
        <span aria-live="polite">Page {result.page + 1} of {Math.max(1, result.totalPages)}</span>
        <Button variant="secondary" disabled={loading || page + 1 >= result.totalPages} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next page</Button></div>
    </>}
  </main>
}
