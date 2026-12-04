import { useId, useState } from "react";
import { colorAvance } from "@/features/tareas/lib/tareasUi";

// Gráficas livianas en SVG: toman los colores del tema (claro/oscuro) y se
// ajustan al ancho de su contenedor. No dependen de ninguna librería.

// ── Anillo de avance ─────────────────────────────────────────────────────────
interface ProgressRingProps {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  color?: string;
}

export function ProgressRing({ value, size = 120, stroke = 12, label, color }: ProgressRingProps) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const col = color ?? colorAvance(v);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-container-highest)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={col}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-headline text-2xl font-extrabold leading-none">{Math.round(v)}%</span>
        {label ? <span className="mt-1 text-[10px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">{label}</span> : null}
      </div>
    </div>
  );
}

// ── Barra de progreso ────────────────────────────────────────────────────────
export function ProgressBar({ value, color, height = 8 }: { value: number; color?: string; height?: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      className="w-full overflow-hidden rounded-full bg-[var(--color-surface-container-highest)]"
      style={{ height }}
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full"
        style={{ width: `${v}%`, background: color ?? colorAvance(v), transition: "width 500ms ease" }}
      />
    </div>
  );
}

// ── Dona ─────────────────────────────────────────────────────────────────────
export interface DonutItem {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  data,
  centerValue,
  centerLabel,
  size = 180
}: {
  data: DonutItem[];
  centerValue?: string | number;
  centerLabel?: string;
  size?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const stroke = 26;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acumulado = 0;

  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-container-highest)" strokeWidth={stroke} />
          {total > 0
            ? data.map((d, i) => {
                if (d.value <= 0) return null;
                const len = (d.value / total) * c;
                const gap = data.filter((x) => x.value > 0).length > 1 ? 2 : 0;
                const el = (
                  <circle
                    key={d.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke={d.color}
                    strokeWidth={hover === i ? stroke + 4 : stroke}
                    strokeDasharray={`${Math.max(len - gap, 0)} ${c}`}
                    strokeDashoffset={-acumulado}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    style={{ transition: "stroke-width 150ms ease", cursor: "default" }}
                  >
                    <title>{`${d.label}: ${d.value}`}</title>
                  </circle>
                );
                acumulado += len;
                return el;
              })
            : null}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-headline text-3xl font-extrabold leading-none">
            {hover !== null ? data[hover]?.value : (centerValue ?? total)}
          </span>
          <span className="mt-1 max-w-[110px] text-[11px] text-[var(--color-on-surface-variant)]">
            {hover !== null ? data[hover]?.label : centerLabel}
          </span>
        </div>
      </div>
      <ul className="space-y-1.5 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: d.color }} />
            <span className="text-[var(--color-on-surface-variant)]">{d.label}</span>
            <strong className="ml-auto pl-3 tabular-nums">{d.value}</strong>
            <span className="w-10 text-right text-xs tabular-nums text-[var(--color-on-surface-variant)]">
              {total > 0 ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Barras horizontales (por área / por persona) ─────────────────────────────
export interface HBarItem {
  key: string | number;
  label: string;
  sublabel?: string;
  value: number; // 0–100
  right?: string;
}

export function HBarChart({ items, emptyText = "Sin datos en este período" }: { items: HBarItem[]; emptyText?: string }) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-[var(--color-on-surface-variant)]">{emptyText}</p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold">
              {it.label}
              {it.sublabel ? <span className="ml-2 text-xs font-normal text-[var(--color-on-surface-variant)]">{it.sublabel}</span> : null}
            </span>
            <span className="shrink-0 text-xs tabular-nums text-[var(--color-on-surface-variant)]">
              {it.right ? `${it.right} · ` : ""}
              <strong className="text-[var(--color-on-surface)]">{Math.round(it.value)}%</strong>
            </span>
          </div>
          <ProgressBar value={it.value} />
        </li>
      ))}
    </ul>
  );
}

// ── Tendencia por día: columnas (tareas) + línea (% de avance) ───────────────
export interface TrendPoint {
  label: string;
  total: number;
  completadas: number;
  avance: number;
}

