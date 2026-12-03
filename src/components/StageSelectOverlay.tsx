import React, { useMemo, useState } from 'react';
import { LEVELS } from '../game/levels';
import { formatRecordTime } from '../game/progression';
import { DifficultyTier } from '../game/types';

interface StageSelectOverlayProps {
  clearedStages: number[];
  bestTimes: Record<number, number>;
  highestUnlockedStage: number;
  allTimeBest: number | null;
  onLaunchStage: (stageIdx: number) => void;
  onBack: () => void;
}

interface PathNodeCoord {
  x: number;
  y: number;
}

const MAP_W = 1120;
const MAP_H = 442;

/**
 * Serpentine braided aqueduct path coordinates for Stages 1..10:
 * Upper terrace flows left -> right (1 -> 5),
 * eastern hairpin curves down into lower terrace flowing right -> left (6 -> 10).
 */
const PATH_NODES: PathNodeCoord[] = [
  { x: 112, y: 110 }, // Stage 1
  { x: 310, y: 74 },  // Stage 2
  { x: 508, y: 114 }, // Stage 3
  { x: 706, y: 74 },  // Stage 4 (Hard tier begins)
  { x: 904, y: 112 }, // Stage 5
  { x: 904, y: 306 }, // Stage 6 (Eastern hairpin turn)
  { x: 706, y: 342 }, // Stage 7
  { x: 508, y: 302 }, // Stage 8
  { x: 310, y: 342 }, // Stage 9
  { x: 112, y: 306 }, // Stage 10 (Apex Sovereign)
];

