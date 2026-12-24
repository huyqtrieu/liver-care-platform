import { createPostgresBackend, type Processor, Queue, Worker } from 'bullmq'
import IORedis from 'ioredis'
import type { Env } from './env'

/**
 * Where BullMQ keeps its jobs (ADR-008, FR-1205): Valkey normally; BullMQ's PostgreSQL backend is the manual-switch
 * target when Valkey is unavailable (DEPLOYMENT runbook #4, ARCHITECTURE 10.2). The outbox and processed_events stay
 * in PostgreSQL either way, so switching loses nothing that `ops:replay` cannot resend.
 */
export type QueueBackend =
  { kind: 'valkey'; redis: IORedis; prefix?: string } | { kind: 'postgres'; connectionString: string; schema: string }

/** The queue operations the platform uses; both backends provide them. */
export type QueueHandle = Pick<
  Queue,
  'add' | 'getJobCounts' | 'getJob' | 'getJobs' | 'getJobState' | 'clean' | 'obliterate' | 'close'
>

export const QUEUE_PG_SCHEMA = 'bullmq'

export function createQueueBackend(
  env: Pick<Env, 'QUEUE_BACKEND' | 'REDIS_URL' | 'DATABASE_URL'>,
  options: { prefix?: string; schema?: string } = {},
): QueueBackend {
  if (env.QUEUE_BACKEND === 'postgres')
    return { kind: 'postgres', connectionString: env.DATABASE_URL, schema: options.schema ?? QUEUE_PG_SCHEMA }
  // BullMQ workers need maxRetriesPerRequest: null on their connection.
  return { kind: 'valkey', redis: new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null }), prefix: options.prefix }
}

// Each Queue/Worker on PostgreSQL opens its own small pool plus one LISTEN connection.
const pgConnection = (b: Extract<QueueBackend, { kind: 'postgres' }>) => ({
  connectionString: b.connectionString,
  schema: b.schema,
  max: 4,
})

export function openQueue(b: QueueBackend, name: string): QueueHandle {
  if (b.kind === 'postgres') return new Queue(name, { connection: pgConnection(b) }, createPostgresBackend)
  return new Queue(name, { connection: b.redis, ...(b.prefix && { prefix: b.prefix }) })
}

/**
 * Same stall settings on every worker (ARCHITECTURE 10.2): on Valkey the stalled-job check is throttled queue-wide
 * by the stalledInterval of whichever worker ran it last, so one worker with a longer interval delays recovery for
 * all. A crashed worker's job comes back after about lockDuration + up to 2 × stalledInterval (BullMQ defaults kept).
 */
export const WORKER_OPTIONS = { lockDuration: 30_000, stalledInterval: 30_000 } as const

export type WorkerHandle = { close(): Promise<void> }
type WorkerEvents = { onError: (err: Error) => void; onFailed: (err: Error) => void }

/** A worker with its error listeners attached: without them a connection error would crash the process. */
export function openWorker(b: QueueBackend, name: string, processor: Processor, on: WorkerEvents): WorkerHandle {
  if (b.kind === 'postgres') {
    const w = new Worker(name, processor, { connection: pgConnection(b), ...WORKER_OPTIONS }, createPostgresBackend)
    w.on('error', on.onError)
    w.on('failed', (_job, err) => on.onFailed(err))
    return w
  }
  const w = new Worker(name, processor, {
    connection: b.redis,
    ...WORKER_OPTIONS,
    ...(b.prefix && { prefix: b.prefix }),
  })
  w.on('error', on.onError)
  w.on('failed', (_job, err) => on.onFailed(err))
  return w
}

export async function closeQueueBackend(b: QueueBackend): Promise<void> {
  if (b.kind === 'valkey') await b.redis.quit()
}
