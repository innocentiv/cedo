import { z } from 'zod'
import type { MuscleLoad } from './exercise.ts'
import { MUSCLES, type MuscleSets, type MuscleSlug, byMostSets } from './muscle.ts'

/**
 * The six body areas the app shows an exercise by (ADR-0033): its tile, the colour of a day's mix.
 * An area is never stored and never chosen: it is read off the muscles' loads, here, so the API, the
 * app and an AI always agree on it. The order is the tie-break's last word.
 */
export const AREAS = ['legs', 'hips', 'back', 'chest', 'arms', 'core'] as const
export const Area = z.enum(AREAS)
export type Area = z.output<typeof Area>

/** An area as a person reads it. */
export const AREA_LABELS: Readonly<Record<Area, string>> = {
  legs: 'Legs',
  hips: 'Hips & hamstrings',
  back: 'Back',
  chest: 'Chest & shoulders',
  arms: 'Arms',
  core: 'Core',
}

/**
 * Where each muscle counts. Every muscle is in exactly one area; a test holds it to `MUSCLES`. The
 * shoulders count with the chest (the area says so), and so do the rotator cuff and the neck's
 * flexors; the neck's extensors count with the back; the QL with the core.
 */
export const AREA_OF_MUSCLE: Readonly<Record<MuscleSlug, Area>> = {
  quadriceps: 'legs',
  adductors: 'legs',
  gastrocnemius: 'legs',
  soleus: 'legs',
  tibialis_anterior: 'legs',
  gluteus_maximus: 'hips',
  gluteus_medius: 'hips',
  hamstrings: 'hips',
  hip_flexors: 'hips',
  latissimus_dorsi: 'back',
  trapezius_upper: 'back',
  trapezius_middle: 'back',
  trapezius_lower: 'back',
  rhomboids: 'back',
  teres_major: 'back',
  erector_spinae: 'back',
  neck_extensors: 'back',
  pectoralis_major: 'chest',
  deltoid_anterior: 'chest',
  deltoid_lateral: 'chest',
  deltoid_posterior: 'chest',
  serratus_anterior: 'chest',
  rotator_cuff: 'chest',
  neck_flexors: 'chest',
  biceps_brachii: 'arms',
  brachialis: 'arms',
  brachioradialis: 'arms',
  triceps_brachii: 'arms',
  forearm_flexors: 'arms',
  forearm_extensors: 'arms',
  rectus_abdominis: 'core',
  obliques: 'core',
  transverse_abdominis: 'core',
  quadratus_lumborum: 'core',
}

/** An exercise, with how many working sets of it there were (planned, or logged). */
interface Worked {
  readonly muscles: readonly MuscleLoad[]
  readonly sets: number
}

const PERCENT = 100

/**
 * Working sets per muscle, most first: each exercise's sets times each muscle's share of it, summed
 * over the exercises. What a day, a session or a period worked, and what its body map and its mix
 * are read from.
 */
export function muscleSets(worked: readonly Worked[]): MuscleSets[] {
  const sets = new Map<MuscleSlug, number>()
  for (const exercise of worked)
    for (const load of exercise.muscles)
      sets.set(load.muscle, (sets.get(load.muscle) ?? 0) + (exercise.sets * load.loadPct) / PERCENT)
  return [...sets]
    .filter(([, n]) => n > 0)
    .map(([muscle, n]) => ({ muscle, sets: n }))
    .toSorted(byMostSets)
}

/**
 * What a day of a plan works as it is written — in the editor, before it is saved: each entry's
 * working sets by its exercise's muscles (`muscleSets`). An exercise out of reach has none, and adds
 * nothing, as the server counts it.
 */
export const plannedSets = (
  entries: readonly {
    readonly muscles: readonly MuscleLoad[] | undefined
    readonly sets: readonly { readonly isWarmup: boolean }[]
  }[],
): MuscleSets[] =>
  muscleSets(
    entries.map((e) => ({
      muscles: e.muscles ?? [],
      sets: e.sets.filter((s) => !s.isWarmup).length,
    })),
  )

/** A muscle's bar: its name, its sets to a tenth, and its share of the most worked. */
export interface MuscleBar {
  readonly muscle: MuscleSlug
  readonly name: string
  readonly sets: string
  readonly share: number
}

const TENTHS = 10

/** The muscles most worked, a bar each, as a finished session draws them: `Quads 3.9`. */
export function muscleBars(sets: readonly MuscleSets[], most = 6): MuscleBar[] {
  const top = sets.toSorted(byMostSets).slice(0, most)
  const first = top[0]?.sets ?? 0
  return top.map((m) => ({
    muscle: m.muscle,
    name: MUSCLES.find((x) => x.slug === m.muscle)?.name ?? m.muscle,
    sets: String(Math.round(m.sets * TENTHS) / TENTHS),
    share: first === 0 ? 0 : m.sets / first,
  }))
}

