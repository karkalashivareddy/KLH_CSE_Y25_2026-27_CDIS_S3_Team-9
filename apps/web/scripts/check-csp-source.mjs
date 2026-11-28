import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const distArg = process.argv.find((arg) => arg.startsWith('--dist='))
const distDir = path.resolve(root, distArg ? distArg.slice('--dist='.length) : 'dist')

const sourceRoots = [path.join(root, 'src'), path.join(root, 'index.html'), path.join(root, 'public')]
const allowedExternalPattern = /https:\/\/(?:[\w.-]+\.)?(?:unsplash\.com|pexels\.com|picsum\.photos)\b/i
const forbidden = [
  { name: 'inline script tag', re: /<script(?![^>]*\bsrc=)[^>]*>/i, sourceOnly: false, skipDistJs: true },
  { name: 'inline style tag', re: /<style\b/i, sourceOnly: false, skipDistJs: true },
  { name: 'style attribute', re: /\bstyle\s*=\s*["']/i, sourceOnly: false, skipDistJs: true },
  { name: 'event handler attribute', re: /\bon[a-z]+\s*=\s*["']/i, sourceOnly: false, skipDistJs: true },
  { name: 'javascript: URL', re: /\bjavascript\s*:/i, sourceOnly: false, skipDistJs: true },
  { name: 'eval(', re: /\beval\s*\(/, sourceOnly: false, skipDistJs: true },
  { name: 'new Function', re: /\bnew\s+Function\s*\(/, sourceOnly: false, skipDistJs: true },
  { name: 'unsafe-inline', re: /unsafe-inline/i, sourceOnly: false, skipDistJs: false },
  { name: 'unsafe-eval', re: /unsafe-eval/i, sourceOnly: false, skipDistJs: false },
  { name: 'CSS inline style prop in source', re: /style=\{\{/, sourceOnly: true, skipDistJs: true },
]

async function walk(target) {
  const info = await stat(target)
  if (info.isDirectory()) {
    const entries = await readdir(target, { withFileTypes: true })
    const nested = await Promise.all(entries.map((entry) => walk(path.join(target, entry.name))))
    return nested.flat()
  }
  return [target]
}

function isTextFile(file) {
  return /\.(?:[cm]?[jt]sx?|json|html|css|svg|md|webmanifest|txt|mjs)$/.test(file)
}

function lineFromIndex(text, index) {
  return text.slice(0, index).split(/\r?\n/).length
}

function shouldSkipMatch(file, name, text, matchIndex) {
  const normalized = file.replaceAll('\\', '/')
  const inDist = normalized.includes('/dist/')
  const isJsAsset = /\.(?:[cm]?js)$/.test(normalized)
  const line = text.slice(text.lastIndexOf('\n', matchIndex) + 1, text.indexOf('\n', matchIndex) === -1 ? text.length : text.indexOf('\n', matchIndex))
  if (inDist && isJsAsset && ['inline script tag', 'inline style tag', 'style attribute', 'event handler attribute', 'javascript: URL', 'eval(', 'new Function', 'CSS inline style prop in source'].includes(name)) {
    return true
  }
  if (name === 'style attribute' && /<script[^>]*\bsrc=/.test(line)) return false
  if (name === 'style attribute' && /http-equiv=|content=|viewport|theme-color|charset/i.test(line)) return true
  return false
}

function checkExternalHosts(file, text, violations) {
  const urlMatches = text.matchAll(/https?:\/\/[^\s"'`)<]+/gi)
  for (const match of urlMatches) {
    const value = match[0]
    if (allowedExternalPattern.test(value)) continue
    if (/^https:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.|unpkg\.com|jsdelivr\.net)/i.test(value)) {
      violations.push({ file, line: lineFromIndex(text, match.index ?? 0), rule: 'external host', detail: value })
    }
  }
}

async function scanFiles(files, violations, includeExternalHostCheck) {
  for (const file of files) {
    if (!isTextFile(file)) continue
    const text = await readFile(file, 'utf8')
    for (const rule of forbidden) {
      const normalized = file.replaceAll('\\', '/')
      if (rule.sourceOnly && !normalized.includes('/src/')) continue
      const re = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : `${rule.re.flags}g`)
      for (const match of text.matchAll(re)) {
        const idx = match.index ?? 0
        if (shouldSkipMatch(file, rule.name, text, idx)) continue
        if (rule.name === 'inline script tag' && /src=["']\/theme-init\.js["']/.test(match[0])) continue
        violations.push({ file, line: lineFromIndex(text, idx), rule: rule.name, detail: match[0].slice(0, 80) })
      }
    }
    if (includeExternalHostCheck) checkExternalHosts(file, text, violations)
  }
}

const violations = []
const sourceFiles = (await Promise.all(sourceRoots.map(async (target) => {
  try { return await walk(target) } catch { return [] }
}))).flat()
await scanFiles(sourceFiles, violations, true)

try {
  const distFiles = await walk(distDir)
  await scanFiles(distFiles, violations, true)
} catch {
  // dist may not exist in local source-only checks
}

if (violations.length > 0) {
  console.error('CSP/source policy violations found:')
  for (const violation of violations) {
    console.error(`- ${path.relative(root, violation.file)}:${violation.line} [${violation.rule}] ${violation.detail}`)
  }
  process.exit(1)
}

console.log(`CSP/source check passed. Scanned ${sourceFiles.length} source files${distArg ? ` and dist ${distDir}` : ''}.`)