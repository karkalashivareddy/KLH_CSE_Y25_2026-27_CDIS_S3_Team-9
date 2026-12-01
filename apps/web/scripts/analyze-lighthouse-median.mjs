import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '../../..')
const dir = path.join(repoRoot, 'docs/qa/evidence/gate1/lighthouse-median')
const routes = [
  { key: 'home', name: 'home', path: '/' },
  { key: 'platform', name: 'platform', path: '/platform' },
  { key: 'catalog', name: 'catalog', path: '/catalog' },
]

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
const round = (value) => Math.round(value * 100) / 100

for (const route of routes) {
  const lhrs = Array.from({ length: 5 }, (_, i) => JSON.parse(fs.readFileSync(path.join(dir, `${route.key}-run${i + 1}.json`), 'utf8')))
  const metrics = lhrs.map((lhr) => ({
    performance: lhr.categories.performance.score * 100,
    lcp: lhr.audits['largest-contentful-paint'].numericValue,
    tbt: lhr.audits['total-blocking-time'].numericValue,
    cls: lhr.audits['cumulative-layout-shift'].numericValue,
  }))
  const medLcp = median(metrics.map((m) => m.lcp))
  const medianIndex = metrics.reduce((best, m, i) => Math.abs(m.lcp - medLcp) < Math.abs(metrics[best].lcp - medLcp) ? i : best, 0)
  const representative = lhrs[medianIndex]

  console.log(`\n=== ${route.name} (${route.path}) ===`)
  console.log(`medians: performance=${round(median(metrics.map((m) => m.performance)))} lcp_ms=${round(medLcp)} tbt_ms=${round(median(metrics.map((m) => m.tbt)))} cls=${round(median(metrics.map((m) => m.cls)))}`)
  console.log(`representative_run=${medianIndex + 1} fetchTime=${representative.fetchTime}`)

  const groups = new Map()
  for (const lhr of lhrs) {
    for (const item of lhr.audits['mainthread-work-breakdown']?.details?.items ?? []) {
      if (!groups.has(item.group)) groups.set(item.group, [])
      groups.get(item.group).push(item.duration)
    }
  }
  const mt = [...groups.entries()]
    .map(([group, values]) => `${group}=${round(median(values))}ms`)
    .sort((a, b) => parseFloat(b.split('=')[1]) - parseFloat(a.split('=')[1]))
  console.log(`mainthread_medians: ${mt.join(' ')}`)

  const boot = new Map()
  for (const lhr of lhrs) {
    for (const item of lhr.audits['bootup-time']?.details?.items ?? []) {
      if (!boot.has(item.url)) boot.set(item.url, [])
      boot.get(item.url).push(item.total)
    }
  }
  const bootRows = [...boot.entries()]
    .map(([url, values]) => ({ url: url.replace(/https?:\/\/127\.0\.0\.1:\d+/, ''), total: round(median(values)) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)
  console.log(`bootup_medians: ${bootRows.map((r) => `${r.url}=${r.total}ms`).join(' | ')}`)

  const longTasks = representative.audits['long-tasks']?.details?.items ?? []
  console.log(`long_tasks representative: count=${longTasks.length} total_ms=${round(longTasks.reduce((sum, t) => sum + t.duration, 0))} top=${longTasks.slice(0, 4).map((t) => `${String(t.url).replace(/https?:\/\/127\.0\.0\.1:\d+/, '')}:${round(t.duration)}ms`).join(' | ')}`)

  const breakdown = representative.audits['lcp-breakdown-insight']?.details?.items ?? []
  const phases = breakdown.find((i) => i.type === 'table')?.items ?? []
  const node = breakdown.find((i) => i.type === 'node')
  console.log(`lcp_element=${node?.selector ?? 'not-reported'}`)
  console.log(`lcp_phases=${phases.map((p) => `${p.subpart}=${round(p.duration)}ms`).join(' | ')}`)

  const render = representative.audits['render-blocking-resources']
  if (render) console.log(`render_blocking score=${render.score ?? 'n/a'} display=${render.displayValue ?? 'n/a'}`)

  const network = (representative.audits['network-requests']?.details?.items ?? [])
    .map((r) => ({ url: String(r.url ?? '').replace(/https?:\/\/127\.0\.0\.1:\d+/, ''), transfer: r.transferSize ?? 0, resource: r.resourceSize ?? 0 }))
    .sort((a, b) => b.transfer - a.transfer)
    .slice(0, 8)
  console.log(`top_network: ${network.map((r) => `${r.url}:${r.transfer}B/${r.resource}B`).join(' | ')}`)
}
