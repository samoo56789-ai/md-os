export const won = (n: number) =>
  (Math.round(n) || 0).toLocaleString("ko-KR") + "원";
export const wonShort = (n: number) => {
  const v = Math.round(n || 0);
  if (Math.abs(v) >= 100000000) return (v / 100000000).toFixed(2) + "억원";
  if (Math.abs(v) >= 10000) return Math.round(v / 10000).toLocaleString("ko-KR") + "만원";
  return v.toLocaleString("ko-KR") + "원";
};
export const pct = (n: number, d = 1) =>
  (isFinite(n) ? (n * 100).toFixed(d) : "0") + "%";
export const num = (n: number) => (Math.round(n) || 0).toLocaleString("ko-KR");
