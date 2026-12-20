// shortcut: in-memory per instance; move to a shared store if the API runs on more than one instance.
export function rateLimit({ limit, windowMs }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ message: 'Too many attempts, try again later' });
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 10000) hits.delete(hits.keys().next().value);
    next();
  };
}
