// Stand-in `Storage` (apps/api/src/platform/storage.ts) that keeps objects in memory: no bucket, no network.
import { Readable } from 'node:stream'

export const memoryStorage = () => {
  const objects = new Map()
  return {
    objects,
    presignPost: async (key, mime) => ({ url: 'memory:upload', fields: { key, 'Content-Type': mime } }),
    presignGet: async (key) => `memory:${key}`,
    readHead: async (key, bytes) => objects.get(key).bytes.slice(0, bytes),
    stream: async (key) => Readable.from([objects.get(key).bytes]),
    async head(key) {
      const object = objects.get(key)
      return object ? { size: object.bytes.length, contentType: object.contentType } : null
    },
    async copy(from, to) {
      if (!objects.has(from)) return false
      objects.set(to, objects.get(from))
      return true
    },
    async remove(key) {
      objects.delete(key)
    },
    destroy() {},
  }
}
