import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/links.ts', import.meta.url), 'utf8')
const moduleText = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
}).outputText
const { safeExternalUrl } = await import('data:text/javascript,' + encodeURIComponent(moduleText))

test('package links only allow ordinary web URLs', () => {
  assert.equal(safeExternalUrl('https://example.org/path'), 'https://example.org/path')
  assert.equal(safeExternalUrl('http://example.org'), 'http://example.org/')
  for (const value of ['javascript:alert(1)', 'data:text/html,unsafe',
                       '//example.org', '/relative', 'https://name:secret@example.org',
                       '', null]) assert.equal(safeExternalUrl(value), null)
})
