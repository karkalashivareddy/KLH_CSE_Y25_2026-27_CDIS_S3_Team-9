import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const themeInitPath = fileURLToPath(new URL('../public/theme-init.js', import.meta.url))
const themeInit = await readFile(themeInitPath, 'utf8')

test('sets responsive hero preload hints before href can start the request', () => {
  const heroBlock = themeInit.match(/if\s*\(window\.location\.pathname\s*===\s*'\/'\s*\)\s*\{([\s\S]*?)\n\s*\}/)?.[1]
  assert.ok(heroBlock, 'homepage hero preload block exists')

  const responsiveHints = heroBlock.indexOf("heroImage.setAttribute('imagesrcset'")
  const sizesHint = heroBlock.indexOf("heroImage.setAttribute('imagesizes'")
  const priorityHint = heroBlock.indexOf("heroImage.setAttribute('fetchpriority'")
  const href = heroBlock.indexOf("heroImage.href = '/images/hero/aurora-signature-campaign-1200.webp'")
  const append = heroBlock.indexOf('document.head.appendChild(heroImage)')

  assert.ok(responsiveHints >= 0, 'responsive srcset hint is set')
  assert.ok(sizesHint > responsiveHints, 'sizes follows srcset')
  assert.ok(priorityHint > sizesHint, 'priority follows responsive hints')
  assert.ok(href > priorityHint, 'href is set after preload hints')
  assert.ok(append > href, 'link is appended after href')
})
