"use client";
// Breakpoint preview in the Design system view: the landing page in three scaled iframes. They load only once the
// view is open, sized to the width it has then (as the prototype did).
import { useEffect, useRef, useState } from "react";
import { useView } from "./shell";

const SIZES = [
  ["Mobile", 375, 760],
  ["Tablet", 820, 1000],
  ["Desktop", 1280, 860],
] as const;
const GAP = 24;

export default function Frames() {
  const view = useView();
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState<number | null>(null);
  useEffect(() => {
    if (view !== "system" || k !== null || !box.current) return;
    const avail = box.current.clientWidth || 1000;
    const total = SIZES.reduce((s, [, w]) => s + w + 2, 0);
    // measured once, on first open: the frames then keep their size
    setK(Math.min(0.5, (avail - GAP * (SIZES.length - 1) - 4) / total));
  }, [view, k]);
  return (
    <div className="frames" ref={box}>
      {k !== null &&
        SIZES.map(([name, w, h]) => (
          <div key={name} className="frame">
            <p>
              {name} · {w}px ({Math.round(k * 100)}%)
            </p>
            <div className="clip" inert style={{ width: Math.floor(w * k) + 2, height: Math.floor(h * k) + 2 }}>
              <iframe
                title={`Landing page at ${w}px`}
                src={`${location.pathname}#home`}
                width={w}
                height={h}
                style={{ transform: `scale(${k})` }}
                loading="lazy"
                tabIndex={-1}
              />
            </div>
          </div>
        ))}
    </div>
  );
}
