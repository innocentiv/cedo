import { describe, expect, test } from 'bun:test'
import {
  AREAS,
  AREA_LABELS,
  AREA_OF_MUSCLE,
  areaMix,
  areaOf,
  areaOfExercise,
  bodyLoads,
  exerciseLoads,
  muscleBars,
  mixLegend,
  muscleSets,
  plannedSets,
} from './area.ts'
import { MUSCLES, type MuscleSets } from './muscle.ts'

describe('the areas (ADR-0033)', () => {
  test('every muscle counts in exactly one area, and every area has muscles and a name', () => {
    expect(Object.keys(AREA_OF_MUSCLE).toSorted()).toEqual(MUSCLES.map((m) => m.slug).toSorted())
    for (const area of AREAS) {
      expect(AREA_LABELS[area]).not.toBe('')
      expect(Object.values(AREA_OF_MUSCLE)).toContain(area)
    }
  })

  /** The plan's table, every muscle by name: moving one is a decision, made here on purpose. */
  test('each muscle counts where the plan settled it', () => {
    const byArea = Object.fromEntries(
      AREAS.map((area) => [
        area,
        MUSCLES.filter((m) => AREA_OF_MUSCLE[m.slug] === area)
          .map((m) => m.slug)
          .toSorted(),
      ]),
    )
    expect(byArea).toEqual({
      legs: ['adductors', 'gastrocnemius', 'quadriceps', 'soleus', 'tibialis_anterior'],
      hips: ['gluteus_maximus', 'gluteus_medius', 'hamstrings', 'hip_flexors'],
      back: [
        'erector_spinae',
        'latissimus_dorsi',
        'neck_extensors',
        'rhomboids',
        'teres_major',
        'trapezius_lower',
        'trapezius_middle',
        'trapezius_upper',
      ],
      chest: [
        'deltoid_anterior',
        'deltoid_lateral',
        'deltoid_posterior',
        'neck_flexors',
        'pectoralis_major',
        'rotator_cuff',
        'serratus_anterior',
      ],
      arms: [
        'biceps_brachii',
        'brachialis',
        'brachioradialis',
        'forearm_extensors',
        'forearm_flexors',
        'triceps_brachii',
      ],
      core: ['obliques', 'quadratus_lumborum', 'rectus_abdominis', 'transverse_abdominis'],
    })
  })

  test('the muscles the drafts disagreed on are settled', () => {
    expect(AREA_OF_MUSCLE.rotator_cuff).toBe('chest')
    expect(AREA_OF_MUSCLE.neck_flexors).toBe('chest')
    expect(AREA_OF_MUSCLE.quadratus_lumborum).toBe('core')
    expect(AREA_OF_MUSCLE.neck_extensors).toBe('back')
  })
})

describe("an exercise's area", () => {
  test('is the area whose muscles carry the most load, not the single heaviest muscle', () => {
    // The heaviest muscle is the hamstrings, but the legs carry 60 between them.
    expect(
      areaOf([
        { muscle: 'hamstrings', loadPct: 40 },
        { muscle: 'quadriceps', loadPct: 35 },
        { muscle: 'adductors', loadPct: 25 },
      ]),
    ).toBe('legs')
    expect(
      areaOf([
        { muscle: 'hamstrings', loadPct: 40 },
        { muscle: 'gluteus_maximus', loadPct: 30 },
        { muscle: 'erector_spinae', loadPct: 30 },
      ]),
    ).toBe('hips')
  })

  test('a tie goes to the area of the heaviest muscle among the tied areas', () => {
    expect(
      areaOf([
        { muscle: 'quadriceps', loadPct: 30 },
        { muscle: 'adductors', loadPct: 20 },
        { muscle: 'hamstrings', loadPct: 50 },
      ]),
    ).toBe('hips')
  })

  test('a tie on the heaviest muscle too goes to the order of the areas', () => {
    expect(
      areaOf([
        { muscle: 'rectus_abdominis', loadPct: 50 },
        { muscle: 'quadriceps', loadPct: 50 },
      ]),
    ).toBe('legs')
  })

  test('is null with no muscles', () => {
    expect(areaOf([])).toBeNull()
  })
})

const squat = {
  muscles: [
    { muscle: 'quadriceps', loadPct: 50 },
    { muscle: 'gluteus_maximus', loadPct: 30 },
    { muscle: 'adductors', loadPct: 20 },
  ],
} as const
const curl = { muscles: [{ muscle: 'biceps_brachii', loadPct: 100 }] } as const

describe('working sets per muscle', () => {
  test("are each exercise's sets at each muscle's share, summed, most first", () => {
    expect(
      muscleSets([
        { ...squat, sets: 4 },
        { ...curl, sets: 3 },
      ]),
    ).toEqual([
      { muscle: 'biceps_brachii', sets: 3 },
      { muscle: 'quadriceps', sets: 2 },
      { muscle: 'gluteus_maximus', sets: 1.2 },
      { muscle: 'adductors', sets: 0.8 },
    ])
  })

  test('even, they read by slug, whatever order the exercises came in', () => {
    const press = { muscles: [{ muscle: 'triceps_brachii', loadPct: 100 }] } as const
    const both = [
      { ...press, sets: 2 },
      { ...curl, sets: 2 },
    ]
    const read: MuscleSets[] = [
      { muscle: 'biceps_brachii', sets: 2 },
      { muscle: 'triceps_brachii', sets: 2 },
    ]
    expect(muscleSets(both)).toEqual(read)
    expect(muscleSets(both.toReversed())).toEqual(read)
  })

  test('add up across exercises that share a muscle, and leave out an exercise with no sets', () => {
    expect(
      muscleSets([
        { ...squat, sets: 2 },
        { ...squat, sets: 2 },
        { ...curl, sets: 0 },
      ]),
    ).toEqual([
      { muscle: 'quadriceps', sets: 2 },
      { muscle: 'gluteus_maximus', sets: 1.2 },
      { muscle: 'adductors', sets: 0.8 },
    ])
  })
})

