/** The first with each key, of those `there` does not have: a file may say one thing twice. */
export function fresh<T, K>(items: readonly T[], there: ReadonlySet<K>, key: (item: T) => K): T[] {
  const seen = new Set(there)
  return items.filter((item) => {
    const its = key(item)
    if (seen.has(its)) return false
    seen.add(its)
    return true
  })
}
