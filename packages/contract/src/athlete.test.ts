import { describe, expect, test } from 'bun:test'
import { sharedThroughNames } from './athlete.ts'

describe('sharedThroughNames', () => {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    username: 'sam',
    displayName: 'Sam Rivera',
    createdAt: '2026-01-01T00:00:00.000Z',
  }
  const group = (name: string, at: number) => ({
    id: `00000000-0000-4000-8000-00000000001${String(at)}`,
    name,
  })

  test('one group is its name', () => {
    expect(sharedThroughNames({ user, groups: [group('Squad', 1)] })).toBe('Squad')
  })

  test('several are named in their order, a comma between', () => {
    expect(sharedThroughNames({ user, groups: [group('Squad', 1), group('Team', 2)] })).toBe(
      'Squad, Team',
    )
  })
})
