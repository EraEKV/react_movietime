/** One from each list in turn: a mixed row doesn't start with twenty films. */
export function interleave<T>(a: T[], b: T[]): T[] {
  const mixed: T[] = []
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    for (const item of [a[i], b[i]]) if (item !== undefined) mixed.push(item)
  }
  return mixed
}
