"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Gamepad2, SlidersHorizontal, Activity } from "lucide-react";
import { ConnectControl } from "./connect-control";
import { BatteryBadge } from "./battery-badge";
import { DevicePreview } from "./device-preview";
import { InputMonitor } from "./input-monitor";
import { ProfilesPanel } from "./profiles-panel";
import { LightingLock } from "./lighting-lock";
import { LightbarPanel } from "./lightbar-panel";
import { MicLedPanel, PlayerLedPanel } from "./leds-panel";
import { RumblePanel } from "./rumble-panel";
import { TriggerPanel } from "./trigger-panel";
import { DiagnosticsPanel } from "./diagnostics-panel";
import { useController } from "@/lib/ds5/use-controller";
import { cn } from "@/lib/utils";

type View = "studio" | "input";

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
        <Gamepad2 className="size-[18px]" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-tight">DualSense Studio</p>
        <p className="text-[11px] text-muted-foreground">Controller control surface</p>
      </div>
    </div>
  );
}

function NavItem({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 -z-10 rounded-md bg-card shadow-sm ring-1 ring-border"
          transition={{ type: "spring", stiffness: 400, damping: 32 }}
        />
      ) : null}
      {icon}
      {children}
    </button>
  );
}

function Section({
  label,
  children,
  delay = 0,
}: {
  label: string;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-3"
    >
      <h2 className="eyebrow px-0.5">{label}</h2>
      {children}
    </motion.div>
  );
}

export function Studio() {
  const { profile, status, battery } = useController();
  const connected = status === "connected";
  const [view, setView] = React.useState<View>("studio");

  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="flex shrink-0 flex-col gap-5 border-b border-border/70 px-5 py-6 lg:sticky lg:top-0 lg:h-screen lg:w-[300px] lg:border-r lg:border-b-0 lg:px-6 lg:py-7">
        <Brand />

        <div className="flex gap-1 rounded-lg bg-muted/40 p-1">
          <NavItem active={view === "studio"} onClick={() => setView("studio")} icon={<SlidersHorizontal className="size-3.5" />}>
            Studio
          </NavItem>
          <NavItem active={view === "input"} onClick={() => setView("input")} icon={<Activity className="size-3.5" />}>
            Input
          </NavItem>
        </div>

        <ConnectControl />
        <DevicePreview profile={profile} connected={connected} />

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Lightbar, triggers, rumble & LEDs run over Bluetooth or USB. Settings stay on the
          controller after you disconnect. True voice-coil HD haptics (USB audio) are on the
          roadmap.
        </p>

        <div className="mt-auto hidden border-t border-border/70 pt-4 lg:block">
          <p className="text-[11px] text-muted-foreground">
            Free & open source. No data leaves your machine.
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground/60">
            Not affiliated with Sony Interactive Entertainment.
          </p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 px-5 py-7 sm:px-8 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-3xl space-y-9">
          <header className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <motion.h1
                key={view}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="text-xl font-semibold tracking-tight"
              >
                {view === "studio" ? "Studio" : "Input Monitor"}
              </motion.h1>
              <p className="text-sm text-muted-foreground">
                {view === "studio"
                  ? connected
                    ? "Live — every change is sent to your controller instantly."
                    : "Design your setup below, then connect to go live."
                  : "Live readout of every button, stick, trigger, touch and motion sensor."}
              </p>
            </div>
            {connected && battery ? (
              <div className="flex h-8 shrink-0 items-center gap-2 rounded-lg border border-border/70 bg-card/60 px-2.5">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                <BatteryBadge />
              </div>
            ) : null}
          </header>

          <motion.div
            key={view}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {view === "studio" ? (
                <div className="space-y-9">
                  <Section label="Profiles" delay={0.02}>
                    <ProfilesPanel />
                  </Section>

                  <Section label="Lighting" delay={0.06}>
                    <div className="space-y-3">
                      <LightingLock />
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <LightbarPanel index={0} />
                        </div>
                        <PlayerLedPanel index={1} />
                        <MicLedPanel index={2} />
                      </div>
                    </div>
                  </Section>

                  <Section label="Adaptive Triggers" delay={0.1}>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <TriggerPanel side="left" index={0} />
                      <TriggerPanel side="right" index={1} />
                    </div>
                  </Section>

                  <Section label="Haptics" delay={0.14}>
                    <RumblePanel index={0} />
                  </Section>

                  <Section label="Developer" delay={0.16}>
                    <DiagnosticsPanel />
                  </Section>
                </div>
              ) : (
                <InputMonitor active={view === "input"} />
              )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
