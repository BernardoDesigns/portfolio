// The home story's scroll progress, 0 to 1, shared by the story and the dot. One module value plus a tiny
// subscriber list: the two are siblings on the page and nothing else reads it.
let value = 0;
const listeners = new Set<(p: number) => void>();

export function readReveal(): number {
  return value;
}

export function writeReveal(next: number) {
  if (next === value) return;
  value = next;
  listeners.forEach((listener) => listener(next));
}

export function subscribeReveal(listener: (p: number) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
