/* global document, getComputedStyle, innerHeight, innerWidth, scrollTo */
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'

const baseUrl = process.env.APP_URL ?? 'http://127.0.0.1:4173'
const output = path.resolve(process.cwd(), '../../docs/implementation/evidence/aurora/review')
await mkdir(output, { recursive: true })

const browser = await chromium.launch({ headless: true })
const failures = []
for (const [name, width, height, route] of [
  ['home-desktop', 1440, 1000, '/'],
  ['home-mobile', 390, 844, '/'],
  ['catalog-desktop', 1440, 1000, '/catalog'],
  ['catalog-mobile', 390, 844, '/catalog'],
  ['login-mobile', 390, 844, '/login'],
]) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' })
  page.on('pageerror', error => failures.push(`${name}: ${error.message}`))
  await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(350)
  if (name === 'home-desktop') {
    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < pageHeight; y += 600) {
      await page.evaluate(position => scrollTo(0, position), y)
      await page.waitForTimeout(100)
    }
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(600)
  }
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: name === 'home-desktop' })
  const metrics = await page.evaluate(() => {
    const header = document.querySelector('.site-header')
    const nav = document.querySelector('.department-nav')
    const cards = [...document.querySelectorAll('.rc-product-card')].slice(0, 8)
    return {
      title: document.title,
      viewport: [innerWidth, innerHeight],
      documentWidth: document.documentElement.scrollWidth,
      header: header?.getBoundingClientRect().toJSON(),
      pageContent: document.querySelector('.page-content')?.getBoundingClientRect().toJSON(),
      pageContentStyle: document.querySelector('.page-content') && {
        maxWidth: getComputedStyle(document.querySelector('.page-content')).maxWidth,
        width: getComputedStyle(document.querySelector('.page-content')).width,
        padding: getComputedStyle(document.querySelector('.page-content')).paddingInline,
      },
      departmentNav: nav && {
        display: getComputedStyle(nav).display,
        bounds: nav.getBoundingClientRect().toJSON(),
        links: [...nav.querySelectorAll('a')].map(link => link.textContent.trim()),
      },
      cardWidths: cards.map(card => Math.round(card.getBoundingClientRect().width)),
      visibleImageSources: [...document.querySelectorAll('.rc-card-image')].slice(0, 8).map(image => image.getAttribute('src')),
      conceptArtworkCount: document.querySelectorAll('.product-placeholder').length,
      filtersOpen: document.querySelector('.aurora-filter-panel')?.hasAttribute('open'),
      sectionSurfaces: ['.home-campaign-copy', '.home-departments', '.home-featured-heading', '.travel-edit', '.site-footer']
        .map(selector => [selector, getComputedStyle(document.querySelector(selector) ?? document.body).backgroundColor]),
    }
  })
  console.log(name, JSON.stringify(metrics))
  if (name === 'catalog-desktop') {
    await page.getByRole('link', { name: 'Active Bottle carrier' }).first().click()
    await page.waitForLoadState('networkidle')
    await page.getByRole('heading', { name: 'Active Bottle carrier' }).waitFor({ state: 'visible' })
    await page.getByRole('heading', { name: 'Product overview' }).waitFor({ state: 'visible' })
    await page.screenshot({ path: path.join(output, 'product-detail-desktop.png'), fullPage: true })
    await page.goBack({ waitUntil: 'networkidle' })
    await page.locator('#site-search').fill('Active')
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(output, 'search-suggestions.png') })
    await page.locator('.department-more summary').click()
    await page.waitForTimeout(250)
    await page.screenshot({ path: path.join(output, 'mega-menu.png') })
    await page.evaluate(() => scrollTo(0, 700))
    await page.waitForTimeout(180)
    await page.screenshot({ path: path.join(output, 'catalog-scrolled.png') })
    console.log('sticky-after-scroll', JSON.stringify(await page.locator('.site-header').evaluate(element => ({
      bounds: element.getBoundingClientRect().toJSON(),
      declaredHeight: getComputedStyle(element).height,
    }))))
  }
  if (name === 'login-mobile') {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await page.waitForTimeout(350)
    await page.screenshot({ path: path.join(output, 'mobile-navigation.png') })
    await page.getByText('Shop departments').click()
    await page.waitForTimeout(250)
    console.log('mobile-department-count', await page.getByRole('navigation', { name: 'Shop departments' }).getByRole('link').count())
  }
  await page.close()
}
const homeMotion = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
await homeMotion.goto(`${baseUrl}/`, { waitUntil: 'networkidle' })
await homeMotion.evaluate(() => scrollTo(0, 760))
await homeMotion.waitForTimeout(700)
const revealMetrics = await homeMotion.locator('.store-home').evaluate(root => [...root.querySelectorAll('[data-reveal]')].map(element => ({
  name: element.className,
  revealed: element.classList.contains('is-revealed'),
  opacity: getComputedStyle(element).opacity,
  transform: getComputedStyle(element).transform,
})))
console.log('home-reveal', JSON.stringify(revealMetrics))
const firstCard = homeMotion.locator('.rc-product-card').first()
if (await firstCard.count()) {
  const before = await firstCard.locator('img').evaluate(element => getComputedStyle(element).transform)
  await firstCard.hover()
  await homeMotion.waitForTimeout(360)
  const after = await firstCard.locator('img').evaluate(element => getComputedStyle(element).transform)
  console.log('product-hover', JSON.stringify({ before, after }))
}
await homeMotion.screenshot({ path: path.join(output, 'home-scrolled-reveals.png'), fullPage: false })
await homeMotion.close()
const reducedMotion = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
await reducedMotion.goto(`${baseUrl}/`, { waitUntil: 'networkidle' })
await reducedMotion.evaluate(() => scrollTo(0, 700))
await reducedMotion.waitForTimeout(180)
const reducedMetrics = await reducedMotion.locator('.store-home').evaluate(root => [...root.querySelectorAll('[data-reveal]')].map(element => ({
  name: element.className,
  opacity: getComputedStyle(element).opacity,
  transitionDuration: getComputedStyle(element).transitionDuration,
})))
console.log('reduced-motion', JSON.stringify(reducedMetrics))
await reducedMotion.screenshot({ path: path.join(output, 'home-mobile-reduced-motion.png'), fullPage: false })
await reducedMotion.close()
const responsive = await browser.newPage({ viewport: { width: 320, height: 800 } })
await responsive.goto(`${baseUrl}/catalog`, { waitUntil: 'networkidle' })
for (const width of [320, 360, 390, 430, 600, 768, 850, 1024, 1280, 1440, 1920]) {
  await responsive.setViewportSize({ width, height: 900 })
  const metrics = await responsive.evaluate(() => {
    const header = document.querySelector('.site-header')?.getBoundingClientRect()
    const nav = document.querySelector('.department-nav')?.getBoundingClientRect()
    const page = document.querySelector('.page-content')?.getBoundingClientRect()
    const grid = document.querySelector('.rc-product-grid')
    const card = grid?.querySelector('.rc-product-card')?.getBoundingClientRect()
    return {
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      headerBottom: header?.bottom,
      departmentBottom: nav?.height ? nav.bottom : header?.bottom,
      pageBounds: page && { x: page.x, width: page.width },
      cardWidth: card?.width,
      photoOverflow: Boolean(card && card.right > innerWidth),
    }
  })
  console.log('responsive', JSON.stringify(metrics))
}
await responsive.close()
console.log('page-errors', JSON.stringify(failures))
await browser.close()
