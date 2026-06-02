import 'dotenv/config';

if (!process.env.GEMINI_API_KEY) {
  throw new Error('GEMINI_API_KEY environment variable is not set');
}

export const MODEL = 'gemini-2.5-flash';

const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  usageMetadata?: {
    promptTokenCount?:     number;
    candidatesTokenCount?: number;
  };
  error?: { code: number; message: string; status: string };
}

/**
 * Call Gemini via raw HTTP with a 15-second timeout.
 * Never leaks the API key in thrown errors.
 */
export async function callGemini(prompt: string): Promise<{
  text: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
}> {
  const start = Date.now();
  const apiKey = process.env.GEMINI_API_KEY!;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      signal: controller.signal,
    });

    const data = await response.json() as GeminiResponse;

    if (data.error) {
      // Scrub key from error message before throwing
      const safe = data.error.message.replace(apiKey, '[REDACTED]');
      throw new Error(`Gemini API error ${data.error.code}: ${safe}`);
    }

    const text             = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const promptTokens     = data.usageMetadata?.promptTokenCount     ?? 0;
    const completionTokens = data.usageMetadata?.candidatesTokenCount ?? 0;
    const latencyMs        = Date.now() - start;

    return { text, promptTokens, completionTokens, latencyMs };
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new Error('Gemini request timed out after 15 seconds');
    }
    // Scrub key from any other error message
    const message    = err instanceof Error ? err.message : String(err);
    const safeMessage = message.replace(apiKey, '[REDACTED]');
    throw new Error(safeMessage);
  } finally {
    clearTimeout(timer);
  }
}
