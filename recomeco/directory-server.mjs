import { timingSafeEqual } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { directoryOf } from './directory-schema.mjs'

const token = process.env.RECOMECO_DIRECTORY_TOKEN
if (!token || token.length < 32) throw new Error('Configure RECOMECO_DIRECTORY_TOKEN com pelo menos 32 caracteres.')
const filename = process.env.RECOMECO_DIRECTORY_FILE || 'directory-data.json'
const limit = 2 * 1024 * 1024
let current = { revision: 0, directory: null }
try { current = JSON.parse(readFileSync(filename, 'utf8')) }
catch (error) { if (error.code !== 'ENOENT') throw error }

function authorized(request) {
  const provided = Buffer.from(request.headers.authorization || '')
  const expected = Buffer.from(`Bearer ${token}`)
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

const server = createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, If-Match')
  response.setHeader('Cache-Control', 'no-store')
  function send(status, data) {
    response.writeHead(status, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify(data))
  }
  if (request.url !== '/directory') return send(404, {})
  if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return }
  if (request.method === 'GET') return send(200, current)
  if (request.method !== 'PUT') return send(405, {})
  if (!authorized(request)) return send(401, {})

  let directory
  try {
    const chunks = []
    let size = 0
    for await (const chunk of request) {
      size += chunk.length
      if (size > limit) { send(413, {}); return }
      chunks.push(chunk)
    }
    directory = directoryOf(JSON.parse(Buffer.concat(chunks).toString('utf8')))
  } catch { return send(400, {}) }

  if (request.headers['if-match'] !== String(current.revision)) return send(412, {})
  const next = { revision: current.revision + 1, directory }
  try {
    writeFileSync(`${filename}.tmp`, JSON.stringify(next), { mode: 0o600 })
    renameSync(`${filename}.tmp`, filename)
  } catch { return send(500, {}) }
  current = next
  return send(200, current)
})

server.listen(Number(process.env.PORT || 8787), process.env.HOST || '127.0.0.1', () => console.log('Catálogo Recomeço disponível em /directory.'))

