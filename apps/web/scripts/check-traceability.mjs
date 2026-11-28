import { readFileSync } from 'node:fs'
import path from 'node:path'

const file = path.resolve(process.cwd(), '../..', 'docs/qa/TRACEABILITY.md')
const text = readFileSync(file, 'utf8')
const rows = []
for (const line of text.split(/\r?\n/)) {
  const match = line.match(/^\|\s*(REQ-\d{3})\s*\|/)
  if (!match) continue
  const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
  rows.push({ id: match[1], cells })
}

const problems = []
if (rows.length !== 63) problems.push(`expected 63 requirement rows, found ${rows.length}`)
const statuses = new Map()
for (const { id, cells } of rows) {
  if (cells.length !== 5) problems.push(`${id}: expected 5 cells, found ${cells.length}`)
  if (cells.some((cell) => cell.length === 0 || cell === '—')) problems.push(`${id}: empty cell`)
  const status = cells[4]
  statuses.set(status, (statuses.get(status) ?? 0) + 1)
  if (!['Pass', 'Blocked'].includes(status)) problems.push(`${id}: status is ${status || 'empty'}`)
  if (status === 'Blocked' && !cells[3].includes('BLOCKED locally / CI required')) {
    problems.push(`${id}: Blocked status must state “BLOCKED locally / CI required” in evidence`)
  }
}

const summary = [...statuses].map(([status, count]) => `${status}=${count}`).join(', ')
if (problems.length) {
  console.error(`TRACEABILITY FAIL — ${summary}`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}
console.log(`TRACEABILITY OK — ${summary}; every cell complete; blocked rows explicitly documented`)
