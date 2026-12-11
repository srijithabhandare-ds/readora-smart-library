import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' });
  }

  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return res.status(200).json({
    available: configured,
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    timestampIst: new Date().toISOString(),
  });
}
