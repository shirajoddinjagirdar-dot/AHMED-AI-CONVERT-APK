"use client";

import { useState } from "react";
import { ScanLine, Languages, Sparkles } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { PhotoConverter } from "@/components/photo-converter";
import { Translator } from "@/components/translator";
import { cn } from "@/lib/utils";

type Tab = "convert" | "translate";

export function AppShell() {
  const [tab, setTab] = useState<Tab>("convert");
  const reduce = useReducedMotion();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pb-10 pt-6">
      <motion.header
        initial={reduce ? false : { opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="flex items-center gap-3"
      >
        <div className="relative shrink-0">
          <motion.div
            aria-hidden
            className="absolute -inset-2 rounded-2xl bg-[conic-gradient(from_0deg,#34d399,#22d3ee,#a3e635,#34d399)] opacity-70 blur-md"
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
          />
          <div className="animate-float relative flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 via-green-600 to-teal-700 text-white shadow-lg shadow-emerald-500/40 ring-1 ring-white/30">
            <motion.div
              animate={
                reduce
                  ? undefined
                  : { rotate: [0, 12, -8, 0], scale: [1, 1.12, 1] }
              }
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            >
              <Sparkles className="size-6" />
            </motion.div>
            <span className="absolute -bottom-1.5 -right-1.5 rounded-md bg-background px-1 py-0.5 text-[9px] font-extrabold tracking-wide text-emerald-600 shadow-sm ring-1 ring-emerald-500/30 dark:text-emerald-400">
              AI
            </span>
          </div>
        </div>
        <div className="min-w-0">
          <h1 className="break-words text-lg font-extrabold uppercase leading-tight tracking-tight">
            <span className="bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 bg-clip-text text-transparent">
              AHMED AI CONVERT APP
            </span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Photo → PDF · Word · Live translation
          </p>
        </div>
      </motion.header>

      <div
        role="tablist"
        aria-label="Choose a tool"
        className="grid grid-cols-2 gap-1 rounded-xl border bg-card/70 p-1 backdrop-blur-sm"
      >
        <TabButton
          active={tab === "convert"}
          onClick={() => setTab("convert")}
          icon={<ScanLine className="size-4" />}
          label="Convert"
        />
        <TabButton
          active={tab === "translate"}
          onClick={() => setTab("translate")}
          icon={<Languages className="size-4" />}
          label="Translate"
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={tab}
          id="panel"
          className="relative z-0"
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
        >
          {tab === "convert" ? <PhotoConverter /> : <Translator />}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "relative flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        active
          ? "text-primary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      {active && (
        <motion.span
          layoutId="tab-pill"
          className="absolute inset-0 rounded-lg bg-primary shadow-sm"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-2">
        {icon}
        {label}
      </span>
    </button>
  );
}
