import React from 'react';
import { CandidateProfile } from '../game/profile';
import { formatRecordTime } from '../game/progression';
import { PHASE_PALETTE } from '../game/types';

interface TitleOverlayProps {
  candidateProfile: CandidateProfile | null;
  allTimeBest: number | null;
  clearedCount: number;
  totalStages: number;
  onStart: () => void;
  onEditProfile: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  candidateProfile,
  allTimeBest,
  clearedCount,
  totalStages,
  onStart,
  onEditProfile,
}) => {
  const phasePal = candidateProfile ? PHASE_PALETTE[candidateProfile.affinityPhase] : null;
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-6"
      style={{
        background:
          'radial-gradient(ellipse at 50% 46%, rgba(10,17,24,0.82) 0%, rgba(10,16,22,0.56) 58%, rgba(8,13,18,0.84) 100%)',
      }}
    >
      <div className="w-full max-w-xl flex flex-col items-center text-center pointer-events-auto">
        {/* Bespoke Brass-and-Glass Game Title Emblem */}
        <svg
          viewBox="0 0 540 104"
          className="w-full max-w-[500px] h-auto"
          role="img"
          aria-label="Delta Alembic"
        >
          <line x1="48" y1="16" x2="206" y2="16" stroke="#B69358" strokeWidth="1.2" opacity="0.7" />
          <line x1="334" y1="16" x2="492" y2="16" stroke="#B69358" strokeWidth="1.2" opacity="0.7" />
          <line x1="88" y1="92" x2="452" y2="92" stroke="#B69358" strokeWidth="1.2" opacity="0.6" />

          <polygon points="236,8 243,21 229,21" fill="#E04F45" stroke="#FFD3CE" strokeWidth="1.2" />
          <polygon points="270,6 278,15 270,24 262,15" fill="#E59B2E" stroke="#FFF0CC" strokeWidth="1.2" />
          <circle cx="304" cy="15" r="6" fill="#22B5C7" stroke="#D3F9FF" strokeWidth="1.2" />

          <text
            x="270"
            y="72"
            textAnchor="middle"
            fill="#F4EBD9"
            stroke="#0C141B"
            strokeWidth="5.5"
            paintOrder="stroke fill"
            style={{
              fontFamily: "'Fraunces', Georgia, serif",
              fontSize: '50px',
              fontWeight: 700,
              letterSpacing: '0.07em',
            }}
          >
            DELTA ALEMBIC
          </text>

          <polygon points="80,92 84,88 88,92 84,96" fill="#C9A563" />
          <polygon points="452,92 456,88 460,92 456,96" fill="#C9A563" />
        </svg>

        {candidateProfile && phasePal && (
          <div
            data-testid="active-candidate"
            className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm font-medium tracking-wide text-[#CBD7DE]"
          >
            <p className="inline-flex items-center">
              <span className="uppercase tracking-[0.14em] text-[11px] text-[#A89A7E] mr-2">
                Candidate
              </span>
              <span className="font-display font-semibold text-[#F4EBD9]">
                {candidateProfile.nickname}
              </span>
              <span className="mx-2 text-[#495C69]">·</span>
              <span style={{ color: phasePal.bright }}>{candidateProfile.experience}</span>
            </p>
            <button
              type="button"
              data-edit-candidate="true"
              aria-label={`Edit profile for ${candidateProfile.nickname}`}
              onClick={(e) => {
                e.currentTarget.blur();
                onEditProfile();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#495B68] bg-[#13202A]/85 hover:bg-[#1C2E3C] hover:border-[#C9A463] text-[11px] font-semibold uppercase tracking-wider text-[#DECBA1] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              Edit Profile
            </button>
          </div>
        )}

        {/* Centered Primary Start CTA */}
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="mt-6 px-12 py-3.5 text-base font-bold tracking-wider uppercase text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] active:scale-[0.98] rounded-md border border-[#F5DFB0] shadow-[0_10px_30px_rgba(0,0,0,0.52)] transition-transform transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
        >
          Start
        </button>

        {/* All-Time Best Cumulative 10-Level Record Display */}
        <div
          data-testid="all-time-best"
          aria-label={
            allTimeBest !== null
              ? `All-Time Best across all ${totalStages} stages: ${formatRecordTime(allTimeBest)}`
              : `All-Time Best: Not yet set (${clearedCount} of ${totalStages} stages completed)`
          }
          className="mt-5 inline-flex items-center gap-3 px-4 py-2 rounded-md border border-[#5D523E]"
          style={{
            backgroundColor: 'rgba(13, 21, 28, 0.86)',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.42)',
          }}
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B6A78A]">
            All-Time Best
          </span>
          <span className="h-3.5 w-px bg-[#33434E]" aria-hidden="true" />
          <span
            className="font-mono-tabular text-sm font-semibold tracking-wide"
            style={{ color: allTimeBest !== null ? '#F3D28A' : '#8FA2AE' }}
          >
            {allTimeBest !== null ? formatRecordTime(allTimeBest) : '--:--.--'}
          </span>
          <span className="text-[11px] font-mono-tabular text-[#8FA2AE]">
            {allTimeBest !== null
              ? `${totalStages}/${totalStages} Stages`
              : `${clearedCount}/${totalStages} Cleared`}
          </span>
        </div>
      </div>
    </div>
  );
};
