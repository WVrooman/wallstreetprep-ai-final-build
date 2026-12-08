import React from 'react';

interface TopBarProps {
  phase: 'setup' | 'interview' | 'summary';
  onOpenRubric: () => void;
  onOpenTracks: () => void;
  onResetToSetup: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  phase,
  onOpenRubric,
  onOpenTracks,
  onResetToSetup,
}) => {
  return (
    <header className="border-b border-[#DCD6C8] bg-[#FBF9F5]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 py-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onResetToSetup}
          className="font-display text-xl font-semibold tracking-tight text-[#14452F] whitespace-nowrap shrink-0 text-left cursor-pointer hover:text-[#0F3826] transition-colors"
        >
          WallStreetPrep AI
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#3D4B42]"
        >
          <button
            type="button"
            onClick={onResetToSetup}
            className="hover:text-[#14452F] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Session Setup
          </button>
          <button
            type="button"
            onClick={onOpenTracks}
            className="hover:text-[#14452F] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Career Tracks
          </button>
          <button
            type="button"
            onClick={onOpenRubric}
            className="hover:text-[#14452F] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Assessment Rubric
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {phase === 'setup' ? (
            <button
              type="button"
              onClick={onOpenRubric}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-[#14452F] border border-[#14452F] bg-transparent hover:bg-[#14452F] hover:text-[#FBF9F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
            >
              View Rubric
            </button>
          ) : (
            <button
              type="button"
              onClick={onResetToSetup}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-[#FBF9F5] bg-[#14452F] hover:bg-[#0F3826] transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
            >
              New Interview
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
