import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

// Include dynamic routes and fonts. Never cache API responses or session data.
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter(
    (f) =>
      f.isFile() &&
      /\.(js|css|html|woff2|png|webp|svg|webmanifest)$/.test(f.name) &&
      f.name !== 'sw.js',
  )
  .map((f) => (f.parentPath + '/' + f.name).replaceAll('\\', '/').replace(/^dist/, ''))
  .sort()
const version = createHash('sha256')
for (const path of files) version.update(path).update(await readFile('dist' + path))
const source = await readFile('scripts/worker.js', 'utf8')
const cache = 'workout-ui-' + version.update(source).digest('hex').slice(0, 16)
await writeFile(
  'dist/sw.js',
  'const CACHE=' + JSON.stringify(cache) + '\nconst FILES=' + JSON.stringify(files) + '\n' + source,
)
console.log('Caché de producción preparada con ' + files.length + ' archivos.')
