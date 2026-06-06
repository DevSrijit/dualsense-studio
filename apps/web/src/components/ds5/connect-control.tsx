"use client";

import * as React from "react";
import { toast } from "sonner";
import { Usb, Bluetooth, PlugZap, Power, Loader2, BatteryFull, BatteryCharging } from "lucide-react";
import { ConnectionType } from "@ds5/protocol";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useController } from "@/lib/ds5/use-controller";
import { cn } from "@/lib/utils";

export function ConnectControl() {
  const { status, connectionType, connect, disconnect, error, battery } = useController();

  React.useEffect(() => {
    if (status === "error" && error) toast.error("Connection failed", { description: error });
  }, [status, error]);

  const connected = status === "connected";
  const unsupported = status === "unsupported";
  const connecting = status === "connecting";

  const label = connected
    ? `Connected · ${connectionType === ConnectionType.USB ? "USB" : "Bluetooth"}`
    : connecting
      ? "Connecting…"
      : unsupported
        ? "WebHID unavailable"
        : "Not connected";

  return (
    <div className="surface rounded-xl p-3">
      <div className="flex items-center gap-2.5 px-1 py-1">
        <span className="relative flex size-2.5 items-center justify-center">
          {connected ? (
            <span className="absolute inline-flex size-2.5 animate-ping rounded-full bg-emerald-400/60" />
          ) : null}
          <span
            className={cn(
              "relative size-2 rounded-full",
              connected ? "bg-emerald-400" : connecting ? "bg-amber-400" : "bg-muted-foreground/60",
            )}
          />
        </span>
        <span className="flex flex-1 items-center gap-1.5 text-[13px] font-medium">
          {connected ? (
            connectionType === ConnectionType.USB ? (
              <Usb className="size-3.5 text-muted-foreground" />
            ) : (
              <Bluetooth className="size-3.5 text-muted-foreground" />
            )
          ) : null}
          {label}
        </span>
        {connected && battery ? (
          <span
            className={cn(
              "flex items-center gap-1 text-xs font-medium tabular-nums",
              battery.charging || battery.full
                ? "text-emerald-400"
                : battery.percent <= 20
                  ? "text-amber-400"
                  : "text-muted-foreground",
            )}
            title={battery.charging ? "Charging" : battery.full ? "Full" : "On battery"}
          >
            {battery.charging ? (
              <BatteryCharging className="size-3.5" />
            ) : (
              <BatteryFull className="size-3.5" />
            )}
            {battery.percent}%
          </span>
        ) : null}
      </div>

      <div className="mt-2.5">
        {connected ? (
          <Button variant="secondary" className="w-full gap-2" onClick={() => void disconnect().then(() => toast("Released the controller", { description: "Your lighting & trigger settings stay on it." }))}>
            <Power className="size-4" /> Disconnect
          </Button>
        ) : unsupported ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <span tabIndex={0} className="block">
                  <Button className="w-full gap-2" disabled>
                    <PlugZap className="size-4" /> Connect
                  </Button>
                </span>
              }
            />
            <TooltipContent className="max-w-xs">
              WebHID isn’t available here. Open in Chrome, Edge, or Arc to connect a controller.
            </TooltipContent>
          </Tooltip>
        ) : (
          <Button className="w-full gap-2" onClick={() => void connect()} disabled={connecting}>
            {connecting ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />}
            Connect controller
          </Button>
        )}
      </div>
    </div>
  );
}
