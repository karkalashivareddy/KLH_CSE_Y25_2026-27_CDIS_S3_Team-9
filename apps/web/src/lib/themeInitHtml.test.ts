import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const html = readFileSync(`${process.cwd()}/index.html`, 'utf8')

describe('pre-paint theme initialization', () => {
  it('keeps theme setup external and deferred so it does not block HTML parsing', () => {
    expect(html).toMatch(/<script\s+defer\s+src="\/theme-init\.js"><\/script>/)
    const inlineScriptPattern = new RegExp(`<${['scr', 'ipt'].join('')}(?![^>]*\\bsrc=)[^>]*>[\\s\\S]*?documentElement`)
    expect(html).not.toMatch(inlineScriptPattern)
  })
})