function buildSegmentPath(fromIdx: number): string {
  const a = PATH_NODES[fromIdx];
  const b = PATH_NODES[fromIdx + 1];

  // Sweeping eastern aqueduct bend between Stage 5 (index 4) and Stage 6 (index 5)
  if (fromIdx === 4) {
    return `M ${a.x} ${a.y} C 1072 ${a.y}, 1072 ${b.y}, ${b.x} ${b.y}`;
  }

  const midX = (a.x + b.x) / 2;
  return `M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;
}

function getSegmentMidpoint(fromIdx: number): { x: number; y: number; angle: number } {
  const a = PATH_NODES[fromIdx];
  const b = PATH_NODES[fromIdx + 1];

  if (fromIdx === 4) {
    // Apex of cubic Bezier at t=0.5: 0.25*904 + 0.75*1072 = 1030
    return { x: 1030, y: (a.y + b.y) / 2, angle: 90 };
  }

  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = (b.y - a.y) * 1.35;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x: mx, y: my, angle };
}

function getTierAccent(tier: DifficultyTier): {
  text: string;
  stroke: string;
  ringBg: string;
} {
  if (tier === 'Hard') {
    return {
      text: '#FF968B',
      stroke: '#E46A63',
      ringBg: 'rgba(228, 106, 99, 0.14)',
    };
  }
  if (tier === 'Medium') {
    return {
      text: '#F6C667',
      stroke: '#E2AC4C',
      ringBg: 'rgba(226, 172, 76, 0.14)',
    };
  }
  return {
    text: '#88E8F5',
    stroke: '#60D5E6',
    ringBg: 'rgba(96, 213, 230, 0.14)',
  };
}

export const StageSelectOverlay: React.FC<StageSelectOverlayProps> = ({
  clearedStages,
  bestTimes,
  highestUnlockedStage,
  allTimeBest,
  onLaunchStage,
  onBack,
}) => {
  const clearedSet = useMemo(() => new Set(clearedStages), [clearedStages]);
  const defaultFocusIdx = Math.min(highestUnlockedStage, LEVELS.length - 1);
  const [inspectedIdx, setInspectedIdx] = useState<number>(defaultFocusIdx);

  const inspectedLevel = LEVELS[inspectedIdx] ?? LEVELS[0];
  const inspectedLocked = inspectedLevel.index > highestUnlockedStage;
  const inspectedCleared = clearedSet.has(inspectedLevel.index);
  const inspectedBest = bestTimes[inspectedLevel.index];
  const inspectedAccent = getTierAccent(inspectedLevel.difficulty);

  const segments = useMemo(
    () =>
      Array.from({ length: LEVELS.length - 1 }, (_, i) => ({
        index: i,
        d: buildSegmentPath(i),
        mid: getSegmentMidpoint(i),
        toTier: LEVELS[i + 1].difficulty,
      })),
    [],
  );

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 sm:px-8 py-4 sm:py-5 overflow-y-auto animate-stage-map-enter"
      style={{
        background:
          'radial-gradient(ellipse 85% 70% at 50% 42%, rgba(18, 32, 42, 0.90) 0%, rgba(10, 17, 23, 0.95) 68%, rgba(7, 12, 17, 0.98) 100%)',
      }}
    >
      {/* Top Expedition Header */}
      <header className="w-full max-w-[1120px] flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onBack();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#495B68] bg-[#14202A]/90 hover:bg-[#1D2D3B] hover:border-[#C9A463] text-xs font-semibold uppercase tracking-wider text-[#D8D3C6] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#84EEFA]"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>

        <div className="flex flex-col items-center text-center">
          <h1 className="font-display text-2xl sm:text-[30px] font-bold tracking-wide text-[#F4EBD9] leading-tight">
            Aqueduct Expedition
          </h1>
          <p className="text-xs text-[#9FB0BC] mt-0.5 tracking-wide">
            Purify each confluence along the delta to unseal the next sluice
          </p>
        </div>

        <div className="flex items-center gap-5 text-right">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B6A78A]">
              {allTimeBest !== null ? 'All-Time Best' : 'Route Progress'}
            </span>
            <span
              className="font-mono-tabular text-sm font-semibold"
              style={{ color: allTimeBest !== null ? '#F3D28A' : '#E5DEC9' }}
            >
              {allTimeBest !== null
                ? formatRecordTime(allTimeBest)
                : `${clearedStages.length} / ${LEVELS.length} Purified`}
            </span>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* DESKTOP WINDING AQUEDUCT PATH MAP (lg and up)                         */}
      {/* ===================================================================== */}
      <div
        className="hidden lg:block relative w-full max-w-[1120px] my-2 shrink-0 select-none"
        style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}
        role="group"
        aria-label="All 10 Stages Expedition Path"
      >
        {/* Architectural Canal Conduit SVG */}
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="conduitClearedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#62DCEB" />
              <stop offset="50%" stopColor="#9AF3FA" />
              <stop offset="100%" stopColor="#E4C178" />
            </linearGradient>
            <linearGradient id="conduitHardGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E4C178" />
              <stop offset="50%" stopColor="#F59E84" />
              <stop offset="100%" stopColor="#E86E66" />
            </linearGradient>
          </defs>

          {/* Subtle blueprint compass/terrace guide hairlines */}
          <line
            x1="44"
            y1="208"
            x2="968"
            y2="208"
            stroke="#273A48"
            strokeWidth="1"
            strokeDasharray="3 9"
            opacity="0.5"
          />
          <text
            x="48"
            y="24"
            fill="#667D8D"
            fontSize="10"
            fontWeight="600"
            letterSpacing="2.2"
          >
            UPPER CONFLUENCE · STAGES 1–5
          </text>
          <text
            x="48"
            y="236"
            fill="#8D6E6B"
            fontSize="10"
            fontWeight="600"
            letterSpacing="2.2"
          >
            ABYSSAL TERRACE · STAGES 6–10 (HARD)
          </text>

          {/* Hard Tier Threshold Engraving between Stage 3 and Stage 4 */}
          <g transform="translate(607, 94)">
            <line
              x1="0"
              y1="-30"
              x2="0"
              y2="28"
              stroke={highestUnlockedStage >= 3 ? '#E47B73' : '#3C4E5B'}
              strokeWidth="1"
              strokeDasharray="2 4"
              opacity="0.7"
            />
            <polygon
              points="0,-9 7,0 0,9 -7,0"
              fill="#121E28"
              stroke={highestUnlockedStage >= 3 ? '#FF968B' : '#4C606E'}
              strokeWidth="1.5"
            />
            <rect
              x="-38"
              y="-48"
              width="76"
              height="15"
              rx="3"
              fill="#0D1720"
              opacity="0.88"
            />
            <text
              x="0"
              y="-37"
              textAnchor="middle"
              fill={highestUnlockedStage >= 3 ? '#FF968B' : '#7B909F'}
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="1.8"
            >
              HARD TIER
            </text>
          </g>

          {/* Individual Animated Conduit Segments */}
          {segments.map((seg) => {
            const fromCleared = clearedSet.has(seg.index);
            const toUnlocked = seg.index + 1 <= highestUnlockedStage;
            const isFrontierFeed =
              fromCleared && seg.index + 1 === highestUnlockedStage && !clearedSet.has(seg.index + 1);
            const isActiveFlow = fromCleared && toUnlocked;
            const isHardSegment = seg.toTier === 'Hard';

            return (
              <g key={seg.index}>
                {/* Outer aqueduct stone casing */}
                <path
                  d={seg.d}
                  fill="none"
                  stroke="#0C141B"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                {/* Inner brass-stone channel wall */}
                <path
                  d={seg.d}
                  fill="none"
                  stroke={isActiveFlow ? '#2E4959' : '#1D2C37'}
                  strokeWidth="9"
                  strokeLinecap="round"
                />

                {isActiveFlow ? (
                  <>
                    {/* Illuminated purified conduit core */}
                    <path
                      d={seg.d}
                      fill="none"
                      stroke={isHardSegment ? 'url(#conduitHardGrad)' : 'url(#conduitClearedGrad)'}
                      strokeWidth={isFrontierFeed ? '3.4' : '3'}
                      strokeLinecap="round"
                      opacity={isFrontierFeed ? 0.95 : 0.78}
                    />
                    {/* Continuous animated flowing elixir stream */}
                    <path
                      d={seg.d}
                      fill="none"
                      stroke={isFrontierFeed ? '#FCE4A6' : '#C9FAFF'}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeDasharray="10 26"
                      className="animate-canal-flow"
                      opacity="0.92"
                    />
                    {/* Traveling luminous alembic droplet */}
                    <path
                      d={seg.d}
                      fill="none"
                      stroke="#FFF6DD"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="3 157"
                      className="animate-canal-spark"
                      opacity="0.85"
                    />
                  </>
                ) : (
                  <>
                    {/* Sealed dry channel dashed guide */}
                    <path
                      d={seg.d}
                      fill="none"
                      stroke="#344653"
                      strokeWidth="2"
                      strokeDasharray="5 8"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                  </>
                )}

                {/* Subtle directional chevron or sluice gate at midpoint (skip S3->S4 which has Hard Gate) */}
                {seg.index !== 2 && (
                  <g
                    transform={`translate(${seg.mid.x}, ${seg.mid.y}) rotate(${seg.mid.angle})`}
                    opacity={isActiveFlow ? 0.9 : 0.55}
                  >
                    {isActiveFlow ? (
                      <polyline
                        points="-4,-4.5 2,0 -4,4.5"
                        fill="none"
                        stroke={isFrontierFeed ? '#F7D78C' : '#9CF4FC'}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <line
                        x1="0"
                        y1="-6"
                        x2="0"
                        y2="6"
                        stroke="#485B69"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Interactive Medallion Stage Nodes Anchored Along the Winding Path */}
        {LEVELS.map((lvl, idx) => {
          const coord = PATH_NODES[idx];
          const cleared = clearedSet.has(lvl.index);
          const locked = lvl.index > highestUnlockedStage;
          const isFrontier = lvl.index === highestUnlockedStage && !cleared;
          const isApex = lvl.index === LEVELS.length - 1;
          const isInspected = inspectedIdx === lvl.index;
          const best = bestTimes[lvl.index];
          const accent = getTierAccent(lvl.difficulty);

          const leftPct = `${(coord.x / MAP_W) * 100}%`;
          const topPct = `${(coord.y / MAP_H) * 100}%`;

          return (
            <div
              key={lvl.index}
              className="absolute animate-node-pop"
              style={{
                left: leftPct,
                top: topPct,
                animationDelay: `${idx * 48}ms`,
              }}
              onMouseEnter={() => setInspectedIdx(lvl.index)}
            >
              {/* Expanding concentric sonar rings on the active Frontier stage */}
              {isFrontier && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[-11px] rounded-full border border-[#F0CA7A]/75 animate-frontier-ring"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[-11px] rounded-full border border-[#84EEFA]/55 animate-frontier-ring-delayed"
                  />
                </>
              )}

              {/* Subtle Apex diamond filigree halo for Stage 10 */}
              {isApex && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[-7px] rotate-45 rounded-[10px] border transition-colors duration-200"
                  style={{
                    borderColor: locked
                      ? 'rgba(72, 92, 108, 0.45)'
                      : 'rgba(240, 202, 122, 0.72)',
                  }}
                />
              )}

              {/* Hover/Focus inspection halo */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[-6px] rounded-full border transition-all duration-150"
                style={{
                  borderColor: isInspected
                    ? locked
                      ? 'rgba(130, 152, 168, 0.5)'
                      : accent.stroke
                    : 'transparent',
                  transform: isInspected ? 'scale(1.04)' : 'scale(0.94)',
                  opacity: isInspected ? 1 : 0,
                }}
              />

              {/* Interactive Medallion Button */}
              <button
                type="button"
                disabled={locked}
                data-stage-card={lvl.index + 1}
                aria-label={
                  locked
                    ? `Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty}, Locked — complete Stage ${lvl.index} to unlock)`
                    : `Play Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty})${cleared && typeof best === 'number' ? `, Best ${formatRecordTime(best)}` : ''}`
                }
                onFocus={() => setInspectedIdx(lvl.index)}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!locked) {
                    onLaunchStage(lvl.index);
                  }
                }}
                className={`group relative flex flex-col items-center justify-center rounded-full border-2 transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#84EEFA] ${
                  isApex || isFrontier ? 'w-[66px] h-[66px]' : 'w-[60px] h-[60px]'
                } ${
                  locked
                    ? 'border-[#2E3F4C] bg-[#101A22] text-[#607381] cursor-not-allowed'
                    : isFrontier
                      ? 'border-[#E7C06D] bg-[#192C3A] text-[#FFF4DC] cursor-pointer hover:scale-110 shadow-[0_8px_24px_rgba(0,0,0,0.55)]'
                      : 'bg-[#132430] text-[#F4EBD9] cursor-pointer hover:scale-110 shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
                }`}
                style={
                  !locked && !isFrontier
                    ? {
                        borderColor: accent.stroke,
                        backgroundImage: `radial-gradient(circle at 35% 28%, ${accent.ringBg}, rgba(15, 27, 36, 0.96) 72%)`,
                      }
                    : isFrontier
                      ? {
                          backgroundImage:
                            'radial-gradient(circle at 35% 28%, rgba(235, 194, 108, 0.28), rgba(20, 36, 48, 0.98) 72%)',
                        }
                      : undefined
                }
              >
                {/* Inner engraved ring */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[4px] rounded-full border"
                  style={{
                    borderColor: locked
                      ? 'rgba(72, 92, 106, 0.25)'
                      : isFrontier
                        ? 'rgba(244, 211, 134, 0.48)'
                        : 'rgba(255, 255, 255, 0.14)',
                  }}
                />

                {locked ? (
                  <div className="flex flex-col items-center justify-center gap-0.5">
                    <svg
                      width="12"
                      height="13"
                      viewBox="0 0 10 11"
                      fill="none"
                      aria-hidden="true"
                      className="text-[#5C707E]"
                    >
                      <rect x="1.5" y="4.8" width="7" height="5.2" rx="1" fill="currentColor" />
                      <path
                        d="M3 4.8V3.4C3 2.2 3.9 1.3 5 1.3C6.1 1.3 7 2.2 7 3.4V4.8"
                        stroke="currentColor"
                        strokeWidth="1.2"
                      />
                    </svg>
                    <span className="font-mono-tabular text-[11px] font-semibold leading-none text-[#647886]">
                      {String(lvl.index + 1).padStart(2, '0')}
                    </span>
                  </div>
                ) : (
                  <span className="font-display text-xl font-bold leading-none tracking-tight">
                    {lvl.index + 1}
                  </span>
                )}

                {/* Cleared check crest */}
                {cleared && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#0E202B] border flex items-center justify-center"
                    style={{ borderColor: accent.stroke }}
                  >
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 12 12"
                      fill="none"
                      stroke={accent.text}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="2.2 6.4 4.9 9 9.8 3.2" />
                    </svg>
                  </span>
                )}
              </button>

              {/* Unboxed Typography Label Anchored Cleanly Below Medallion */}
              <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[calc(100%+9px)] w-[186px] text-center">
                <div
                  className={`font-display text-[12.5px] font-semibold leading-tight transition-colors ${
                    locked
                      ? 'text-[#677A88]'
                      : isInspected || isFrontier
                        ? 'text-[#FFF6E4]'
                        : 'text-[#DCE5EC]'
                  }`}
                >
                  {lvl.name}
                </div>
                <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                  <span style={{ color: locked ? '#536572' : accent.text }}>
                    {lvl.difficulty}
                  </span>
                  {cleared && typeof best === 'number' && (
                    <>
                      <span className="text-[#4B606E]">·</span>
                      <span className="font-mono-tabular text-[#D9D2C1]">
                        {formatRecordTime(best)}
                      </span>
                    </>
                  )}
                  {isFrontier && (
                    <>
                      <span className="text-[#5C6B74]">·</span>
                      <span className="text-[#F0CA7A]">Next</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* MOBILE / TABLET VERTICAL SERPENTINE TRAIL (< lg)                      */}
      {/* ===================================================================== */}
      <div
        className="lg:hidden relative w-full max-w-lg my-3 pl-9 pr-1 flex flex-col gap-2.5"
        role="group"
        aria-label="All 10 Stages Expedition Trail"
      >
        {/* Vertical Aqueduct Rail */}
        <div
          aria-hidden="true"
          className="absolute left-[15px] top-4 bottom-4 w-[3px] rounded-full bg-[#1E2E3A]"
        />
        {highestUnlockedStage > 0 && (
          <div
            aria-hidden="true"
            className="absolute left-[15px] top-4 w-[3px] rounded-full"
            style={{
              height: `${(Math.min(highestUnlockedStage, LEVELS.length - 1) / (LEVELS.length - 1)) * 92}%`,
              background: 'linear-gradient(180deg, #68DFEF 0%, #E7C06D 55%, #E86E66 100%)',
            }}
          />
        )}

        {LEVELS.map((lvl, idx) => {
          const cleared = clearedSet.has(lvl.index);
          const locked = lvl.index > highestUnlockedStage;
          const isFrontier = lvl.index === highestUnlockedStage && !cleared;
          const best = bestTimes[lvl.index];
          const accent = getTierAccent(lvl.difficulty);

          return (
            <div
              key={lvl.index}
              className="relative animate-mobile-node"
              style={{ animationDelay: `${idx * 35}ms` }}
            >
              {/* Rail Node Dot */}
              <span
                aria-hidden="true"
                className="absolute -left-[29px] top-1/2 -translate-y-1/2 w-[15px] h-[15px] rounded-full border-2 flex items-center justify-center bg-[#0F1922]"
                style={{
                  borderColor: locked ? '#334552' : isFrontier ? '#F0CA7A' : accent.stroke,
                }}
              >
                {!locked && (
                  <span
                    className="w-[5px] h-[5px] rounded-full"
                    style={{ backgroundColor: isFrontier ? '#F0CA7A' : accent.text }}
                  />
                )}
              </span>

              <button
                type="button"
                disabled={locked}
                data-stage-card={lvl.index + 1}
                aria-label={
                  locked
                    ? `Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty}, Locked — complete Stage ${lvl.index} to unlock)`
                    : `Play Stage ${lvl.index + 1}: ${lvl.name} (${lvl.difficulty})${cleared && typeof best === 'number' ? `, Best ${formatRecordTime(best)}` : ''}`
                }
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!locked) {
                    onLaunchStage(lvl.index);
                  }
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                  locked
                    ? 'border-[#22313C] bg-[#0F1820]/75 text-[#647683] cursor-not-allowed'
                    : isFrontier
                      ? 'border-[#D5AE64] bg-[#182936]/95 text-[#F4EBD9] cursor-pointer'
                      : 'border-[#334857] bg-[#13212C]/90 text-[#F4EBD9] hover:border-[#C9A463] cursor-pointer'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                    <span className="font-mono-tabular text-[#C9A463]">
                      {`Stage ${lvl.index + 1}`}
                    </span>
                    <span style={{ color: locked ? '#596C79' : accent.text }}>
                      {lvl.difficulty}
                    </span>
                  </div>
                  <div className="font-display text-sm font-semibold truncate mt-0.5">
                    {lvl.name}
                  </div>
                </div>
                <div className="shrink-0 text-right text-xs font-semibold">
                  {locked ? (
                    <span className="text-[#5C6F7C]">{`Clear ${lvl.index}`}</span>
                  ) : cleared && typeof best === 'number' ? (
                    <span className="font-mono-tabular text-[#88E8F5]">
                      {formatRecordTime(best)}
                    </span>
                  ) : (
                    <span className="text-[#F0CA7A]">Play →</span>
                  )}
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* STAGE BRIEFING DECK + CONTROLS FOOTER                                 */}
      {/* ===================================================================== */}
      <footer className="w-full max-w-[1120px] flex flex-col gap-2.5 shrink-0">
        {/* Desktop Focused Stage Briefing Bar (updates dynamically on hover/focus) */}
        <div
          key={inspectedLevel.index}
          className="hidden lg:flex items-center justify-between gap-6 px-5 py-3.5 rounded-lg border border-[#324654]/90 bg-[#101C26]/92 shadow-[0_12px_32px_rgba(0,0,0,0.45)] animate-briefing-reveal"
        >
          {/* Left: Stage Identity & Subtitle */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
              <span className="font-mono-tabular text-[#C9A463]">
                {`Stage ${String(inspectedLevel.index + 1).padStart(2, '0')} of ${LEVELS.length}`}
              </span>
              <span className="text-[#445866]">·</span>
              <span style={{ color: inspectedLocked ? '#6E8290' : inspectedAccent.text }}>
                {inspectedLevel.difficulty}
              </span>
              {inspectedLevel.mechanicTag && (
                <>
                  <span className="text-[#445866]">·</span>
                  <span className="text-[#9AB0BE]">{inspectedLevel.mechanicTag}</span>
                </>
              )}
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <h2 className="font-display text-lg font-bold text-[#F5ECDA] whitespace-nowrap">
                {inspectedLevel.name}
              </h2>
              <p className="text-xs text-[#9BB0BD] truncate">{inspectedLevel.subtitle}</p>
            </div>
          </div>

          {/* Middle: Inline Tabular Stage Telemetry */}
          <div className="flex items-center gap-6 shrink-0 border-l border-[#253643] pl-6">
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7D93A2]">
                Elixirs
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-[#E8E2D2]">
                {inspectedLevel.alembics.length}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7D93A2]">
                Phase Cycle
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-[#E8E2D2]">
                {`${inspectedLevel.phaseDuration.toFixed(1)}s`}
              </span>
            </div>
            <div className="flex flex-col min-w-[74px]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7D93A2]">
                Best Time
              </span>
              <span
                className="font-mono-tabular text-sm font-semibold"
                style={{ color: inspectedCleared ? '#88E8F5' : '#6D818E' }}
              >
                {inspectedCleared && typeof inspectedBest === 'number'
                  ? formatRecordTime(inspectedBest)
                  : '--:--.--'}
              </span>
            </div>
          </div>

          {/* Right: Single Primary Launch Action */}
          <div className="shrink-0">
            {inspectedLocked ? (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[#2A3A46] bg-[#0D161E] text-xs font-semibold tracking-wide text-[#718694] whitespace-nowrap">
                <svg
                  width="12"
                  height="13"
                  viewBox="0 0 10 11"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect x="1.5" y="4.8" width="7" height="5.2" rx="1" fill="currentColor" />
                  <path
                    d="M3 4.8V3.4C3 2.2 3.9 1.3 5 1.3C6.1 1.3 7 2.2 7 3.4V4.8"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                </svg>
                {`Clear Stage ${inspectedLevel.index} to Unlock`}
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onLaunchStage(inspectedLevel.index);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#D6AD60] hover:bg-[#E3BC70] active:translate-y-[1px] text-[#0D161E] text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(214,173,96,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
              >
                {`Play Stage ${inspectedLevel.index + 1}`}
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Quiet Single-Line Control Reference */}
        <p className="text-[11px] text-[#8EA1AE] tracking-wide text-center">
          A / D Move · Space Jump · Hold Click or E Condense · Q or Right-Click Vent · P Pause · R Restart
        </p>
      </footer>
    </div>
  );
};
