export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });
  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'API Key missing on Vercel.' });
  const sys = 'You are an expert web developer. Generate a complete single-file responsive HTML website with embedded CSS and JS. Return ONLY raw HTML starting with <!DOCTYPE html> and ending with </html>. No markdown backticks.';
  try {
    const u = ['https://generativelanguage', '.googleapis.com/v1beta/models/', 'gemini-2.5-flash:generateContent?key=', apiKey].join('');
    const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: sys + '\n\nRequest: ' + prompt }] }] }) });
    const d = await r.json();
    let code = d?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    code = code.replace(/^`html\s*/i, '').replace(/`\s*$/i, '').trim();
    if (!code) return res.status(500).json({ error: 'Empty response.' });
    return res.status(200).json({ code });
  } catch (e) { return res.status(500).json({ error: 'Server error.' }); }
}

