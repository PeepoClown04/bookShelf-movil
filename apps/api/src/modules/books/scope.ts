export function scopedFilter<F extends object>(
  accountId: string,
  filter: F,
): F & { accountId: string } {
  return { ...filter, accountId };
}
