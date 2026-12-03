import React from 'react';
import { CandidateProfile } from '../game/profile';
import { PHASE_PALETTE } from '../game/types';

interface CandidateLandingOverlayProps {
  existingProfile: CandidateProfile | null;
  onNewCandidate: () => void;
  onContinueCandidate: () => void;
  onEditCandidate: () => void;
}

export const CandidateLandingOverlay: React.FC<CandidateLandingOverlayProps> = ({
  existingProfile,
  onNewCandidate,
  onContinueCandidate,
  onEditCandidate,
}) => {
  const affinityPal = existingProfile ? PHASE_PALETTE[existingProfile.affinityPhase] : null;

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-6 animate-stage-map-enter"
      style={{
        background:
          'radial-gradient(ellipse at 50% 46%, rgba(10,17,24,0.84) 0%, rgba(10,16,22,0.62) 58%, rgba(8,13,18,0.88) 100%)',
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

        <p className="mt-3 text-xs sm:text-sm tracking-[0.14em] uppercase text-[#B6A78A]">
          Confluent-Canal Guild Registry
        </p>

        {/* Primary New Candidate Action */}
        <div className="mt-7 flex flex-col items-center gap-3 w-full max-w-xs">
          <button
            type="button"
            data-new-candidate="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onNewCandidate();
            }}
            className="w-full inline-flex items-center justify-center gap-2.5 px-8 py-3.5 text-sm sm:text-base font-bold tracking-wider uppercase text-[#101820] bg-[#DEB972] hover:bg-[#ECCB88] active:scale-[0.98] rounded-md border border-[#F5DFB0] shadow-[0_10px_30px_rgba(0,0,0,0.52)] transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
            New Candidate
          </button>

          {existingProfile && affinityPal && (
            <div className="w-full flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onContinueCandidate();
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wider uppercase text-[#E5DEC9] bg-[#13202A]/90 hover:bg-[#1B2D3A] border border-[#495B68] hover:border-[#C9A463] rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
              >
                <span className="truncate">{`Continue as ${existingProfile.nickname}`}</span>
                <span
                  aria-hidden="true"
                  className="text-[10px] font-mono-tabular shrink-0"
                  style={{ color: affinityPal.bright }}
                >
                  →
                </span>
              </button>
              <button
                type="button"
                data-edit-candidate="true"
                aria-label={`Edit profile for ${existingProfile.nickname}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEditCandidate();
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold tracking-wider uppercase text-[#D7C49B] bg-[#13202A]/90 hover:bg-[#1B2D3A] border border-[#495B68] hover:border-[#C9A463] rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84EEFA]"
              >
                Edit Profile
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
