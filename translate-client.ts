export interface TranslateRequest {
  text: string;
  source: string;
  target: string;
}

async function googleTranslate(text: string, source: string, target: string) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${source}&tl=${target}&dt=t&q=${encodeURIComponent(
    text
  )}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("Google translate unavailable");
  const data = (await res.json()) as unknown;
  const segments = Array.isArray(data) ? (data[0] as unknown) : null;
  if (!Array.isArray(segments)) throw new Error("Unexpected response");
  const translated = segments
    .map((seg) => (Array.isArray(seg) ? seg[0] : ""))
    .filter((part): part is string => typeof part === "string")
    .join("");
  if (!translated.trim()) throw new Error("Empty translation");
  return translated;
}

async function myMemoryTranslate(text: string, source: string, target: string) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    text
  )}&langpair=${source}|${target}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("Translation service unavailable");
  const data = (await res.json()) as {
    responseData?: { translatedText?: string };
    responseStatus?: number | string;
  };
  const translated = data.responseData?.translatedText;
  if (!translated || data.responseStatus === 403) {
    throw new Error("Translation service unavailable");
  }
  return translated;
}

/**
 * Translates text. Tries the server route first (web), then falls back to
 * calling public translation endpoints directly. This keeps the feature
 * working in the packaged Android app, where no server route exists.
 */
export async function translateText({
  text,
  source,
  target,
}: TranslateRequest): Promise<string> {
  if (source === target) return text;

  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source, target }),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        translatedText?: string;
      };
      if (data.translatedText) return data.translatedText;
    }
  } catch {
    // No server route (static export / APK) — use direct APIs below.
  }

  for (const translate of [googleTranslate, myMemoryTranslate]) {
    try {
      const translated = await translate(text, source, target);
      if (translated.trim()) return translated;
    } catch {
      continue;
    }
  }

  throw new Error(
    "Translation service is busy right now. Please try again in a moment."
  );
}
