import { Card } from "@/components/ui/misc";
import { compact, fullNumber } from "@/lib/utils";

export function StatTile({ label, value, sub, raw }: { label: string; value: number; sub?: string; raw?: boolean }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums" title={fullNumber(value)}>
        {raw ? fullNumber(value) : compact(value)}
      </p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </Card>
  );
}

export function RangePicker({ value, onChange }: { value: number; onChange: (d: number) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-xs font-medium" role="group" aria-label="Time range">
      {[7, 30, 90].map((d) => (
        <button
          key={d}
          onClick={() => onChange(d)}
          className={`rounded-md px-3 py-1.5 transition-colors ${value === d ? "bg-primary-soft text-primary" : "text-muted hover:text-fg"}`}
        >
          {d} days
        </button>
      ))}
    </div>
  );
}