describe('a mix of areas', () => {
  test('is whole percentages adding up to 100, largest first', () => {
    const mix = areaMix(
      muscleSets([
        { ...squat, sets: 4 },
        { ...curl, sets: 3 },
      ]),
    )
    expect(mix).toEqual([
      { area: 'arms', pct: 43 },
      { area: 'legs', pct: 40 },
      { area: 'hips', pct: 17 },
    ])
    expect(mix.reduce((sum, s) => sum + s.pct, 0)).toBe(100)
  })

  test('gives the points rounding leaves to the largest remainders, equal shares in area order', () => {
    const mix = areaMix([
      { muscle: 'rectus_abdominis', sets: 1 },
      { muscle: 'hamstrings', sets: 1 },
      { muscle: 'quadriceps', sets: 1 },
    ])
    expect(mix).toEqual([
      { area: 'legs', pct: 34 },
      { area: 'hips', pct: 33 },
      { area: 'core', pct: 33 },
    ])
  })

  test('keeps an area that rounds to nothing at a point, taken from the largest: the bar draws it', () => {
    expect(
      areaMix([
        { muscle: 'quadriceps', sets: 999 },
        { muscle: 'rectus_abdominis', sets: 1 },
      ]),
    ).toEqual([
      { area: 'legs', pct: 99 },
      { area: 'core', pct: 1 },
    ])
  })

  test('is empty when nothing was worked', () => {
    expect(areaMix([])).toEqual([])
  })

  test('names in its legend only the shares worth reading, while the bar keeps them all', () => {
    const mix = [
      { area: 'legs', pct: 90 },
      { area: 'core', pct: 8 },
      { area: 'back', pct: 2 },
    ] as const
    expect(mixLegend(mix).map((s) => s.area)).toEqual(['legs', 'core'])
  })
})

describe("a body map's loads", () => {
  test('light the muscle that did the most fully, and the rest by their share of it', () => {
    expect(
      bodyLoads([
        { muscle: 'quadriceps', sets: 4 },
        { muscle: 'gluteus_maximus', sets: 2 },
      ]),
    ).toEqual({ quadriceps: 1, gluteus_maximus: 0.5 })
  })

  test('of an exercise, light its muscles by their share of the most loaded', () => {
    expect(
      exerciseLoads([
        { muscle: 'quadriceps', loadPct: 60 },
        { muscle: 'gluteus_maximus', loadPct: 30 },
        { muscle: 'adductors', loadPct: 10 },
      ]),
    ).toEqual({ quadriceps: 1, gluteus_maximus: 0.5, adductors: 1 / 6 })
  })

  test('are empty when nothing was worked', () => {
    expect(bodyLoads([])).toEqual({})
    expect(bodyLoads([{ muscle: 'quadriceps', sets: 0 }])).toEqual({})
  })
})

describe('the area of an exercise as a screen holds it', () => {
  test('is the one it carries, logged or added', () => {
    expect(areaOfExercise({ area: 'back' })).toBe('back')
    expect(areaOfExercise({ area: null })).toBeNull()
  })

  test("is read off a whole exercise's muscles", () => {
    expect(areaOfExercise({ muscles: [{ muscle: 'quadriceps', loadPct: 100 }] })).toBe('legs')
  })

  test('is none for an exercise out of reach', () => {
    expect(areaOfExercise(null)).toBeNull()
  })
})

/** A finished session's summary: the muscles it worked most (#24). */
describe('what a session worked', () => {
  test('draws the most worked as bars: its sets to a tenth, its share of the first', () => {
    expect(
      muscleBars([
        { muscle: 'gluteus_maximus', sets: 1.25 },
        { muscle: 'quadriceps', sets: 3 },
      ]),
    ).toEqual([
      { muscle: 'quadriceps', name: 'Quads', sets: '3', share: 1 },
      { muscle: 'gluteus_maximus', name: 'Glute max', sets: '1.3', share: 1.25 / 3 },
    ])
    expect(muscleBars([{ muscle: 'quadriceps', sets: 1 }], 0)).toEqual([])
  })
})

describe('what a day works as written', () => {
  test("counts each entry's working sets by its exercise's muscles; warm-ups and the unseen add none", () => {
    expect(
      plannedSets([
        {
          muscles: [
            { muscle: 'quadriceps', loadPct: 60 },
            { muscle: 'gluteus_maximus', loadPct: 40 },
          ],
          sets: [{ isWarmup: true }, { isWarmup: false }, { isWarmup: false }],
        },
        { muscles: undefined, sets: [{ isWarmup: false }] },
        { muscles: [{ muscle: 'quadriceps', loadPct: 100 }], sets: [{ isWarmup: false }] },
      ]),
    ).toEqual([
      { muscle: 'quadriceps', sets: 2.2 },
      { muscle: 'gluteus_maximus', sets: 0.8 },
    ])
  })
})
