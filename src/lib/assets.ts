/** Public-folder asset URL that respects Vite `base` (e.g. `/Game-Center/` on Pages). */
export function publicUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  return `${base}${path.replace(/^\//, "")}`;
}
