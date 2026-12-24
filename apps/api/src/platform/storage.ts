import { Readable } from 'node:stream'
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NoSuchKey,
  NotFound,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { MAX_UPLOAD_BYTES, PRESIGNED_URL_TTL_SECONDS, type UploadMime } from '@liver-care/contracts'
import type { Env } from './env'

type StorageEnv = Pick<
  Env,
  'S3_ENDPOINT' | 'S3_PUBLIC_ENDPOINT' | 'S3_REGION' | 'S3_BUCKET' | 'S3_ACCESS_KEY' | 'S3_SECRET_KEY'
>

/** Private bucket behind presigned URLs (ADR-006, SRS 6.8). Keys are always server-made; callers never pass a client key. */
export type Storage = {
  /** Presigned POST: exact `Content-Type`, `content-length-range` 1..MAX_UPLOAD_BYTES, 60 s. Post `fields` before the file. */
  presignPost(key: string, mime: UploadMime): Promise<{ url: string; fields: Record<string, string> }>
  /** Presigned GET, 60 s. */
  presignGet(key: string): Promise<string>
  /** First `bytes` bytes (magic-byte check); fewer when the object is shorter. */
  readHead(key: string, bytes: number): Promise<Uint8Array>
  /** Whole object as a stream (virus scan). */
  stream(key: string): Promise<Readable>
  /** Size and type, or null when the object does not exist. */
  head(key: string): Promise<{ size: number; contentType: string | undefined } | null>
  /** Server-side copy that keeps the Content-Type; false when `from` does not exist. */
  copy(from: string, to: string): Promise<boolean>
  remove(key: string): Promise<void>
  destroy(): void
}

export function createStorage(env: StorageEnv): Storage {
  const config = (endpoint: string): S3ClientConfig => ({
    endpoint,
    region: env.S3_REGION,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
    // MinIO and vStorage both serve path-style; no per-bucket DNS needed.
    forcePathStyle: true,
  })
  const s3 = new S3Client(config(env.S3_ENDPOINT))
  // Signing is offline: this client only builds URLs with the host clients can reach, it never sends requests.
  const signer = new S3Client(config(env.S3_PUBLIC_ENDPOINT))
  const Bucket = env.S3_BUCKET

  const get = (key: string, range?: string) => s3.send(new GetObjectCommand({ Bucket, Key: key, Range: range }))

  return {
    presignPost: (key, mime) =>
      createPresignedPost(signer, {
        Bucket,
        Key: key,
        Conditions: [['content-length-range', 1, MAX_UPLOAD_BYTES]],
        Fields: { 'Content-Type': mime },
        Expires: PRESIGNED_URL_TTL_SECONDS,
      }),
    presignGet: (key) =>
      getSignedUrl(signer, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: PRESIGNED_URL_TTL_SECONDS }),
    async readHead(key, bytes) {
      const res = await get(key, `bytes=0-${bytes - 1}`)
      return res.Body ? res.Body.transformToByteArray() : new Uint8Array()
    },
    async stream(key) {
      const { Body } = await get(key)
      if (!(Body instanceof Readable)) throw new Error('storage: object body is not a Node stream')
      return Body
    },
    async head(key) {
      try {
        const res = await s3.send(new HeadObjectCommand({ Bucket, Key: key }))
        return { size: res.ContentLength ?? 0, contentType: res.ContentType }
      } catch (err) {
        if (err instanceof NotFound) return null
        throw err
      }
    },
    async copy(from, to) {
      try {
        await s3.send(new CopyObjectCommand({ Bucket, Key: to, CopySource: encodeURI(`${Bucket}/${from}`) }))
        return true
      } catch (err) {
        if (err instanceof NoSuchKey) return false
        throw err
      }
    },
    async remove(key) {
      await s3.send(new DeleteObjectCommand({ Bucket, Key: key }))
    },
    destroy() {
      s3.destroy()
      signer.destroy()
    },
  }
}

export const STORAGE = Symbol('STORAGE')
