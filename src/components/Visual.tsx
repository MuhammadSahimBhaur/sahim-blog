import type { ReactNode } from "react";
import type { Visual as VisualSpec } from "../types";
import { hashString, seededRandom } from "../importer/text";

interface Props {
  visual: VisualSpec;
  hue: number;
  seed: string;
  compact?: boolean;
}

const W = 320;
const H = 240;

function wrap(text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max && line) {
      lines.push(line);
      line = w;
    } else line = (line + " " + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function Label({ x, y, text, size = 15, max = 16, weight = 600, fill = "#fff" }: { x: number; y: number; text: string; size?: number; max?: number; weight?: number; fill?: string }) {
  const lines = wrap(text, max);
  const start = y - ((lines.length - 1) * size * 1.15) / 2;
  return (
    <text x={x} y={start} textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight={weight} fill={fill}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : size * 1.15}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

export function Visual({ visual, hue, seed, compact }: Props) {
  const rand = seededRandom(hashString(seed));
  const a = `hsl(${hue} 85% 64%)`;
  const b = `hsl(${(hue + 50) % 360} 80% 60%)`;
  const soft = `hsl(${hue} 60% 30% / 0.55)`;
  const gid = `g-${hashString(seed).toString(36)}`;
  const items = visual.items ?? [];
  const label = visual.label ?? "";

  let body: ReactNode;
  switch (visual.kind) {
    case "figure":
      body = (
        <g className="v-pop">
          <circle cx={W / 2} cy={H / 2} r={92} fill="none" stroke={soft} strokeWidth={14} />
          <circle
            cx={W / 2}
            cy={H / 2}
            r={92}
            fill="none"
            stroke={`url(#${gid})`}
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 92 * (0.55 + rand() * 0.35)} 999`}
            transform={`rotate(-90 ${W / 2} ${H / 2})`}
            className="v-draw"
          />
          <Label x={W / 2} y={H / 2} text={label} size={label.length > 8 ? 26 : 38} max={10} weight={800} />
        </g>
      );
      break;
    case "contrast":
      body = (
        <g>
          <rect x={14} y={40} width={136} height={160} rx={22} fill={soft} className="v-slide-l" />
          <rect x={170} y={40} width={136} height={160} rx={22} fill={`url(#${gid})`} className="v-slide-r" />
          <circle cx={160} cy={120} r={18} fill="#0f0e17" />
          <text x={160} y={121} textAnchor="middle" dominantBaseline="middle" fontSize={12} fontWeight={800} fill="#fff">
            VS
          </text>
          <Label x={82} y={120} text={items[0] ?? ""} size={16} max={12} />
          <Label x={238} y={120} text={items[1] ?? ""} size={16} max={12} fill="#0f0e17" weight={700} />
        </g>
      );
      break;
    case "list":
      body = (
        <g>
          {items.slice(0, 4).map((it, i) => {
            const y = 40 + i * 48 + (4 - Math.min(items.length, 4)) * 24;
            return (
              <g key={i} className="v-rise" style={{ animationDelay: `${i * 90}ms` }}>
                <rect x={30} y={y} width={260} height={38} rx={19} fill={i % 2 ? soft : `url(#${gid})`} opacity={i % 2 ? 1 : 0.9} />
                <circle cx={52} cy={y + 19} r={11} fill="#0f0e17" opacity={0.35} />
                <text x={52} y={y + 20} textAnchor="middle" dominantBaseline="middle" fontSize={12} fontWeight={800} fill="#fff">
                  {i + 1}
                </text>
                <text x={74} y={y + 20} dominantBaseline="middle" fontSize={15} fontWeight={600} fill="#fff">
                  {it.length > 26 ? `${it.slice(0, 25)}…` : it}
                </text>
              </g>
            );
          })}
        </g>
      );
      break;
    case "steps":
      body = (
        <g>
          {items.slice(0, 4).map((it, i, arr) => {
            const n = arr.length;
            const w = (W - 40) / n;
            const h = 50 + (i * 120) / Math.max(1, n - 1);
            return (
              <g key={i} className="v-rise" style={{ animationDelay: `${i * 110}ms` }}>
                <rect x={20 + i * w + 4} y={H - 20 - h} width={w - 8} height={h} rx={12} fill={`url(#${gid})`} opacity={0.45 + (0.55 * (i + 1)) / n} />
                <Label x={20 + i * w + w / 2} y={H - 20 - h - 18} text={it} size={13} max={11} />
              </g>
            );
          })}
        </g>
      );
      break;
    case "cycle": {
      const n = Math.min(items.length, 4) || 4;
      body = (
        <g>
          <circle cx={W / 2} cy={H / 2} r={78} fill="none" stroke={soft} strokeWidth={3} strokeDasharray="6 8" className="v-spin" />
          {Array.from({ length: n }).map((_, i) => {
            const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
            const x = W / 2 + Math.cos(ang) * 78;
            const y = H / 2 + Math.sin(ang) * 78;
            return (
              <g key={i} className="v-pop" style={{ animationDelay: `${i * 100}ms` }}>
                <circle cx={x} cy={y} r={30} fill={i === 0 ? `url(#${gid})` : soft} />
                <Label x={x} y={y} text={items[i] ?? ""} size={11} max={9} />
              </g>
            );
          })}
        </g>
      );
      break;
    }
    case "quote":
      body = (
        <g className="v-pop">
          <text x={W / 2} y={128} textAnchor="middle" fontSize={180} fontWeight={800} fill={`url(#${gid})`} fontFamily="Georgia, serif">
            “
          </text>
          <Label x={W / 2} y={196} text={label} size={15} max={24} weight={600} />
        </g>
      );
      break;
    case "keyword": {
      const dots = Array.from({ length: 9 }, (_, i) => ({ ang: (i / 9) * Math.PI * 2 + rand(), r: 70 + rand() * 40, s: 4 + rand() * 10 }));
      body = (
        <g>
          <g className="v-spin-slow">
            {dots.map((d, i) => (
              <circle key={i} cx={W / 2 + Math.cos(d.ang) * d.r} cy={H / 2 + Math.sin(d.ang) * d.r * 0.8} r={d.s} fill={i % 2 ? a : b} opacity={0.7} />
            ))}
          </g>
          <circle cx={W / 2} cy={H / 2} r={58} fill={`url(#${gid})`} className="v-pop" />
          <Label x={W / 2} y={H / 2} text={label} size={label.length > 9 ? 15 : 19} max={11} weight={800} fill="#0f0e17" />
        </g>
      );
      break;
    }
    default: {
      const shapes = Array.from({ length: 6 }, () => ({ x: 30 + rand() * 260, y: 30 + rand() * 180, r: 14 + rand() * 46, t: rand() }));
      body = (
        <g>
          {shapes.map((s, i) =>
            s.t > 0.5 ? (
              <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={i % 2 ? a : b} opacity={0.25 + s.t * 0.35} className="v-float" style={{ animationDelay: `${i * 300}ms` }} />
            ) : (
              <rect key={i} x={s.x - s.r / 2} y={s.y - s.r / 2} width={s.r} height={s.r} rx={8} fill={i % 2 ? b : a} opacity={0.25 + s.t * 0.4} transform={`rotate(${s.t * 90} ${s.x} ${s.y})`} className="v-float" style={{ animationDelay: `${i * 300}ms` }} />
            ),
          )}
          {label && (
            <g className="v-pop">
              <rect x={W / 2 - 80} y={H / 2 - 26} width={160} height={52} rx={26} fill="#0f0e17" opacity={0.75} />
              <Label x={W / 2} y={H / 2} text={label} size={18} max={14} weight={800} />
            </g>
          )}
        </g>
      );
    }
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={compact ? "visual compact" : "visual"} role="img" aria-label={label || items.join(", ")}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      {body}
    </svg>
  );
}

export function Cover({ title, hue, small }: { title: string; hue: number; small?: boolean }) {
  const rand = seededRandom(hashString(title));
  return (
    <div className={small ? "cover small" : "cover"} style={{ background: `linear-gradient(150deg, hsl(${hue} 70% 55%), hsl(${(hue + 60) % 360} 65% 35%))` }}>
      <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 5 }, (_, i) => (
          <circle key={i} cx={rand() * 100} cy={rand() * 140} r={10 + rand() * 30} fill="#fff" opacity={0.08 + rand() * 0.1} />
        ))}
      </svg>
      <span>{title}</span>
    </div>
  );
}
