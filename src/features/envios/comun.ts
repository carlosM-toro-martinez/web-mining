export const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

export const campo =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container)] px-3 py-2.5 text-base text-[var(--color-on-surface)] outline-none focus:border-[var(--color-primary)]";

export const numeroDe = (s: string) => Number(s.replace(",", "."));
