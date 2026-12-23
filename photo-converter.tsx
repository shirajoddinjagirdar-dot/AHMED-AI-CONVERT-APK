"use client";

import { useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  FileText,
  FileType2,
  X,
  Download,
  Loader2,
  ShieldCheck,
  RotateCcw,
  AlertCircle,
  Share2,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { motion, useReducedMotion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Format = "pdf" | "docx";

interface Photo {
  file: File;
  url: string;
  name: string;
}

interface Result {
  blob: Blob;
  filename: string;
  format: Format;
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "").trim() || "scan";
}

function timestamp() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(
    d.getHours()
  )}${pad(d.getMinutes())}`;
}

function sanitize(name: string) {
  return name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "scan";
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image could not be read."));
    img.src = url;
  });
}

function toJpegDataUrl(img: HTMLImageElement, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Conversion is not supported on this device.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.92), width, height };
}

function dataUrlToBytes(dataUrl: string) {
  const binary = atob(dataUrl.split(",")[1] ?? "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

export function PhotoConverter() {
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [busy, setBusy] = useState<Format | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [sharing, setSharing] = useState(false);
  const reduce = useReducedMotion();

  function clearError() {
    setError(null);
  }

  function handleFile(file: File | undefined) {
    if (!file) return;
    clearError();
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPG, PNG or HEIC).");
      return;
    }
    if (photo) URL.revokeObjectURL(photo.url);
    setResult(null);
    setPhoto({
      file,
      url: URL.createObjectURL(file),
      name: baseName(file.name) || `scan-${timestamp()}`,
    });
  }

  function reset() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setBusy(null);
    setResult(null);
    clearError();
    if (cameraInput.current) cameraInput.current.value = "";
    if (galleryInput.current) galleryInput.current.value = "";
  }

  async function convert(format: Format) {
    if (!photo || busy) return;
    setBusy(format);
    clearError();
    try {
      const img = await loadImage(photo.url);
      const name = sanitize(photo.name);

      if (format === "pdf") {
        const { jsPDF } = await import("jspdf");
        const { dataUrl, width, height } = toJpegDataUrl(img, 2200);
        const doc = new jsPDF({
          orientation: width >= height ? "landscape" : "portrait",
          unit: "mm",
          format: "a4",
        });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 10;
        const ratio = Math.min(
          (pageW - margin * 2) / width,
          (pageH - margin * 2) / height
        );
        const w = width * ratio;
        const h = height * ratio;
        doc.addImage(
          dataUrl,
          "JPEG",
          (pageW - w) / 2,
          (pageH - h) / 2,
          w,
          h,
          undefined,
          "FAST"
        );
        setResult({
          blob: doc.output("blob"),
          filename: `${name}.pdf`,
          format: "pdf",
        });
      } else {
        const { Document, Packer, Paragraph, ImageRun, AlignmentType } =
          await import("docx");
        const { dataUrl, width, height } = toJpegDataUrl(img, 1600);
        const targetWidth = 600;
        const doc = new Document({
          sections: [
            {
              properties: {},
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new ImageRun({
                      type: "jpg",
                      data: dataUrlToBytes(dataUrl),
                      transformation: {
                        width: targetWidth,
                        height: Math.round((height / width) * targetWidth),
                      },
                    }),
                  ],
                }),
              ],
            },
          ],
        });
        const blob = await Packer.toBlob(doc);
        setResult({ blob, filename: `${name}.docx`, format: "docx" });
      }

      toast.success(`${format === "pdf" ? "PDF" : "Word"} file ready`, {
        description: "Download it or share it on WhatsApp.",
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong while converting. Try again.";
      setError(message);
      toast.error("Conversion failed", { description: message });
    } finally {
      setBusy(null);
    }
  }

  function downloadResult() {
    if (!result) return;
    triggerDownload(result.blob, result.filename);
    toast.success("Downloaded", { description: result.filename });
  }

  async function shareResult() {
    if (!result || sharing) return;
    setSharing(true);
    setError(null);

    const file = new File([result.blob], result.filename, {
      type: result.blob.type,
    });
    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] });

    if (!canShareFiles) {
      triggerDownload(result.blob, result.filename);
      setSharing(false);
      toast.info("Sharing isn't available here", {
        description:
          "File downloaded — attach it in WhatsApp from your files.",
      });
      return;
    }

    try {
      await navigator.share({
        files: [file],
        title: result.filename,
        text: "Made with AHMED AI CONVERT APP",
      });
      toast.success("Shared");
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setError(
          "Couldn't open the share sheet. Download the file and share it from WhatsApp."
        );
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <input
        ref={galleryInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {!photo ? (
        <section className="flex flex-col gap-3">
          <motion.button
            type="button"
            onClick={() => cameraInput.current?.click()}
            whileHover={reduce ? undefined : { scale: 1.01 }}
            whileTap={reduce ? undefined : { scale: 0.985 }}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="group flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-card/70 px-6 py-12 backdrop-blur-sm text-center outline-none transition-colors hover:border-primary/60 hover:bg-accent/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="relative flex size-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 shadow-[0_0_0_8px_oklch(0.72_0.17_162.48/0.06)] transition-transform group-active:scale-95 dark:text-emerald-400">
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full ring-2 ring-emerald-400/40"
                animate={
                  reduce
                    ? undefined
                    : { scale: [1, 1.28, 1], opacity: [0.6, 0, 0.6] }
                }
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
              />
              <motion.span
                animate={reduce ? undefined : { y: [0, -3, 0] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              >
                <Camera className="size-8" />
              </motion.span>
            </span>
            <span className="text-base font-medium">Take a photo</span>
            <span className="max-w-[15rem] text-sm text-muted-foreground">
              Opens your camera. Then pick PDF or Word to convert.
            </span>
          </motion.button>

          <Button
            type="button"
            className="animated-gradient h-12 text-white shadow-md shadow-emerald-500/30"
            onClick={() => galleryInput.current?.click()}
          >
            <ImagePlus className="size-4" />
            Choose from gallery
          </Button>

          {error && <ErrorNote message={error} />}

          <div className="mt-2 flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            <p>
              Photos are converted right on your device. Nothing is uploaded to
              a server.
            </p>
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-5">
          <motion.div
            initial={reduce ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <Card className="gap-0 overflow-hidden p-0">
              <div className="relative bg-muted/50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt="Captured photo preview"
                className="mx-auto max-h-[42vh] w-full object-contain"
              />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Remove photo"
                className="absolute right-2 top-2 size-9 rounded-full shadow-sm"
                onClick={reset}
              >
                <X className="size-4" />
              </Button>
            </div>
            <div className="flex flex-col gap-1.5 border-t p-4">
              <label
                htmlFor="file-name"
                className="text-xs font-medium text-muted-foreground"
              >
                File name
              </label>
              <Input
                id="file-name"
                value={photo.name}
                onChange={(e) => {
                  setPhoto((p) => (p ? { ...p, name: e.target.value } : p));
                  setResult(null);
                }}
                placeholder="scan-2026-01-01"
                autoComplete="off"
                spellCheck={false}
                className="h-11 text-base"
              />
            </div>
            </Card>
          </motion.div>

          <section className="flex flex-col gap-3" aria-labelledby="convert-heading">
            <h2 id="convert-heading" className="text-sm font-medium">
              Convert to
            </h2>

            <FormatOption
              icon={<FileText className="size-5" />}
              title="PDF document"
              description="A4 page, centered, ready to print or share."
              actionLabel="Download PDF"
              format="pdf"
              busy={busy}
              onConvert={convert}
              index={0}
            />
            <FormatOption
              icon={<FileType2 className="size-5" />}
              title="Word document"
              description="Editable .docx with the photo on the page."
              actionLabel="Download Word"
              format="docx"
              busy={busy}
              onConvert={convert}
              index={1}
            />

            {error && <ErrorNote message={error} />}
          </section>

          {result && (
            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
            >
            <Card className="gap-3 border-emerald-500/30 bg-card/80 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-lg",
                    result.format === "pdf"
                      ? "bg-red-500/10 text-red-600 dark:text-red-400"
                      : "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                  )}
                >
                  {result.format === "pdf" ? (
                    <FileText className="size-5" />
                  ) : (
                    <FileType2 className="size-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {result.filename}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatSize(result.blob.size)} · Ready
                  </p>
                </div>
                <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={downloadResult}
                >
                  <Download className="size-4" />
                  Download
                </Button>
                <Button
                  type="button"
                  className="h-11"
                  onClick={shareResult}
                  disabled={sharing}
                >
                  {sharing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Share2 className="size-4" />
                  )}
                  {sharing ? "Opening…" : "Share"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Tap Share to send on WhatsApp, Gmail or anywhere else.
              </p>
            </Card>
            </motion.div>
          )}

          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => cameraInput.current?.click()}
              disabled={!!busy}
            >
              <Camera className="size-4" />
              Retake
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={reset}
              disabled={!!busy}
            >
              <RotateCcw className="size-4" />
              Start over
            </Button>
          </div>
        </div>
      )}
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

function FormatOption({
  icon,
  title,
  description,
  actionLabel,
  format,
  busy,
  onConvert,
  index = 0,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  format: Format;
  busy: Format | null;
  onConvert: (format: Format) => void;
  index?: number;
}) {
  const converting = busy === format;
  const disabled = busy !== null;
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut", delay: index * 0.07 }}
      whileHover={reduce ? undefined : { y: -2 }}
      className="flex items-center gap-3 rounded-xl border bg-card/80 p-3 backdrop-blur-sm transition-shadow hover:shadow-md hover:shadow-emerald-500/10"
    >
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          format === "pdf"
            ? "bg-red-500/10 text-red-600 dark:text-red-400"
            : "bg-blue-500/10 text-blue-600 dark:text-blue-400"
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-tight">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <Button
        type="button"
        size="sm"
        variant={format === "pdf" ? "default" : "outline"}
        className="h-10 shrink-0"
        onClick={() => onConvert(format)}
        disabled={disabled}
        aria-label={actionLabel}
      >
        {converting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            <span>Converting…</span>
          </>
        ) : (
          <>
            <Download className="size-4" />
            <span>{format === "pdf" ? "PDF" : "Word"}</span>
          </>
        )}
      </Button>
    </motion.div>
  );
}
