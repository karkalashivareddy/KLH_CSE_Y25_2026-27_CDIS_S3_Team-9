import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const css = await readFile(path.join(root, 'src/styles/tokens.css'), 'utf8')

function section(startPattern) {
  const start = css.search(startPattern)
  if (start < 0) throw new Error(`Token section not found: ${startPattern}`)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
  const tokens = {}
  for (const match of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6});/gi)) tokens[match[1]] = match[2]
  return tokens
}

const dark = section(/:root,\s*:root\[data-theme='dark'\]/)
const light = section(/:root\[data-theme='light'\]/)

function channel(value) {
  const normalized = value / 255
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4
}

function luminance(hex) {
  const value = hex.replace('#', '')
  const r = channel(parseInt(value.slice(0, 2), 16))
  const g = channel(parseInt(value.slice(2, 4), 16))
  const b = channel(parseInt(value.slice(4, 6), 16))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(a, b) {
  const first = luminance(a)
  const second = luminance(b)
  const lighter = Math.max(first, second)
  const darker = Math.min(first, second)
  return (lighter + 0.05) / (darker + 0.05)
}

const surfaces = ['bg-void', 'bg-base', 'surface-1', 'surface-2', 'surface-3']
const textTokens = ['text', 'text-2', 'text-3']
const accentTokens = ['primary', 'secondary', 'violet', 'success', 'warning', 'danger']
const contrastTokens = [
  ['primary-contrast', 'primary'],
  ['secondary-contrast', 'secondary'],
  ['success-contrast', 'success'],
  ['warning-contrast', 'warning'],
  ['danger-contrast', 'danger'],
]

const failures = []
let checked = 0

function check(theme, name, foreground, background, minimum) {
  const result = ratio(foreground, background)
  checked += 1
  const pass = result >= minimum
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${theme.padEnd(5)}  ${name.padEnd(34)}  ${result.toFixed(2)}:1 (min ${minimum}:1)`)
  if (!pass) failures.push(`${theme} ${name}: ${result.toFixed(2)}:1 < ${minimum}:1`)
}

for (const [theme, tokens] of [['dark', dark], ['light', light]]) {
  for (const surface of surfaces) {
    for (const text of textTokens) check(theme, `${text} on ${surface}`, tokens[text], tokens[surface], 4.5)
  }
  check(theme, 'primary on bg-base', tokens.primary, tokens['bg-base'], 4.5)
  for (const accent of accentTokens) check(theme, `${accent} icon on surface-1`, tokens[accent], tokens['surface-1'], 3)
  for (const [foreground, background] of contrastTokens) check(theme, `${foreground} on ${background}`, tokens[foreground], tokens[background], 4.5)
}

console.log(`\nChecked ${checked} pairs; ${failures.length} failure(s).`)
if (failures.length > 0) {
  console.error(failures.join('\n'))
  process.exit(1)
}
