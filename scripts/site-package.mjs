import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { zipSync } from 'fflate'

const root = 'recomeco/dist'
const files = await readdir(root, { recursive: true, withFileTypes: true })
const packed = Object.fromEntries(await Promise.all(files.filter((entry) => entry.isFile()).map(async (entry) => {
  const fullPath = join(entry.parentPath, entry.name)
  return [relative(root, fullPath).replaceAll('\\', '/'), await readFile(fullPath)]
})))
if (!packed['manifest.json']) throw new Error('O build da extensão está incompleto.')
await writeFile('docs/recomeco-extension.zip', zipSync(packed))
