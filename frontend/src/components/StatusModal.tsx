import React from 'react';
import { LEVELS } from '../game/levels';
import { GameStatus, RunSummary } from '../game/types';
import { formatTime } from './GameHud';

interface StatusModalProps {
  status: GameStatus;
  summary: RunSummary | null;
  currentStage: number;
  onResume: () => void;
  onRestart: () => void;
  onNextStage: () => void;
  onTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  status,
  summary,
  currentStage,
  onResume,
  onRestart,
  onNextStage,
  onTitle,
}) => {
  if (status !== 'paused' && status !== 'victory' && status !== 'defeat') {
    return null;
  }

  const isPaused = status === 'paused';
  const isVictory = status === 'victory';
  const hasNextStage = isVictory && currentStage < LEVELS.length - 1;
  const nextLevel = hasNextStage ? LEVELS[currentStage + 1] : null;
  const curLevel = LEVELS[currentStage] ?? LEVELS[0];

  const heading = isPaused
    ? 'Paused'
    : isVictory
      ? currentStage === LEVELS.length - 1
        ? 'All 10 Stages Mastered'
        : `Stage ${currentStage + 1} Cleared`
      : summary?.defeatReason === 'overheat'
        ? 'Flask Overheated'
        : 'Flask Shattered';

  const subtitle = isPaused
    ? `Stage ${currentStage + 1}/10 · ${curLevel.name} (${curLevel.difficulty})`
    : isVictory
      ? nextLevel
        ? `Pure elixirs isolated! Stage ${nextLevel.index + 1} (${nextLevel.name} · ${nextLevel.difficulty}) is now unlocked.`
        : `Pure elixirs isolated across all 10 braided delta aqueducts.`
      : summary?.defeatReason === 'overheat'
        ? 'Flask temperature reached 100%. Match the open phase, dodge steam vents, or vent heat with Q.'
        : 'Floodgate locks or silt tides breached all flask seals. Watch the rattle telegraph before surging.';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 13, 18, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      <div
        className="w-full max-w-md rounded-lg border border-[#8E7447] p-6 sm:p-7 animate-modal-enter"
        style={{
          backgroundColor: '#131E27',
          boxShadow: '0 22px 60px rgba(0, 0, 0, 0.65)',
        }}
      >
        <div className="flex flex-col items-center text-center">
          <h2
            id="status-modal-title"
            className="font-display text-3xl font-bold tracking-wide"
            style={{
              color: isVictory ? '#F2D086' : isPaused ? '#F4EBD9' : '#F48C82',
            }}
          >
            {heading}
          </h2>
          <p className="mt-2 text-sm text-[#BAC7CF] leading-relaxed">{subtitle}</p>
        </div>

        {/* Stat Tiles for Victory / Defeat */}
        {!isPaused && summary && (
          <div className="mt-6 grid grid-cols-3 gap-2.5 border-y border-[#2A3B47] py-4">
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A99A7E]">
                Elixirs
              </span>
              <span className="mt-1 font-mono-tabular text-xl font-semibold text-[#F4EBD9]">
                {`${summary.isolatedCount}/${summary.totalAlembics}`}
              </span>
            </div>

            <div className="flex flex-col items-center border-x border-[#2A3B47]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A99A7E]">
                {isVictory ? 'Clear Time' : 'Time'}
              </span>
              <span className="mt-1 font-mono-tabular text-xl font-semibold text-[#F4EBD9]">
                {formatTime(summary.elapsed)}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A99A7E]">
                Peak Heat
              </span>
              <span className="mt-1 font-mono-tabular text-xl font-semibold text-[#F4EBD9]">
                {`${Math.round(summary.peakHeat)}%`}
              </span>
            </div>
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {isPaused && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="w-full py-3 px-5 rounded-md font-bold text-sm text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume
            </button>
          )}

          {hasNextStage && nextLevel && (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onNextStage();
              }}
              className="w-full py-3 px-5 rounded-md font-bold text-sm text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] transition-colors cursor-pointer whitespace-nowrap"
            >
              {`Next Stage ${nextLevel.index + 1}: ${nextLevel.name}`}
            </button>
          )}

          {!isPaused && !hasNextStage && (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-full py-3 px-5 rounded-md font-bold text-sm text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] transition-colors cursor-pointer whitespace-nowrap"
            >
              {isVictory ? 'Play Again' : 'Try Again'}
            </button>
          )}

          <div className="flex items-center gap-2.5">
            {(isPaused || hasNextStage) && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="flex-1 py-2.5 px-4 rounded-md font-semibold text-sm text-[#E5DEC9] bg-[#1D2C38] hover:bg-[#273B4A] border border-[#445968] transition-colors cursor-pointer whitespace-nowrap"
              >
                Restart
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className="flex-1 py-2.5 px-4 rounded-md font-semibold text-sm text-[#C7D3DB] bg-[#18242E] hover:bg-[#233442] border border-[#3B4E5C] transition-colors cursor-pointer whitespace-nowrap"
            >
              Stages
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
