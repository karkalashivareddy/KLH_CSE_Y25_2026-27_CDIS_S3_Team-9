import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { safeReturnPath } from './lib/safe-redirect'

const root = process.cwd()

describe('same-origin redirect safety', () => {
  it('preserves a same-origin path with search and hash', () => {
    expect(safeReturnPath('/orders?page=2#details')).toBe('/orders?page=2#details')
  })

  it('rejects absolute, protocol-relative and backslash paths', () => {
    expect(safeReturnPath('https://example.test/steal')).toBe('/account')
    expect(safeReturnPath('//example.test/steal')).toBe('/account')
    expect(safeReturnPath('/\\example.test')).toBe('/account')
    expect(safeReturnPath(undefined)).toBe('/account')
  })
})

describe('browser storage hygiene', () => {
  it('does not persist tokens, secrets, passwords or session IDs', () => {
    const files = ['src/api.ts', 'src/auth.tsx', 'src/App.tsx']
    for (const file of files) {
      const source = readFileSync(path.resolve(root, file), 'utf8')
      expect(source).not.toMatch(/localStorage\.(?:setItem|getItem)\([^\n]*(?:token|secret|password|sessionId)/i)
      expect(source).not.toMatch(/sessionStorage\.(?:setItem|getItem)\([^\n]*(?:token|secret|password|sessionId)/i)
    }
  })
})
