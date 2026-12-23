"use client";

import { motion, useReducedMotion } from "framer-motion";

export function AnimatedBackground() {
  const reduce = useReducedMotion();

  const blobTransition = (duration: number, delay = 0) =>
    reduce
      ? { duration: 0 }
      : {
          duration,
          delay,
          repeat: Infinity,
          repeatType: "reverse" as const,
          ease: "easeInOut" as const,
        };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,oklch(0.95_0.06_160),transparent_55%),radial-gradient(circle_at_80%_0%,oklch(0.95_0.06_140),transparent_50%)] dark:bg-[radial-gradient(circle_at_20%_20%,oklch(0.28_0.08_160),transparent_55%),radial-gradient(circle_at_80%_0%,oklch(0.26_0.08_140),transparent_50%)]" />

      <motion.div
        className="absolute -left-24 top-10 size-72 rounded-full bg-primary/25 blur-3xl"
        animate={reduce ? undefined : { x: [0, 60, -20, 0], y: [0, -40, 30, 0], scale: [1, 1.15, 0.95, 1] }}
        transition={blobTransition(18)}
      />
      <motion.div
        className="absolute -right-20 top-1/3 size-80 rounded-full bg-emerald-400/25 blur-3xl dark:bg-emerald-500/20"
        animate={reduce ? undefined : { x: [0, -50, 25, 0], y: [0, 50, -30, 0], scale: [1, 0.9, 1.15, 1] }}
        transition={blobTransition(22, 1)}
      />
      <motion.div
        className="absolute -bottom-28 left-1/4 size-80 rounded-full bg-lime-400/25 blur-3xl dark:bg-lime-500/15"
        animate={reduce ? undefined : { x: [0, 40, -35, 0], y: [0, -30, 20, 0], scale: [1, 1.2, 0.9, 1] }}
        transition={blobTransition(26, 2)}
      />

      <motion.div
        className="absolute inset-0 opacity-[0.05] dark:opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage:
            "radial-gradient(ellipse at center, black 30%, transparent 75%)",
        }}
        animate={reduce ? undefined : { backgroundPosition: ["0px 0px", "44px 44px"] }}
        transition={
          reduce
            ? { duration: 0 }
            : { duration: 24, repeat: Infinity, ease: "linear" }
        }
      />

      <motion.div
        className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-background to-transparent"
        animate={reduce ? undefined : { opacity: [0.6, 1, 0.6] }}
        transition={
          reduce
            ? { duration: 0 }
            : { duration: 8, repeat: Infinity, ease: "easeInOut" }
        }
      />
    </div>
  );
}
