import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// Evaluate repo scripts together in one sandbox; return the named globals.
export function load(files, exportNames, stubs = {}) {
  const src = files.map(f => readFileSync(join(ROOT, f), 'utf8')).join('\n;\n')
  return vm.runInNewContext(`${src}\n;({${exportNames.join(',')}})`, stubs)
}

// Minimal browser stubs so renderer.js can be loaded in node.
export function browserStubs(extra = {}) {
  const el = () => ({ classList: { toggle() {}, add() {}, remove() {} }, appendChild() {}, remove() {}, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} })
  return {
    console,
    localStorage: { getItem: () => null, setItem() {} },
    document: { addEventListener() {}, documentElement: el(), querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: el, body: el() },
    navigator: {},
    IntersectionObserver: class { observe() {} disconnect() {} },
    VIZ: {},
    PLAN: { meta: { title: 'T', subtitle: 's', context: 'c' }, quality_refs: [], modules: [] },
    PLAN_VI: null,
    ...extra,
  }
}
