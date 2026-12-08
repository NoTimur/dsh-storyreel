/**
 * Build StoryReel's two faces with esbuild.
 *
 *   lib/index.js   host plugin (ESM, DSH peers external, sharp external)
 *   lib/client.js  browser client bundle for DSH's module loader
 *
 * The client bundle keeps the closure-factory contract every DSH UI plugin
 * uses: `window.__ModuleLoader__.load({ id, factory: (require) => ... })`.
 * React and React DOM stay external because the DSH client runtime provides
 * them to plugins.
 */
import { build } from 'esbuild'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { builtinModules } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = new URL('..', import.meta.url)
const rootPath = fileURLToPath(root)
const packageJson = JSON.parse(await readFile(new URL('package.json', root), 'utf8'))
const id = packageJson.name

await rm(new URL('lib', root), { recursive: true, force: true })
await mkdir(new URL('lib', root), { recursive: true })

const hostExternals = [
  ...builtinModules.map(name => `node:${name}`),
  ...builtinModules,
  'sharp',
  'msedge-tts',
  ...Object.keys(packageJson.peerDependencies ?? {}),
]

await build({
  absWorkingDir: rootPath,
  entryPoints: ['src/host/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: false,
  legalComments: 'none',
  external: hostExternals,
  logLevel: 'info',
})

const client = await build({
  absWorkingDir: rootPath,
  entryPoints: ['src/client/index.tsx'],
  bundle: true,
  write: false,
  platform: 'browser',
  target: 'es2022',
  format: 'cjs',
  jsx: 'automatic',
  sourcemap: false,
  legalComments: 'none',
  external: ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client'],
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  logLevel: 'info',
})

const code = client.outputFiles[0]?.text
if (code === undefined) throw new Error('client build produced no JavaScript')

const indent = text => text.split('\n').map(line => (line === '' ? line : `    ${line}`)).join('\n')
const bundle = `window.__ModuleLoader__.load({
  id: ${JSON.stringify(id)},
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
${indent(code)}
    return module.exports;
  }
});
`
await writeFile(new URL('lib/client.js', root), bundle)
console.log(`built lib/index.js and lib/client.js for ${id}`)
