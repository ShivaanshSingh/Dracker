/**
 * Centralized Gemini API configuration.
 * The API key is managed strictly via environment variables (VITE_GEMINI_API_KEY)
 * or server/code configuration — never exposed or editable in the UI.
 */
const CODE_GEMINI_API_KEY = '';

export function getGeminiApiKey(): string {
  const envKey =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_GEMINI_API_KEY === 'string'
      ? import.meta.env.VITE_GEMINI_API_KEY
      : '';

  return (envKey || CODE_GEMINI_API_KEY).trim();
}

export function isGeminiConfigured(): boolean {
  return getGeminiApiKey().length > 0;
}