export function TrendChart({ data, height = 220 }: { data: TrendPoint[]; height?: number }) {
  const gid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 34, r: 34, t: 14, b: 26 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const maxTotal = Math.max(4, ...data.map((d) => d.total));
  const paso = Math.ceil(maxTotal / 4);
  const maxY = paso * 4;
  const n = Math.max(data.length, 1);
  const slot = iw / n;
  const bw = Math.min(26, slot * 0.6);
  const x = (i: number) => pad.l + slot * i + slot / 2;
  const yT = (v: number) => pad.t + ih - (v / maxY) * ih;
  const yP = (v: number) => pad.t + ih - (v / 100) * ih;
  const hayDatos = data.some((d) => d.total > 0);
  const puntos = data.map((d, i) => ({ d, i })).filter(({ d }) => d.total > 0);
  const linea = puntos.map(({ d, i }, k) => `${k === 0 ? "M" : "L"}${x(i)},${yP(d.avance)}`).join(" ");
  const cadaCuanto = Math.ceil(n / 12);

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Tareas y avance por día">
        <defs>
          <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((k) => {
          const v = paso * k;
          return (
            <g key={k}>
              <line x1={pad.l} x2={W - pad.r} y1={yT(v)} y2={yT(v)} stroke="var(--color-outline-variant)" strokeOpacity="0.35" strokeDasharray={k === 0 ? undefined : "3 4"} />
              <text x={pad.l - 6} y={yT(v) + 3} textAnchor="end" fontSize="10" fill="var(--color-on-surface-variant)">{v}</text>
              <text x={W - pad.r + 6} y={yT(v) + 3} fontSize="10" fill="var(--color-on-surface-variant)">{k * 25}%</text>
            </g>
          );
        })}
        {data.map((d, i) => (
          <g key={d.label + i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={pad.l + slot * i} y={pad.t} width={slot} height={ih} fill="transparent" />
            <rect x={x(i) - bw / 2} y={yT(d.total)} width={bw} height={Math.max(0, pad.t + ih - yT(d.total))} rx="3" fill={`url(#g${gid})`} opacity={hover === null || hover === i ? 1 : 0.5} />
            <rect x={x(i) - bw / 2} y={yT(d.completadas)} width={bw} height={Math.max(0, pad.t + ih - yT(d.completadas))} rx="3" fill="var(--color-success)" opacity={hover === null || hover === i ? 0.95 : 0.5} />
            {i % cadaCuanto === 0 ? (
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--color-on-surface-variant)">{d.label}</text>
            ) : null}
          </g>
        ))}
        {hayDatos && linea ? (
          <>
            <path d={linea} fill="none" stroke="var(--color-tertiary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {puntos.map(({ d, i }) => (
              <circle key={i} cx={x(i)} cy={yP(d.avance)} r={hover === i ? 5 : 3.5} fill="var(--color-surface-container-low)" stroke="var(--color-tertiary)" strokeWidth="2" />
            ))}
          </>
        ) : null}
        {hover !== null && data[hover] ? (
          <g pointerEvents="none">
            <rect x={Math.min(Math.max(x(hover) - 62, 2), W - 126)} y={2} width="124" height="40" rx="6" fill="var(--color-surface-container-highest)" stroke="var(--color-outline-variant)" />
            <text x={Math.min(Math.max(x(hover) - 62, 2), W - 126) + 8} y={16} fontSize="10" fontWeight="700" fill="var(--color-on-surface)">
              {data[hover]!.label}: {data[hover]!.total} tareas
            </text>
            <text x={Math.min(Math.max(x(hover) - 62, 2), W - 126) + 8} y={31} fontSize="10" fill="var(--color-on-surface-variant)">
              {data[hover]!.completadas} completadas · {data[hover]!.avance}%
            </text>
          </g>
        ) : null}
      </svg>
      {!hayDatos ? (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-[var(--color-on-surface-variant)]">Sin tareas en este período</p>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[var(--color-on-surface-variant)]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-primary)]" />Tareas</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-success)]" />Completadas</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-[var(--color-tertiary)]" />% de avance</span>
      </div>
    </div>
  );
}
