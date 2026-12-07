import { neon } from '@neondatabase/serverless'
import { timingSafeEqual } from 'node:crypto'
import { directoryOf } from '../recomeco/directory-schema.mjs'

let initialization

function initialize(sql) {
  initialization ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS recomeco_public_directory (
      singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
      revision integer NOT NULL,
      directory jsonb
    )`
    await sql`INSERT INTO recomeco_public_directory (singleton, revision) VALUES (true, 0)
      ON CONFLICT (singleton) DO NOTHING`
  })().catch((error) => { initialization = undefined; throw error })
  return initialization
}

function authorized(request) {
  const token = process.env.RECOMECO_DIRECTORY_TOKEN
  if (!token || token.length < 32) return false
  const provided = Buffer.from(request.headers.authorization || '')
  const expected = Buffer.from(`Bearer ${token}`)
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

export default async function handler(request, response) {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, If-Match')
  response.setHeader('Cache-Control', 'no-store')
  if (request.method === 'OPTIONS') return response.status(204).end()
  if (!['GET', 'PUT'].includes(request.method)) return response.status(405).json({})
  if (request.method === 'PUT' && !authorized(request)) return response.status(401).json({})

  const connection = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!connection) return response.status(503).json({ error: 'Catálogo ainda não configurado.' })
  let directory
  let revision
  if (request.method === 'PUT') {
    const match = request.headers['if-match']
    if (typeof match !== 'string' || !/^\d+$/.test(match) || Number(match) > 2147483646) return response.status(412).json({})
    revision = Number(match)
    try {
      const body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body
      if (Buffer.byteLength(JSON.stringify(body)) > 2 * 1024 * 1024) return response.status(413).json({})
      directory = directoryOf(body)
    } catch { return response.status(400).json({}) }
  }

  try {
    const sql = neon(connection)
    await initialize(sql)
    if (request.method === 'GET') {
      const [row] = await sql`SELECT revision, directory FROM recomeco_public_directory WHERE singleton`
      return response.status(200).json(row)
    }
    const [updated] = await sql`UPDATE recomeco_public_directory
      SET directory = ${JSON.stringify(directory)}::jsonb, revision = revision + 1
      WHERE singleton AND revision = ${revision}
      RETURNING revision, directory`
    return updated ? response.status(200).json(updated) : response.status(412).json({})
  } catch {
    console.error('Falha na operação do catálogo Recomeço.')
    return response.status(500).json({})
  }
}
