// Local-time date helpers. Using toISOString() would give the UTC date, which is
// off by one for users whose local day differs from UTC (e.g. India before 05:30).
const pad = (n) => String(n).padStart(2, "0");

export const toLocalISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toLocalISO(new Date());
export const inDaysISO = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toLocalISO(d);
};
