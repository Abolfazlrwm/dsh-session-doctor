/** The V4 reader requires event.seq to equal its zero-based event index. */

import { describe, expect, it } from 'vitest'
import { analyzeEvents } from '../src/scan.ts'

function replay(...numbers: number[]) {
  return analyzeEvents(numbers.map(seq => ({ type: 'custom/event', seq })))
}

describe('dense event sequence', () => {
  it('accepts empty logs and consecutive events, including unknown types', () => {
    expect(replay()).toEqual([])
    expect(replay(0, 1, 2, 3)).toEqual([])
  })

  it.each([
    { reason: 'a nonzero start', seqs: [3, 4], expected: 0 },
    { reason: 'a gap', seqs: [0, 1, 3, 4], expected: 2 },
    { reason: 'a duplicate', seqs: [0, 1, 1, 2], expected: 2 },
    { reason: 'a restart', seqs: [0, 1, 2, 0], expected: 3 },
    { reason: 'a negative index', seqs: [-1, 0], expected: 0 },
    { reason: 'a fractional index', seqs: [0, 1.5], expected: 1 },
  ])('reports only the first divergence for $reason', ({ seqs, expected }) => {
    const issues = replay(...seqs)
    expect(issues).toMatchObject([{ code: 'event-sequence', seq: seqs[expected], type: 'custom/event' }])
    expect(issues[0].detail).toContain(`expected seq ${expected}`)
  })

  it('continues checking scopes after a gap without renumbering the events', () => {
    const events = [
      { type: 'turn/start', seq: 0 },
      { type: 'turn/end', seq: 3 },
      { type: 'tool/call', seq: 4 },
    ]
    expect(analyzeEvents(events)).toMatchObject([
      { code: 'event-sequence', seq: 3 },
      { code: 'turn-scope', seq: 4 },
    ])
    expect(events.map(event => event.seq)).toEqual([0, 3, 4])
  })
})
