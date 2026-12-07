import type { Community } from './community'

export type PublicDirectory = Pick<Community, 'clinics' | 'groups' | 'professionals' | 'catalog' | 'message' | 'messageDate' | 'messages'>
export type DirectorySnapshot = { revision: number; directory: PublicDirectory | null }

export const directoryEndpoint = import.meta.env.VITE_RECOMECO_DIRECTORY_URL?.trim()
export const directoryTokenKey = 'recomeco:diretorio-chave'
const cacheKey = `recomeco:catalogo-compartilhado:${directoryEndpoint}`

export function cachedDirectory(): DirectorySnapshot | undefined {
  if (!directoryEndpoint) return undefined
  try { return JSON.parse(localStorage.getItem(cacheKey) || 'null') || undefined }
  catch { return undefined }
}

export function cacheDirectory(snapshot: DirectorySnapshot) {
  try { localStorage.setItem(cacheKey, JSON.stringify(snapshot)) }
  catch { /* The open panel still has the current catalogue in memory. */ }
}

export function publicDirectory(data: Community): PublicDirectory {
  const { clinics, groups, professionals, catalog, message, messageDate, messages } = data
  return { clinics: clinics.filter((clinic) => clinic.approved), groups, professionals, catalog, message, messageDate, messages }
}

export async function readDirectory(signal: AbortSignal): Promise<DirectorySnapshot> {
  const response = await fetch(directoryEndpoint, { cache: 'no-store', signal })
  if (!response.ok) throw new Error('Não foi possível consultar o catálogo compartilhado.')
  const snapshot: DirectorySnapshot = await response.json()
  if (!Number.isInteger(snapshot.revision)) throw new Error('Resposta inválida do catálogo compartilhado.')
  return snapshot
}

export async function publishDirectory(directory: PublicDirectory, revision: number, token: string): Promise<DirectorySnapshot> {
  const response = await fetch(directoryEndpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'If-Match': String(revision) },
    body: JSON.stringify(directory),
    signal: AbortSignal.timeout(10_000),
  })
  if (response.status === 401) throw new Error('A chave de publicação é inválida.')
  if (response.status === 412) throw new Error('Outro administrador atualizou o catálogo. Aguarde a atualização e revise o cadastro antes de tentar novamente.')
  if (!response.ok) throw new Error('Não foi possível publicar no catálogo compartilhado.')
  return response.json()
}
