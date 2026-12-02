// Vercel Serverless AI Proxy — hides GEMINI_API_KEY + Firebase Auth check + daily cap
const DAILY_LIMIT = 30;
const rateStore = new Map();
function allow(key) {
  const day = new Date().toISOString().slice(0, 10);
  const e = rateStore.get(key);
  if (!e || e.day !== day) { rateStore.set(key, { day, count: 1 }); return true; }
  if (e.count >= DAILY_LIMIT) return false;
  e.count++; return true;
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Missing GEMINI_API_KEY env var' });
  let caller = String(req.headers['x-forwarded-for'] || 'anon').split(',')[0].trim();
  const fbKey = process.env.FIREBASE_WEB_API_KEY;
  const authH = req.headers.authorization || '';
  if (fbKey) {
    if (!authH.startsWith('Bearer ')) return res.status(401).json({ error: 'Sign In required' });
    const vr = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${fbKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: authH.slice(7) }),
    });
    if (!vr.ok) return res.status(401).json({ error: 'Invalid or expired auth token' });
    const vd = await vr.json();
    if (vd?.users?.[0]?.localId) caller = vd.users[0].localId;
    else return res.status(401).json({ error: 'Sign In required' });
  }
  if (!allow(caller)) return res.status(429).json({ error: 'Daily AI limit reached' });
  try {
    const { payload } = req.body || {};
    if (!payload) return res.status(400).json({ error: 'Missing payload' });
    const configuredModel = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
    const models = [...new Set([configuredModel, 'gemini-3-flash-preview', 'gemini-2.5-flash'])];
    let last = null;
    for (const model of models) {
      const up = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      last = up;
      if (up.ok) return res.status(up.status).json(await up.json());
      const body = await up.json().catch(() => ({}));
      const message = body?.error?.message || '';
      const retryable = up.status === 404 || up.status === 429 || up.status === 503 || /not found|unavailable|unsupported/i.test(message);
      if (!retryable) return res.status(up.status).json(body);
    }
    const body = await last.json().catch(() => ({ error: 'Gemini model unavailable' }));
    return res.status(last.status).json(body);
  } catch (err) { return res.status(500).json({ error: err.message }); }
}
