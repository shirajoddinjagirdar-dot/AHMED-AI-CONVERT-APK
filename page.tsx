import { AppShell } from "@/components/app-shell";
import { AnimatedBackground } from "@/components/animated-background";

export default function Home() {
  return (
    <div className="relative min-h-dvh bg-transparent">
      <AnimatedBackground />
      <div className="relative z-0">
        <AppShell />
      </div>
    </div>
  );
}
