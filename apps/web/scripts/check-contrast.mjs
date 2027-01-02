import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const css = await readFile(path.join(root, 'src/styles/tokens.css'), 'utf8')
const collectionCss = await readFile(path.join(root, 'src/pages/routes-collections.css'), 'utf8')
const auroraCss = await readFile(path.join(root, 'src/styles/aurora.css'), 'utf8')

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

function normalizedSelector(value) {
  return value.trim().replace(/\s*>\s*/g, '>').replace(/\s+/g, ' ')
}

function declaration(source, selector, property) {
  const wanted = normalizedSelector(selector)
  const escapedProperty = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const propertyPattern = new RegExp(`(?:^|;)\\s*${escapedProperty}\\s*:\\s*([^;]+)`, 'i')
  const values = []

  for (const match of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].split(',').map(normalizedSelector)
    if (!selectors.includes(wanted)) continue
    const result = match[2].match(propertyPattern)
    if (result) values.push(result[1].trim())
  }

  if (values.length === 0) throw new Error(`Missing ${property} declaration for selector ${selector}`)
  return values.at(-1)
}

function declaredColor(source, selector, property, variableSource = source, variableSelector = selector) {
  let value = declaration(source, selector, property)
  const variable = value.match(/^var\((--[a-z0-9-]+)\)$/i)
  if (variable) value = declaration(variableSource, variableSelector, variable[1])
  if (!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(value)) {
    throw new Error(`Expected a hex color for ${property} on ${selector}; found ${value}`)
  }
  if (value.length === 4) value = `#${[...value.slice(1)].map((channel) => `${channel}${channel}`).join('')}`
  return value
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

const componentPairs = [
  {
    name: 'collection index eyebrow on tile',
    foreground: declaredColor(collectionCss, '.collection-tile-copy .collection-eyebrow', 'color'),
    background: declaredColor(collectionCss, '.collection-tile', 'background'),
  },
  {
    name: 'collection detail breadcrumb on storefront',
    foreground: declaredColor(collectionCss, '.collection-breadcrumb', 'color'),
    background: declaredColor(auroraCss, '.aurora-store', 'background', auroraCss, '.aurora-store'),
  },
  {
    name: 'collection product metadata on card',
    foreground: declaredColor(collectionCss, '.collection-product-copy > span', 'color'),
    background: declaredColor(collectionCss, '.collection-product', 'background'),
  },
  {
    name: 'gallery lightbox disclosure on panel',
    foreground: declaredColor(auroraCss, '.rc-gallery-lightbox-panel p span', 'color'),
    background: declaredColor(auroraCss, '.rc-gallery-lightbox-panel', 'background'),
  },
]

for (const pair of componentPairs) check('component', pair.name, pair.foreground, pair.background, 4.5)

console.log(`\nChecked ${checked} pairs; ${failures.length} failure(s).`)
if (failures.length > 0) {
  console.error(failures.join('\n'))
  process.exit(1)
}
