// Fails if an API key, or the name of its variable, is in anything the browser can receive,
// or if a key is in any project file other than .env.local. Prints file names only, never a key.
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const local = path.join(root, '.env.local') // on GitHub Actions the keys come from the environment instead
const keys = [...new Set([
  ...(fs.existsSync(local) ? fs.readFileSync(local, 'utf8').split(/\r?\n/) : [])
    .map((l) => l.match(/^\s*(\w+)\s*=\s*(.+?)\s*$/)).filter(Boolean).map((m) => m[2].replace(/^["']|["']$/g, '')),
  process.env.GENRANK_API_KEY, process.env.TOUR_API_KEY,
].filter(Boolean))]
const files = (dir, skip = []) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (skip.includes(e.name) ? [] : e.isDirectory() ? files(path.join(dir, e.name), skip) : [path.join(dir, e.name)]))
const holds = (f, words) => { const t = fs.readFileSync(f); return words.some((w) => t.includes(w)) }

const browser = files(path.join(root, '.next', 'static'))
const pages = files(path.join(root, '.next', 'server', 'app')).filter((f) => /\.(html|rsc|body|txt|xml)$/.test(f))
const source = files(root, ['node_modules', '.next', '.env.local', '.git'])
const bad = [
  ...[...browser, ...pages].filter((f) => holds(f, [...keys, 'GENRANK_API_KEY', 'TOUR_API_KEY'])),
  ...source.filter((f) => holds(f, keys)),
]
console.log(`keys: ${keys.length}, browser files: ${browser.length}, prebuilt pages: ${pages.length}, project files: ${source.length}`)
if (!keys.length || !browser.length || !pages.length) { console.error('nothing to check; run the build first'); process.exit(1) }
if (bad.length) { console.error('KEY FOUND IN:\n' + bad.join('\n')); process.exit(1) }
console.log('no key found')
