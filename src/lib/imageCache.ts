// Lightweight in-memory cache for chat images.
// Keeps decoded <img> objects warm so the lightbox opens instantly.
const cache = new Set<string>();
const inflight = new Map<string, Promise<void>>();
const keepAlive: HTMLImageElement[] = []; // prevent GC of decoded images

export function preloadImage(url?: string | null): Promise<void> {
  if (!url) return Promise.resolve();
  if (cache.has(url)) return Promise.resolve();
  const existing = inflight.get(url);
  if (existing) return existing;

  const p = new Promise<void>((resolve) => {
    const img = new Image();
    (img as any).decoding = "async";
    (img as any).fetchPriority = "low";
    img.onload = async () => {
      try { await (img as any).decode?.(); } catch { /* ignore */ }
      cache.add(url);
      inflight.delete(url);
      keepAlive.push(img);
      if (keepAlive.length > 80) keepAlive.shift();
      resolve();
    };
    img.onerror = () => { inflight.delete(url); resolve(); };
    img.src = url;
  });
  inflight.set(url, p);
  return p;
}

export function isImageCached(url?: string | null) {
  return !!url && cache.has(url);
}