import { NextResponse } from "next/server";

const LANGS = new Set(["en", "kn", "hi"]);
const MAX_LENGTH = 5000;

async function googleTranslate(text: string, source: string, target: string) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${source}&tl=${target}&dt=t&q=${encodeURIComponent(
    text
  )}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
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
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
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

export async function POST(request: Request) {
  let body: { text?: unknown; source?: unknown; target?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  const source = typeof body.source === "string" ? body.source : "";
  const target = typeof body.target === "string" ? body.target : "";

  if (!text) {
    return NextResponse.json(
      { error: "Enter some text to translate." },
      { status: 400 }
    );
  }
  if (text.length > MAX_LENGTH) {
    return NextResponse.json(
      { error: `Text is too long. Keep it under ${MAX_LENGTH} characters.` },
      { status: 400 }
    );
  }
  if (!LANGS.has(source) || !LANGS.has(target)) {
    return NextResponse.json(
      { error: "Unsupported language." },
      { status: 400 }
    );
  }

  if (source === target) {
    return NextResponse.json({ translatedText: text });
  }

  const attempts = [googleTranslate, myMemoryTranslate];
  for (const translate of attempts) {
    try {
      const translatedText = await translate(text, source, target);
      return NextResponse.json({ translatedText });
    } catch {
      continue;
    }
  }

  return NextResponse.json(
    {
      error:
        "Translation service is busy right now. Please try again in a moment.",
    },
    { status: 502 }
  );
}
