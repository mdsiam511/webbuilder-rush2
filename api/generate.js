export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { prompt, modelName } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  const apiKey = process.env.GEMINI_API_KEY || "AIzaSyCIiYS8DX-4h_oxF06rcAGAmxnoKctV84c";

  const sysPrompt = "You are an expert web developer. Generate a complete single-file responsive HTML website with embedded CSS (<style>) and JS (<script>). The website must be modern, beautiful, and fully functional. Return ONLY raw HTML starting with <!DOCTYPE html> and ending with </html>. Do not include markdown code block syntax (no ```html).";

  const candidateModels = [
    modelName || 'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro'
  ];

  const modelsToTry = [...new Set(candidateModels)];
  let lastError = null;

  for (const model of modelsToTry) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${sysPrompt}\n\nUser Request: ${prompt}` }] }]
        })
      });

      if (!r.ok) {
        const errData = await r.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${r.status}`);
      }

      const data = await r.json();
      let code = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      code = code.replace(/^```html\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

      if (code) {
        return res.status(200).json({ code, modelUsed: model });
      }
    } catch (err) {
      lastError = err;
      console.warn(`Vercel function model ${model} failed: ${err.message}`);
    }
  }

  return res.status(500).json({ error: lastError?.message || 'Failed to generate website from Gemini API' });
}
