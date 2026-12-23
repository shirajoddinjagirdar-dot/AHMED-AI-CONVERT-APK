"use client";

import { useRef, useState } from "react";
import {
  ArrowRightLeft,
  Loader2,
  Copy,
  Share2,
  AlertCircle,
  Sparkles,
  Languages,
  Download,
  FileText,
  Image as ImageIcon,
  ScanText,
} from "lucide-react";
import { toast } from "sonner";
import { motion, useReducedMotion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { translateText } from "@/lib/translate-client";

const LANGUAGES = [
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ", ocr: "kan" },
  { code: "en", label: "English", native: "English", ocr: "eng" },
  { code: "hi", label: "Hindi", native: "हिन्दी", ocr: "hin" },
] as const;

type LangCode = (typeof LANGUAGES)[number]["code"];

const LIMIT = 5000;

const PRESETS: { from: LangCode; to: LangCode }[] = [
  { from: "kn", to: "en" },
  { from: "en", to: "kn" },
  { from: "hi", to: "en" },
];

function labelFor(code: LangCode) {
  return LANGUAGES.find((l) => l.code === code)?.label ?? code;
}

function ocrFor(code: LangCode) {
  return LANGUAGES.find((l) => l.code === code)?.ocr ?? "eng";
}

function timestamp() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(
    d.getHours()
  )}${pad(d.getMinutes())}`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function buildTextCanvas(subtitle: string, body: string) {
  const width = 1080;
  const pad = 72;
  const headerHeight = 200;
  const lineHeight = 48;

  const measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) throw new Error("Image export is not supported here.");
  const bodyFont =
    "32px system-ui, -apple-system, 'Noto Sans', 'Noto Sans Kannada', 'Noto Sans Devanagari', sans-serif";
  measureCtx.font = bodyFont;

  const maxWidth = width - pad * 2;
  const lines: string[] = [];
  for (const para of body.split("\n")) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (measureCtx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }

  const height = Math.max(
    1350,
    headerHeight + lines.length * lineHeight + pad * 2
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image export is not supported here.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, "#059669");
  grad.addColorStop(0.5, "#22c55e");
  grad.addColorStop(1, "#14b8a6");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 12);

  ctx.textBaseline = "top";
  ctx.fillStyle = "#059669";
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.fillText("AHMED AI CONVERT APP", pad, 52);

  ctx.fillStyle = "#6b7280";
  ctx.font = "24px system-ui, sans-serif";
  ctx.fillText(subtitle, pad, 94);

  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, 148);
  ctx.lineTo(width - pad, 148);
  ctx.stroke();

  ctx.fillStyle = "#111827";
  ctx.font = bodyFont;
  let y = headerHeight;
  for (const line of lines) {
    if (line) ctx.fillText(line, pad, y);
    y += lineHeight;
  }

  return canvas;
}

export function Translator() {
  const ocrInput = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<LangCode>("kn");
  const [target, setTarget] = useState<LangCode>("en");
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [exporting, setExporting] = useState<"jpg" | "pdf" | null>(null);
  const reduce = useReducedMotion();

  function updatePair(from: LangCode, to: LangCode) {
    setSource(from);
    setTarget(to);
    setResult("");
    setError(null);
  }

  function swap() {
    setSource(target);
    setTarget(source);
    setResult("");
    setError(null);
  }

  async function translate(override?: string) {
    const value = (override ?? text).trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    setResult("");
    try {
      const translated = await translateText({ text: value, source, target });
      setResult(translated);
      toast.success("Translated");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Translation failed. Please try again.";
      setError(message);
      toast.error("Translation failed", { description: message });
    } finally {
      setBusy(false);
    }
  }

  async function readImage(file: File | undefined) {
    if (ocrInput.current) ocrInput.current.value = "";
    if (!file || reading || busy) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image (JPG or PNG).");
      return;
    }
    setReading(true);
    setOcrProgress(0);
    setError(null);
    setResult("");

    let worker: Awaited<
      ReturnType<typeof import("tesseract.js")["createWorker"]>
    > | null = null;

    try {
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker(ocrFor(source), 1, {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setOcrProgress(Math.min(100, Math.round(m.progress * 100)));
          }
        },
      });
      const { data } = await worker.recognize(file);
      await worker.terminate();
      worker = null;
      setReading(false);

      const extracted = data.text.replace(/\n{3,}/g, "\n\n").trim();
      if (!extracted) {
        throw new Error(
          "No readable text found. Try a clearer, well-lit photo."
        );
      }
      const clipped = extracted.slice(0, LIMIT);
      setText(clipped);
      toast.success("Text read from photo", {
        description: "Translating it now…",
      });
      await translate(clipped);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Couldn't read the photo. Please try again.";
      setError(message);
      toast.error("Couldn't read photo", { description: message });
    } finally {
      if (worker) await worker.terminate().catch(() => {});
      setReading(false);
      setOcrProgress(0);
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Couldn't copy", {
        description: "Select the text and copy it manually.",
      });
    }
  }

  async function share() {
    if (!result) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: result, title: "AHMED AI CONVERT APP" });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    await copy();
  }

  function exportImage(format: "jpg" | "pdf") {
    if (!result || exporting) return;
    setExporting(format);
    setError(null);
    const subtitle = `Translation · ${labelFor(source)} → ${labelFor(target)}`;
    const filenameBase = `translation-${source}-${target}-${timestamp()}`;

    try {
      const canvas = buildTextCanvas(subtitle, result);
      if (format === "jpg") {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              setError("Couldn't create the JPG. Please try again.");
              setExporting(null);
              return;
            }
            triggerDownload(blob, `${filenameBase}.jpg`);
            toast.success("JPG downloaded", {
              description: `${filenameBase}.jpg`,
            });
            setExporting(null);
          },
          "image/jpeg",
          0.92
        );
        return;
      }

      const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
      import("jspdf")
        .then(({ jsPDF }) => {
          const doc = new jsPDF({ unit: "mm", format: "a4" });
          const pageW = doc.internal.pageSize.getWidth();
          const pageH = doc.internal.pageSize.getHeight();
          const margin = 10;
          const ratio = Math.min(
            (pageW - margin * 2) / canvas.width,
            (pageH - margin * 2) / canvas.height
          );
          const w = canvas.width * ratio;
          const h = canvas.height * ratio;
          doc.addImage(
            dataUrl,
            "JPEG",
            (pageW - w) / 2,
            (pageH - h) / 2,
            w,
            h
          );
          triggerDownload(doc.output("blob"), `${filenameBase}.pdf`);
          toast.success("PDF downloaded", {
            description: `${filenameBase}.pdf`,
          });
          setExporting(null);
        })
        .catch((err: unknown) => {
          const message =
            err instanceof Error
              ? err.message
              : "Couldn't create the PDF. Please try again.";
          setError(message);
          toast.error("PDF export failed", { description: message });
          setExporting(null);
        });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Couldn't export the translation. Please try again.";
      setError(message);
      toast.error("Export failed", { description: message });
      setExporting(null);
    }
  }

  const isSame = source === target;

  return (
    <div className="flex flex-col gap-5">
      <input
        ref={ocrInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => readImage(e.target.files?.[0])}
      />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => {
            const active = source === preset.from && target === preset.to;
            return (
              <button
                key={`${preset.from}-${preset.to}`}
                type="button"
                onClick={() => updatePair(preset.from, preset.to)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border bg-card/70 text-muted-foreground backdrop-blur-sm hover:bg-accent"
                )}
              >
                {labelFor(preset.from)} → {labelFor(preset.to)}
              </button>
            );
          })}
        </div>

        <Card className="gap-4 p-4">
          <div className="flex items-end gap-2">
            <LanguageField
              id="source-lang"
              label="From"
              value={source}
              onChange={(next) => updatePair(next, target)}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="mb-0.5 size-11 shrink-0"
              aria-label="Swap languages"
              onClick={swap}
            >
              <ArrowRightLeft className="size-4" />
            </Button>
            <LanguageField
              id="target-lang"
              label="To"
              value={target}
              onChange={(next) => updatePair(source, next)}
            />
          </div>

          <Button
            type="button"
            variant="outline"
            className="h-12 w-full border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10"
            onClick={() => ocrInput.current?.click()}
            disabled={reading || busy}
          >
            {reading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Reading photo… {ocrProgress}%
              </>
            ) : (
              <>
                <ScanText className="size-4 text-emerald-600 dark:text-emerald-400" />
                Read text from photo
              </>
            )}
          </Button>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <Label
                htmlFor="translate-input"
                className="text-xs text-muted-foreground"
              >
                Text
              </Label>
              <span className="text-[11px] text-muted-foreground">
                {text.length}/{LIMIT}
              </span>
            </div>
            <Textarea
              id="translate-input"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, LIMIT))}
              placeholder={`Type, paste or read ${labelFor(source)} text from a photo…`}
              className="min-h-28 resize-none text-base"
            />
          </div>

          <Button
            type="button"
            className="animated-gradient h-12 w-full text-white shadow-md shadow-emerald-500/25"
            onClick={() => translate()}
            disabled={busy || reading || isSame || !text.trim()}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Translating…
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                Translate now
              </>
            )}
          </Button>

          {isSame && (
            <p className="text-xs text-muted-foreground">
              Pick two different languages to translate.
            </p>
          )}
        </Card>

        {error && <ErrorNote message={error} />}
      </section>

      {result && (
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
        >
        <Card className="gap-3 border-emerald-500/30 bg-card/80 p-4 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <Languages className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-medium text-muted-foreground">
              {labelFor(source)} → {labelFor(target)}
            </span>
          </div>
          <p className="whitespace-pre-wrap break-words text-base leading-relaxed">
            {result}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={copy}
              className="h-11"
            >
              <Copy className="size-4" />
              Copy
            </Button>
            <Button type="button" onClick={share} className="h-11">
              <Share2 className="size-4" />
              Share
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => exportImage("jpg")}
              disabled={!!exporting}
              className="h-11"
            >
              {exporting === "jpg" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImageIcon className="size-4" />
              )}
              {exporting === "jpg" ? "Saving…" : "Save JPG"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => exportImage("pdf")}
              disabled={!!exporting}
              className="h-11"
            >
              {exporting === "pdf" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileText className="size-4" />
              )}
              {exporting === "pdf" ? "Saving…" : "Save PDF"}
            </Button>
          </div>
        </Card>
        </motion.div>
      )}

      <div className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
        <Download className="mt-0.5 size-4 shrink-0" />
        <p>
          Read Kannada, English or Hindi from a photo, translate it, then save
          the result as a JPG or PDF.
        </p>
      </div>
    </div>
  );
}

function LanguageField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: LangCode;
  onChange: (value: LangCode) => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as LangCode)}
        className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.label} ({lang.native})
          </option>
        ))}
      </select>
    </div>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <p>{message}</p>
    </div>
  );
}
