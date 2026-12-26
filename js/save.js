export function read(k, f) {
  try {
    return localStorage.getItem('match.' + k) ?? f;
  } catch {
    return f;
  }
}
export function save(k, v) {
  try {
    localStorage.setItem('match.' + k, v);
  } catch {}
}
