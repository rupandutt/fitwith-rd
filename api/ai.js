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
    const models = [
      process.env.GEMINI_MODEL,
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-4-hydrogen',
      'gemini-3-flash-preview',
      'gemini-2.5-flash-lite',
    ].filter(Boolean).filter((model, index, all) => all.indexOf(model) === index);
    let lastBody = null;
    let lastStatus = 500;
    for (const model of models) {
      const up = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (up.ok) return res.status(up.status).json(await up.json());
      const body = await up.json().catch(() => ({}));
      lastStatus = up.status;
      lastBody = body;
      const message = body?.error?.message || body?.error || '';
      const text = typeof message === 'string' ? message : JSON.stringify(message);
      const modelNotFound =
        up.status === 404 ||
        (up.status === 400 && /model.*(not found|does not exist|not available|unsupported)|not found.*model/i.test(text));
      const overloaded = up.status === 503;
      if (!modelNotFound && !overloaded) {
        return res.status(up.status).json(body);
      }
    }
    const exactMessage =
      lastBody?.error?.message ||
      (typeof lastBody?.error === 'string' ? lastBody.error : null) ||
      'Gemini model unavailable';
    return res.status(lastStatus).json({ error: { message: exactMessage } });
  } catch (err) { return res.status(500).json({ error: err.message }); }
}
