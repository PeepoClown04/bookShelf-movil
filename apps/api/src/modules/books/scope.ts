/** El `accountId` del token manda al final: un filtro previo no puede pisarlo. */
export function scopedFilter<F extends object>(
  accountId: string,
  filter: F,
): F & { accountId: string } {
  return { ...filter, accountId };
}
