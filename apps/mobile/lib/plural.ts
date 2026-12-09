// Singular solo con exactamente uno: cero y varios van en plural.
export function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}
