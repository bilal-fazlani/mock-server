import fs from 'node:fs'
import { builtinModules } from 'node:module'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// A 'use client' module — and everything it imports, transitively — is bundled
// for the browser. If that graph reaches a Node builtin, the result depends on
// which builtin and which bundler mode:
//
// - `node:net` (no browser polyfill): `next dev` fails the whole page with
//   Turbopack's "Code generation for chunk item errored … does not support
//   external modules (request: node:net)". `next build` can still pass, because
//   production tree-shaking drops the unused import — so CI stays green while
//   the page is broken for anyone running `npm run dev`. /profiles/new shipped
//   that way: ScenarioConfig → scenarios.ts → config.ts → bind-address.ts.
// - `node:crypto` and friends (polyfilled): both modes build, but the page
//   ships a ~460 KB crypto-browserify chunk for code it never runs
//   (scenarios.ts → client-identity.ts did this).
//
// Neither failure shows up in `npm test` or `next build`, so this walks the
// import graph from source instead. Type-only imports are skipped — they are
// erased before bundling — and so is the inside of a 'use server' module: the
// client bundle gets only an RPC stub for a server action, never its imports.
const SRC_DIR = path.join(__dirname, '..', '..', 'src')
const RESOLVE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs']
const NODE_BUILTINS = new Set(builtinModules)

function sourceFilesUnder(dir: string): string[] {
  const files: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...sourceFilesUnder(full))
    else if (/\.(tsx?|jsx?|mjs)$/.test(entry.name)) files.push(full)
  }
  return files
}

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
}

function directive(source: ts.SourceFile): string | null {
  const first = source.statements[0]
  return first !== undefined && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression)
    ? first.expression.text
    : null
}

// `import type …`, and `import { type A, type B }` with nothing else, are
// erased entirely; a bundler never follows them.
function isTypeOnlyImport(node: ts.ImportDeclaration): boolean {
  const clause = node.importClause
  if (!clause) return false // side-effect import: `import './x'`
  if (clause.isTypeOnly) return true
  if (clause.name) return false
  const bindings = clause.namedBindings
  if (!bindings || ts.isNamespaceImport(bindings)) return false
  return bindings.elements.length > 0 && bindings.elements.every((e) => e.isTypeOnly)
}

function isTypeOnlyExport(node: ts.ExportDeclaration): boolean {
  if (node.isTypeOnly) return true
  const clause = node.exportClause
  return (
    clause !== undefined &&
    ts.isNamedExports(clause) &&
    clause.elements.length > 0 &&
    clause.elements.every((e) => e.isTypeOnly)
  )
}

/** Specifiers this module pulls in at runtime. */
function runtimeImports(source: ts.SourceFile): string[] {
  const specifiers: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!isTypeOnlyImport(node)) specifiers.push(node.moduleSpecifier.text)
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      if (!isTypeOnlyExport(node)) specifiers.push(node.moduleSpecifier.text)
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0].text)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return specifiers
}

function isNodeBuiltin(specifier: string): boolean {
  return specifier.startsWith('node:') || NODE_BUILTINS.has(specifier.split('/')[0])
}

/** Resolves a project-local specifier to a file, or null for a package import. */
function resolveLocal(from: string, specifier: string): string | null {
  let base: string
  if (specifier.startsWith('.')) base = path.resolve(path.dirname(from), specifier)
  else if (specifier.startsWith('@/')) base = path.join(SRC_DIR, specifier.slice(2))
  else return null
  const candidates = [
    base,
    ...RESOLVE_EXTENSIONS.map((ext) => base + ext),
    ...RESOLVE_EXTENSIONS.map((ext) => path.join(base, 'index' + ext)),
  ]
  const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile())
  if (!found) throw new Error(`cannot resolve '${specifier}' from ${path.relative(SRC_DIR, from)}`)
  return found
}

/**
 * Breadth-first walk of `entry`'s runtime import graph. Returns one import chain
 * per Node builtin reached (shortest path), e.g.
 * `app/x.tsx → lib/y.ts → node:net`.
 */
function builtinChains(entry: string): string[] {
  const chains: string[] = []
  const parent = new Map<string, string | null>([[entry, null]])
  const queue = [entry]
  const label = (file: string) => path.relative(SRC_DIR, file)
  const chainTo = (file: string) => {
    const parts: string[] = []
    for (let at: string | null = file; at !== null; at = parent.get(at) ?? null) parts.unshift(label(at))
    return parts
  }
  while (queue.length > 0) {
    const file = queue.shift()!
    if (/\.json$/.test(file)) continue
    const source = parse(file)
    if (file !== entry && directive(source) === 'use server') continue
    for (const specifier of runtimeImports(source)) {
      if (isNodeBuiltin(specifier)) {
        chains.push([...chainTo(file), specifier].join(' → '))
        continue
      }
      const next = resolveLocal(file, specifier)
      if (next && !parent.has(next)) {
        parent.set(next, file)
        queue.push(next)
      }
    }
  }
  return chains
}

describe('client bundle never reaches a Node builtin', () => {
  const clientModules = sourceFilesUnder(SRC_DIR).filter((f) => directive(parse(f)) === 'use client')

  it('finds the client modules', () => {
    // The profile form is the one that broke; if the walk stops finding it,
    // the guard has silently stopped guarding.
    expect(clientModules.map((f) => path.relative(SRC_DIR, f))).toContain(
      path.join('app', '(ui)', 'profiles', 'ScenarioConfig.tsx'),
    )
  })

  it.each(clientModules.map((f) => [path.relative(SRC_DIR, f), f]))(
    '%s imports no Node builtin, directly or transitively',
    (_rel, file) => {
      expect(builtinChains(file)).toEqual([])
    },
  )
})

describe('import graph walker', () => {
  const imports = (code: string) =>
    runtimeImports(ts.createSourceFile('x.ts', code, ts.ScriptTarget.Latest, true))

  it('follows value imports, re-exports, side-effect and dynamic imports', () => {
    expect(
      imports(`
        import a from './a'
        import { b, type B } from './b'
        import './c'
        export { d } from './d'
        export * from './e'
        const f = () => import('./f')
      `),
    ).toEqual(['./a', './b', './c', './d', './e', './f'])
  })

  it('skips imports the compiler erases', () => {
    expect(
      imports(`
        import type { A } from './a'
        import { type B } from './b'
        export type { C } from './c'
        export { type D } from './d'
      `),
    ).toEqual([])
  })

  it('recognises builtins with and without the node: prefix', () => {
    expect(isNodeBuiltin('node:net')).toBe(true)
    expect(isNodeBuiltin('crypto')).toBe(true)
    expect(isNodeBuiltin('fs/promises')).toBe(true)
    expect(isNodeBuiltin('lucide-react')).toBe(false)
    expect(isNodeBuiltin('./net')).toBe(false)
  })
})