const byAreaOrder = (a: Area, b: Area): number => AREAS.indexOf(a) - AREAS.indexOf(b)

/** Each area's sum of what its muscles carry: sets in a mix, load in an exercise. */
function areaTotals(carried: Iterable<readonly [MuscleSlug, number]>): Map<Area, number> {
  const totals = new Map<Area, number>()
  for (const [muscle, n] of carried)
    totals.set(AREA_OF_MUSCLE[muscle], (totals.get(AREA_OF_MUSCLE[muscle]) ?? 0) + n)
  return totals
}

/**
 * An exercise's area: the one whose muscles carry the largest summed load. A tie goes to the area of
 * the single most loaded muscle among the tied areas, then to the order of `AREAS`. Null only for
 * an exercise with no muscles, which the schema does not allow.
 */
export function areaOf(muscles: readonly MuscleLoad[]): Area | null {
  const totals = areaTotals(muscles.map((m) => [m.muscle, m.loadPct]))
  const top = Math.max(0, ...totals.values())
  const tied = [...totals].filter(([, n]) => n === top && n > 0).map(([area]) => area)
  if (tied.length <= 1) return tied[0] ?? null
  const heaviest = Math.max(
    ...muscles.filter((m) => tied.includes(AREA_OF_MUSCLE[m.muscle])).map((m) => m.loadPct),
  )
  return (
    muscles
      .filter((m) => m.loadPct === heaviest && tied.includes(AREA_OF_MUSCLE[m.muscle]))
      .map((m) => AREA_OF_MUSCLE[m.muscle])
      .toSorted(byAreaOrder)[0] ?? null
  )
}

/**
 * The area of an exercise as a screen holds it: carried on one logged or added to a session, read
 * off a whole one's muscles; none for an exercise out of reach.
 */
export const areaOfExercise = (
  exercise: { readonly area: Area | null } | { readonly muscles: readonly MuscleLoad[] } | null,
): Area | null =>
  exercise === null ? null : 'area' in exercise ? exercise.area : areaOf(exercise.muscles)

/** One area's share of a mix, a whole percentage. */
export interface AreaShare {
  readonly area: Area
  readonly pct: number
}

/**
 * How a day, a session or a period split across the areas, largest first: whole percentages that
 * add up to 100 (the largest remainders take the points rounding left over). An area worked at all
 * keeps a point, taken from the largest: the bar draws every area. Equal shares keep the order of
 * `AREAS`.
 */
export function areaMix(sets: readonly MuscleSets[]): AreaShare[] {
  const totals = [...areaTotals(sets.map((s) => [s.muscle, s.sets] as const))].toSorted(
    ([a], [b]) => byAreaOrder(a, b),
  )
  const all = totals.reduce((sum, [, n]) => sum + n, 0)
  if (all <= 0) return []
  const floored = totals.map(([area, n]) => {
    const exact = (n / all) * PERCENT
    return { area, exact, pct: Math.floor(exact) }
  })
  let left = PERCENT - floored.reduce((sum, s) => sum + s.pct, 0)
  for (const s of floored.toSorted((a, b) => b.exact - b.pct - (a.exact - a.pct))) {
    if (left <= 0) break
    s.pct += 1
    left -= 1
  }
  for (const s of floored.filter((share) => share.pct === 0)) {
    const largest = floored.reduce((a, b) => (b.pct > a.pct ? b : a))
    largest.pct -= 1
    s.pct = 1
  }
  return floored
    .map(({ area, pct }) => ({ area, pct }))
    .toSorted((a, b) => b.pct - a.pct || byAreaOrder(a.area, b.area))
}

/** The smallest share a mix's legend names; the bar still draws the smaller ones. */
const MIX_LEGEND_MIN_PCT = 3

/** The shares a mix's legend names: the bar draws them all, the legend the ones worth reading. */
export const mixLegend = (mix: readonly AreaShare[]): AreaShare[] =>
  mix.filter((s) => s.pct >= MIX_LEGEND_MIN_PCT)

/**
 * How brightly each muscle is lit on a body map, from 0 to 1: its working sets against the muscle
 * that did the most. A muscle that did nothing is absent, and drawn unlit.
 */
/** An exercise's muscles on the body map, each by its share of the most loaded: how to do it. */
export const exerciseLoads = (
  muscles: readonly MuscleLoad[],
): Partial<Record<MuscleSlug, number>> =>
  bodyLoads(muscles.map((m) => ({ muscle: m.muscle, sets: m.loadPct })))

export function bodyLoads(sets: readonly MuscleSets[]): Partial<Record<MuscleSlug, number>> {
  const most = Math.max(0, ...sets.map((s) => s.sets))
  if (most <= 0) return {}
  return Object.fromEntries(sets.filter((s) => s.sets > 0).map((s) => [s.muscle, s.sets / most]))
}
