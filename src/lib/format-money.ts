/** Money on stats cards: no currency sign (cards say USD in their info text). 192K, 1.2M, 850. */
export const fmtMoney = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${Math.round(n / 1_000)}K` : `${Math.round(n)}`;
