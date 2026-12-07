"use client";

import type { OutfitId } from "@/lib/voice";
import { useId, type ReactNode } from "react";

/**
 * The five outfits as garments: a white linen shirt, a silk scarf, a worn denim jacket, a wool
 * cardigan and a tailored coat, each cut in its own fabric. Drawn flat, like a garment laid out
 * on a table, so a look of several layers can be fanned out the same way.
 */

const STROKE = "rgba(28,25,23,0.42)";

/** The fabric each garment is cut from. */
function Fabric({ id, uid }: { id: OutfitId; uid: string }) {
  const fid = `${uid}-${id}`;
  switch (id) {
    case "linen":
      return (
        <pattern id={fid} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#EEE5D2" />
          <path d="M0 .5H4M.5 0V4" stroke="rgba(90,66,40,.16)" strokeWidth=".7" />
        </pattern>
      );
    case "silk":
      return (
        <linearGradient id={fid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#DDB7AC" />
          <stop offset=".38" stopColor="#C49285" />
          <stop offset=".52" stopColor="#E9CBC1" />
          <stop offset=".7" stopColor="#BD8A7D" />
          <stop offset="1" stopColor="#A77568" />
        </linearGradient>
      );
    case "denim":
      return (
        <pattern id={fid} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="#5D6875" />
          <path d="M0 1H4" stroke="rgba(255,255,255,.16)" strokeWidth="1.3" />
        </pattern>
      );
    case "wool":
      return (
        <pattern id={fid} width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="5" height="5" fill="#B08A63" />
          <circle cx="2.5" cy="2.5" r="1" fill="rgba(255,255,255,.22)" />
        </pattern>
      );
    case "tailored":
      return (
        <pattern id={fid} width="7" height="7" patternUnits="userSpaceOnUse">
          <rect width="7" height="7" fill="#2A2420" />
          <path d="M.5 0V7" stroke="rgba(245,239,224,.2)" strokeWidth=".7" />
        </pattern>
      );
  }
}

function Shirt({ fill }: { fill: string }) {
  return (
    <g strokeLinejoin="round">
      <path
        d="M47 16L27 24L9 82L22 87L33 50V126Q60 134 87 126V50L98 87L111 82L93 24L73 16Q60 24 47 16Z"
        fill={fill}
        stroke={STROKE}
        strokeWidth="1.2"
      />
      <path d="M11.5 75.5L24.5 80.5M108.5 75.5L95.5 80.5" stroke={STROKE} strokeWidth="1" />
      <path d="M60 25V130" stroke={STROKE} strokeWidth="1" />
      {[44, 62, 80, 98, 116].map((y) => (
        <circle key={y} cx="60" cy={y} r="1.7" fill="#FBF8F2" stroke={STROKE} strokeWidth=".8" />
      ))}
      <path d="M47 16L53 35L60 25ZM73 16L67 35L60 25Z" fill={fill} stroke={STROKE} strokeWidth="1.2" />
    </g>
  );
}

function Scarf({ fill }: { fill: string }) {
  const fringe = (x0: number, y: number, n: number) =>
    Array.from({ length: n }, (_, i) => `M${x0 + i * 3} ${y}v8`).join("");
  return (
    <g strokeLinejoin="round">
      <path d="M80 32Q87 70 81 104H66Q70 70 64 36Z" fill={fill} stroke={STROKE} strokeWidth="1.2" />
      <path d="M40 32Q35 80 38 120H54Q52 80 56 36Z" fill={fill} stroke={STROKE} strokeWidth="1.2" />
      <path d="M34 22Q60 4 86 22L82 38Q60 26 38 38Z" fill={fill} stroke={STROKE} strokeWidth="1.2" />
      <path d="M52 30Q60 26 68 30L66 45Q60 47 54 45Z" fill={fill} stroke={STROKE} strokeWidth="1.2" />
      <path d={`${fringe(40, 120, 5)}${fringe(68, 104, 5)}`} stroke="#A77568" strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

function Jacket({ fill }: { fill: string }) {
  const stitch = "#E2C98F";
  return (
    <g strokeLinejoin="round">
      <path
        d="M46 16L26 22L10 84L23 88L32 52V112H88V52L97 88L110 84L94 22L74 16Q60 22 46 16Z"
        fill={fill}
        stroke={STROKE}
        strokeWidth="1.2"
      />
      <path d="M32 102H88" stroke={stitch} strokeWidth=".9" strokeDasharray="2 1.6" />
      <path d="M57 26V112M63 26V112" stroke={stitch} strokeWidth=".9" strokeDasharray="2 1.6" />
      <path d="M39 50h15v14H39ZM66 50h15v14H66Z" fill="none" stroke={stitch} strokeWidth=".9" strokeDasharray="2 1.6" />
      <path d="M39 55.5H54M66 55.5H81" stroke={stitch} strokeWidth=".9" />
      {[46, 64, 82, 107].map((y) => (
        <circle key={y} cx="60" cy={y} r="1.9" fill="#C9A35B" />
      ))}
      <path d="M46 16L38 32L57 38L60 24ZM74 16L82 32L63 38L60 24Z" fill={fill} stroke={STROKE} strokeWidth="1.2" />
    </g>
  );
}

function Cardigan({ fill }: { fill: string }) {
  const ribs = (x0: number, x1: number, y0: number, y1: number) =>
    Array.from({ length: Math.floor((x1 - x0) / 3.2) }, (_, i) => `M${(x0 + 1.6 + i * 3.2).toFixed(1)} ${y0}V${y1}`).join("");
  return (
    <g strokeLinejoin="round">
      <path
        d="M46 14L28 22L12 86L25 90L34 52V126H86V52L95 90L108 86L92 22L74 14L60 54Z"
        fill={fill}
        stroke={STROKE}
        strokeWidth="1.2"
      />
      <path d="M34 118H86" stroke={STROKE} strokeWidth="1" />
      <path d={ribs(34, 86, 118, 126)} stroke="rgba(28,25,23,.22)" strokeWidth=".8" />
      <path d="M13.8 79L26.5 83M106.2 79L93.5 83" stroke={STROKE} strokeWidth="1" />
      <path d="M49.5 14L60 46.5L70.5 14" fill="none" stroke={STROKE} strokeWidth="1" />
      <path d="M60 54V126" stroke={STROKE} strokeWidth="1" />
      {[64, 80, 96, 111].map((y) => (
        <circle key={y} cx="60" cy={y} r="1.8" fill="#6B4E33" />
      ))}
    </g>
  );
}

function Coat({ fill }: { fill: string }) {
  const detail = "rgba(245,239,224,.45)";
  return (
    <g strokeLinejoin="round">
      <path
        d="M46 14L26 20L12 92L25 95L33 54L31 136H89L87 54L95 95L108 92L94 20L74 14L60 62Z"
        fill={fill}
        stroke={STROKE}
        strokeWidth="1.2"
      />
      <path d="M46 14L39 30L47 33L42 38L60 62M74 14L81 30L73 33L78 38L60 62" fill="none" stroke={detail} strokeWidth="1" />
      <path d="M60 62V136" stroke={detail} strokeWidth="1" />
      <path d="M37 100H53M67 100H83" stroke={detail} strokeWidth="1.2" />
      {[
        [54, 74],
        [66, 74],
        [54, 90],
        [66, 90],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill="#C2A06A" />
      ))}
    </g>
  );
}

const SHAPES: Record<OutfitId, (p: { fill: string }) => ReactNode> = {
  linen: Shirt,
  silk: Scarf,
  denim: Jacket,
  wool: Cardigan,
  tailored: Coat,
};

/** One garment, optionally on a hanger. `size` is its width in pixels. */
export function Garment({
  id,
  size = 64,
  hanger = false,
  title,
}: {
  id: OutfitId;
  size?: number;
  hanger?: boolean;
  /** Read aloud instead of hiding it — for a garment that stands alone. */
  title?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const Shape = SHAPES[id];
  const top = hanger ? -22 : 0;
  const height = 140 - top;
  return (
    <svg
      viewBox={`0 ${top} 120 ${height}`}
      width={size}
      height={(size * height) / 120}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className="block overflow-visible"
    >
      <defs>
        <Fabric id={id} uid={uid} />
      </defs>
      {hanger && (
        <path
          d="M60 -20q5 0 5 5t-5 5.5V-6M60 -6L35 8.5H85Z"
          fill="none"
          stroke="#8B7355"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      <Shape fill={`url(#${uid}-${id})`} />
    </svg>
  );
}

/** A look of one to three garments fanned out, the first underneath and the last on top. */
export function LookFan({ look, size = 60 }: { look: readonly OutfitId[]; size?: number }) {
  const n = look.length;
  const step = size * 0.52;
  const tilt = n === 1 ? [0] : n === 2 ? [-5, 5] : [-8, 0, 8];
  return (
    <div
      className="relative shrink-0"
      style={{ width: size + (n - 1) * step, height: (size * 140) / 120 }}
      aria-hidden
    >
      {look.map((id, i) => (
        <div
          key={id}
          className="absolute top-0 drop-shadow-[0_2px_3px_rgba(28,25,23,0.18)]"
          style={{ left: i * step, transform: `rotate(${tilt[i] ?? 0}deg)`, zIndex: i }}
        >
          <Garment id={id} size={size} />
        </div>
      ))}
    </div>
  );
}
