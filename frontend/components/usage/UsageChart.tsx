"use client";

import { useState } from "react";
import type { DailyUsage } from "@/lib/api";
import { compact, fullNumber } from "@/lib/utils";

/*
 * Daily token usage: stacked bars, input (series 1, blue) + output (series 2, orange).
 * Colours from the validated categorical palette (light + dark steps checked against
 * this app's surfaces). Identity is never colour-alone: legend + tooltip + table view.
 */
const SERIES = [
  { key: "input_tokens", label: "Input tokens", cls: "fill-[#257de0] dark:fill-[#338ced]", dot: "bg-[#257de0] dark:bg-[#338ced]" },
  { key: "output_tokens", label: "Output tokens", cls: "fill-[#f47230] dark:fill-[#e76624]", dot: "bg-[#f47230] dark:bg-[#e76624]" },
] as const;

const H = 180; // plot height
const PAD_L = 44;
const PAD_B = 24;
const GAP = 2; // surface gap between stacked segments

function niceMax(v: number) {
  if (v <= 0) return 10;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

function fmtDate(d: string, long = false) {
  return new Date(d + "T00:00:00Z").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(long ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

export default function UsageChart({ data }: { data: DailyUsage[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  const max = niceMax(Math.max(0, ...data.map((d) => d.input_tokens + d.output_tokens)));
  const n = Math.max(data.length, 1);
  const W = 720;
  const plotW = W - PAD_L;
  const slot = plotW / n;
  const barW = Math.max(2, Math.min(28, slot * 0.62));
  const y = (v: number) => (v / max) * H;
  const ticks = [0, max / 2, max];
  const labelIdx = new Set([0, Math.floor((n - 1) / 2), n - 1]);
  const hovered = hover != null ? data[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5 text-muted">
            <span className={`size-2.5 rounded-sm ${s.dot}`} /> {s.label}
          </span>
        ))}
        <button onClick={() => setAsTable((t) => !t)} className="ml-auto font-medium text-primary hover:underline">
          {asTable ? "View as chart" : "View as table"}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-72 overflow-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface-2 text-left text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 text-right font-medium">Input</th>
                <th className="px-3 py-2 text-right font-medium">Output</th>
                <th className="px-3 py-2 text-right font-medium">Requests</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {[...data].reverse().map((d) => (
                <tr key={d.date}>
                  <td className="px-3 py-1.5">{fmtDate(d.date, true)}</td>
                  <td className="px-3 py-1.5 text-right">{fullNumber(d.input_tokens)}</td>
                  <td className="px-3 py-1.5 text-right">{fullNumber(d.output_tokens)}</td>
                  <td className="px-3 py-1.5 text-right">{fullNumber(d.requests)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H + PAD_B + 8}`} className="h-auto w-full" role="img" aria-label="Daily input and output tokens">
            {/* recessive grid + y labels */}
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD_L} x2={W} y1={8 + H - y(t)} y2={8 + H - y(t)} className="stroke-border" strokeWidth={1} />
                <text x={PAD_L - 8} y={8 + H - y(t) + 4} textAnchor="end" className="fill-muted text-[11px]">
                  {compact(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = PAD_L + slot * i + slot / 2;
              const hIn = y(d.input_tokens);
              const hOut = y(d.output_tokens);
              const both = hIn > 0 && hOut > 0;
              const baseY = 8 + H;
              const r = Math.min(4, barW / 2);
              return (
                <g key={d.date}>
                  {/* input: anchored to the baseline */}
                  {hIn > 0 && (
                    <path
                      className={SERIES[0].cls}
                      d={roundedTop(cx - barW / 2, baseY - hIn, barW, hIn, hOut > 0 ? 0 : r)}
                      opacity={hover == null || hover === i ? 1 : 0.45}
                    />
                  )}
                  {/* output: stacked on top with a 2px surface gap */}
                  {hOut > 0 && (
                    <path
                      className={SERIES[1].cls}
                      d={roundedTop(cx - barW / 2, baseY - hIn - (both ? GAP : 0) - hOut, barW, hOut, r)}
                      opacity={hover == null || hover === i ? 1 : 0.45}
                    />
                  )}
                  {labelIdx.has(i) && (
                    <text
                      x={i === n - 1 && n > 1 ? cx + barW / 2 : cx}
                      y={baseY + 17}
                      textAnchor={i === n - 1 && n > 1 ? "end" : "middle"}
                      className="fill-muted text-[11px]"
                    >
                      {fmtDate(d.date)}
                    </text>
                  )}
                  {/* hit target: the full column, larger than the mark */}
                  <rect
                    x={PAD_L + slot * i}
                    y={0}
                    width={slot}
                    height={H + 8}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    tabIndex={0}
                    aria-label={`${fmtDate(d.date, true)}: ${fullNumber(d.input_tokens)} input, ${fullNumber(d.output_tokens)} output tokens`}
                  />
                </g>
              );
            })}
          </svg>

          {hovered && hover != null && (
            <div
              className="pointer-events-none absolute top-0 z-10 w-48 -translate-x-1/2 rounded-lg border border-border bg-surface p-3 text-xs shadow-lg"
              style={{ left: `${((PAD_L + slot * hover + slot / 2) / W) * 100}%` }}
            >
              <p className="mb-1.5 font-medium">{fmtDate(hovered.date, true)}</p>
              {SERIES.map((s) => (
                <p key={s.key} className="flex items-center justify-between gap-3 text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-2 rounded-sm ${s.dot}`} /> {s.label.replace(" tokens", "")}
                  </span>
                  <span className="font-medium text-fg tabular-nums">{fullNumber(hovered[s.key])}</span>
                </p>
              ))}
              <p className="mt-1.5 flex justify-between border-t border-border pt-1.5 text-muted">
                Requests <span className="font-medium text-fg tabular-nums">{fullNumber(hovered.requests)}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Rect path with only the top corners rounded (data end), flat on the baseline side. */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
