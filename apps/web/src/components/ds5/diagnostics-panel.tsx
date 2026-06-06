"use client";

import { Terminal } from "lucide-react";
import { ConnectionType, encodeOutputReport } from "@ds5/protocol";
import { useController } from "@/lib/ds5/use-controller";
import { buildOutputState } from "@/lib/ds5/build-output";
import { rgbCss } from "@/lib/ds5/color";

const hex = (n: number) => "0x" + n.toString(16).padStart(2, "0").toUpperCase();

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-mono text-xs tabular-nums">{value}</span>
    </div>
  );
}

/**
 * A developer readout of the exact output report the app is sending. Useful for
 * confirming flag/offset behaviour against real hardware. Collapsed by default.
 */
export function DiagnosticsPanel() {
  const { profile, connectionType } = useController();
  const connection = connectionType ?? ConnectionType.Bluetooth;
  const isBT = connection === ConnectionType.Bluetooth;

  const output = buildOutputState(profile, 0);
  const { reportId, data } = encodeOutputReport(output, connection);

  // Reconstruct the full on-wire buffer (report id + payload) for display.
  const full = isBT ? [0x31, ...Array.from(data)] : [reportId, ...Array.from(data)];
  const base = isBT ? 2 : 1; // index of the first feature flag in `full`

  const flag0 = full[base] ?? 0;
  const flag1 = full[base + 1] ?? 0;
  const validFlag2 = full[base + 38] ?? 0;
  const ledBrightness = full[base + 42] ?? 0;
  const playerMask = full[base + 43] ?? 0;
  const r = full[base + 44] ?? 0;
  const g = full[base + 45] ?? 0;
  const b = full[base + 46] ?? 0;

  const hexString = full.map((n) => n.toString(16).padStart(2, "0")).join(" ");
  const dots = [0, 1, 2, 3, 4].map((i) => ((playerMask & (1 << i)) !== 0 ? "●" : "○")).join(" ");

  return (
    <details className="surface group rounded-xl">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
        <Terminal className="size-4 text-muted-foreground" />
        Diagnostics
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          {isBT ? "Bluetooth" : "USB"} · {hex(reportId)}
        </span>
      </summary>
      <div className="border-t border-border/70 px-4 py-3">
        <Field label="valid_flag0" value={hex(flag0)} />
        <Field label="valid_flag1" value={hex(flag1)} />
        <Field label="valid_flag2" value={hex(validFlag2)} />
        <Field
          label="lightbar"
          value={
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm ring-1 ring-white/15" style={{ background: rgbCss({ r, g, b }) }} />
              {hex(r)} {hex(g)} {hex(b)}
            </span>
          }
        />
        <Field label="player_leds" value={`${dots}  (${hex(playerMask)})`} />
        <Field label="led_brightness" value={hex(ledBrightness)} />
        <div className="mt-3 rounded-lg bg-background/60 p-2.5">
          <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
            Output report ({full.length} bytes)
          </p>
          <code className="block break-all font-mono text-[10px] leading-relaxed text-muted-foreground">
            {hexString}
          </code>
        </div>
      </div>
    </details>
  );
}
