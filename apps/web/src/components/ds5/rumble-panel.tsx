"use client";

import * as React from "react";
import { Waves, Play } from "lucide-react";
import { PanelCard } from "./panel-card";
import { ParamSlider } from "./param-slider";
import { Button } from "@/components/ui/button";
import { useController } from "@/lib/ds5/use-controller";

export function RumblePanel({ index }: { index?: number }) {
  const { profile, setProfile, status } = useController();
  const { rumble } = profile;
  const testTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const setRumble = (patch: Partial<typeof rumble>) =>
    setProfile((p) => ({ ...p, rumble: { ...p.rumble, ...patch } }));

  // A quick "feel it" pulse: ramp both motors then release, restoring prior values.
  const testPulse = () => {
    if (testTimer.current) clearTimeout(testTimer.current);
    const prev = { ...profile.rumble };
    setRumble({ left: 200, right: 160 });
    testTimer.current = setTimeout(() => setRumble(prev), 450);
  };

  React.useEffect(() => () => { if (testTimer.current) clearTimeout(testTimer.current); }, []);

  const pct = (n: number) => `${Math.round((n / 255) * 100)}`;

  return (
    <PanelCard
      index={index}
      title="Rumble"
      description="The two vibration motors."
      icon={<Waves className="size-4" />}
      action={
        <Button
          size="sm"
          variant="secondary"
          className="h-8 gap-1.5"
          disabled={status !== "connected"}
          onClick={testPulse}
        >
          <Play className="size-3.5" /> Test
        </Button>
      }
    >
      <div className="space-y-5">
        <ParamSlider
          label="Left motor — low frequency"
          value={rumble.left}
          min={0}
          max={255}
          format={pct}
          hint="%"
          onChange={(v) => setRumble({ left: v })}
        />
        <ParamSlider
          label="Right motor — high frequency"
          value={rumble.right}
          min={0}
          max={255}
          format={pct}
          hint="%"
          onChange={(v) => setRumble({ right: v })}
        />
      </div>
    </PanelCard>
  );
}
