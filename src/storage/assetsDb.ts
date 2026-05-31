import { openDB } from 'idb'
import type { TLAsset, TLAssetId, TLEditorSnapshot } from 'tldraw'

const DB_NAME = 'canvas-studio-lite-storage'
const DB_VERSION = 1
const ASSET_STORE = 'assets'
const SESSION_STORE = 'session'
const SESSION_KEY = 'latest-session'
const PROJECT_SNAPSHOT_KEY = 'latest-project-snapshot'

export type StoredAssetRecord = {
  id: TLAssetId
  name: string
  src: string
  width: number
  height: number
  mimeType: string
  size: number
  originalName: string
  savedAt: number
}

type SessionSnapshot = {
  updatedAt: number
  assetCount: number
}

type ProjectSnapshotRecord = {
  updatedAt: number
  snapshot: TLEditorSnapshot
}

const dbPromise = openDB(DB_NAME, DB_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(ASSET_STORE)) {
      db.createObjectStore(ASSET_STORE, { keyPath: 'id' })
    }

    if (!db.objectStoreNames.contains(SESSION_STORE)) {
      db.createObjectStore(SESSION_STORE)
    }
  },
})

export async function saveAssetRecord(record: StoredAssetRecord) {
  const db = await dbPromise
  await db.put(ASSET_STORE, record)
  const count = await db.count(ASSET_STORE)
  await db.put(
    SESSION_STORE,
    {
      updatedAt: Date.now(),
      assetCount: count,
    } satisfies SessionSnapshot,
    SESSION_KEY,
  )
}

export async function getStoredAssets() {
  const db = await dbPromise
  return db.getAll(ASSET_STORE) as Promise<StoredAssetRecord[]>
}

export async function getLatestSessionSnapshot() {
  const db = await dbPromise
  return (await db.get(SESSION_STORE, SESSION_KEY)) as SessionSnapshot | undefined
}

export async function saveProjectSnapshot(snapshot: TLEditorSnapshot) {
  const db = await dbPromise
  await db.put(
    SESSION_STORE,
    {
      updatedAt: Date.now(),
      snapshot,
    } satisfies ProjectSnapshotRecord,
    PROJECT_SNAPSHOT_KEY,
  )
}

export async function getLatestProjectSnapshot() {
  const db = await dbPromise
  return (await db.get(SESSION_STORE, PROJECT_SNAPSHOT_KEY)) as ProjectSnapshotRecord | undefined
}

export async function clearLatestProjectSnapshot() {
  const db = await dbPromise
  await db.delete(SESSION_STORE, PROJECT_SNAPSHOT_KEY)
}

export function toTlAsset(record: StoredAssetRecord): TLAsset {
  return {
    id: record.id,
    type: 'image',
    typeName: 'asset',
    props: {
      name: record.name,
      src: record.src,
      w: record.width,
      h: record.height,
      mimeType: record.mimeType,
      isAnimated: false,
    },
    meta: {
      size: record.size,
      originalName: record.originalName,
      savedAt: record.savedAt,
    },
  }
}

export function isImageSurfaceSnapshotShape(shape: { type?: string; props?: Record<string, unknown> }) {
  return shape.type === 'image-surface' && typeof shape.props?.assetId === 'string'
}
