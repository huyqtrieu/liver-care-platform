// useQuery generations + usePoll (rxjs exhaustMap). Rendered under jsdom; query.ts has no react-native import.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { useOptimistic, usePoll, useQuery } from '../src/query.ts'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

test('refresh sets data and clears an earlier error without showing the skeleton', async () => {
  let fail = true
  const { result } = renderHook(() =>
    useQuery(() => (fail ? Promise.reject(new Error('offline')) : Promise.resolve(2))),
  )
  await waitFor(() => assert.equal(result.current.error, 'offline'))
  fail = false
  await act(() => result.current.refresh())
  assert.equal(result.current.data, 2)
  assert.equal(result.current.error, undefined)
  assert.equal(result.current.loading, false)
})

test('refresh reports a failure in error and never rejects', async () => {
  let fail = false
  const { result } = renderHook(() => useQuery(() => (fail ? Promise.reject(new Error('403')) : Promise.resolve(1))))
  await waitFor(() => assert.equal(result.current.data, 1))
  fail = true
  await act(() => result.current.refresh())
  assert.equal(result.current.error, '403')
  assert.equal(result.current.data, 1)
})

test('a refresh started before a reload cannot overwrite the reload result', async () => {
  const calls = []
  const { result } = renderHook(() =>
    useQuery(() => {
      const d = deferred()
      calls.push(d)
      return d.promise
    }),
  )
  await act(async () => calls[0].resolve('first'))
  const stale = result.current.refresh()
  act(() => void result.current.reload())
  await act(async () => calls[2].resolve('reloaded'))
  await act(async () => calls[1].resolve('stale'))
  await stale
  assert.equal(result.current.data, 'reloaded')
})

test('cancelling an old load leaves a newer one alone', async () => {
  const calls = []
  const { result } = renderHook(() =>
    useQuery(() => {
      const d = deferred()
      calls.push(d)
      return d.promise
    }),
  )
  let cancelOld
  act(() => {
    cancelOld = result.current.reload()
  })
  act(() => void result.current.reload())
  cancelOld()
  await act(async () => calls[2].resolve('newest'))
  assert.equal(result.current.data, 'newest')
  assert.equal(result.current.loading, false)
})

test('usePoll never overlaps runs and stops when inactive', async () => {
  let running = 0
  let maxRunning = 0
  let runs = 0
  const fn = async () => {
    runs++
    running++
    maxRunning = Math.max(maxRunning, running)
    await sleep(35)
    running--
  }
  const { rerender, unmount } = renderHook(({ active }) => usePoll(fn, 5, active), { initialProps: { active: true } })
  try {
    await sleep(120)
    assert.equal(maxRunning, 1)
    assert.ok(runs >= 2, `expected several runs, got ${runs}`)
    rerender({ active: false })
    await sleep(40)
    const after = runs
    await sleep(60)
    assert.equal(runs, after)
  } finally {
    // A failed assertion must not leave the interval running, or the test process never exits.
    unmount()
  }
})

test('useOptimistic with revert: a failed write undoes only itself, a parallel write that saved stays', async () => {
  const { result } = renderHook(() => {
    const [state, setState] = useState(new Set())
    return { state, opt: useOptimistic(state, setState) }
  })
  const fail = deferred()
  const ok = deferred()
  const tick = (key, request) =>
    result.current.opt.run(
      new Set([...result.current.state, key]),
      () => request,
      (cur) => {
        const s = new Set(cur)
        s.delete(key)
        return s
      },
    )
  let a
  let b
  act(() => {
    a = tick('A', fail.promise)
  })
  act(() => {
    b = tick('B', ok.promise)
  })
  await act(async () => {
    ok.resolve()
    await b
  })
  await act(async () => {
    fail.reject(new Error('mất mạng'))
    await a
  })
  assert.deepEqual([...result.current.state], ['B'])
  assert.equal(result.current.opt.error, 'mất mạng')
})
