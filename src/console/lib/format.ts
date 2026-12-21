// Number, money, time and file helpers shared by the console's pages.
export const money = (n: number | null | undefined) => (n == null ? '—' : n < 0.01 && n > 0 ? '<$0.01' : '$' + n.toFixed(n && n < 1 ? 3 : 2));
export const num = (n: number) => Math.round(n).toLocaleString();
export const pct = (n: number) => (n * 100).toFixed(n < 0.1 ? 1 : 0) + '%';
export const msTxt = (ms: number) => (ms >= 1000 ? (ms / 1000).toFixed(1) + ' s' : ms && ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms');
export const day = (d = new Date()) => d.toISOString().slice(0, 10);
export const lastDays = (n: number) => Array.from({ length: n }, (_, i) => day(new Date(Date.now() - (n - 1 - i) * 86_400_000)));
export const shortDate = (d: string) => d.slice(5);
export const when = (iso: string | number) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export const timeOf = (iso: string | number) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Saves text as a file in the browser. */
export function download(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
