import { Play, RefreshCw } from 'lucide-react';

interface TopBarProps {
  syncing: boolean;
  onSync: () => void;
  liveDemoUrl: string;
}

export function TopBar({ syncing, onSync, liveDemoUrl }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#07090F]/92 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1640px] items-center justify-between gap-8 px-4 py-3 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Wordmark */}
        <a
          href="#progress"
          className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0 sm:text-base"
        >
          URA: Unauthorized Rooftop Access
        </a>

        {/* Zone 2: Minimal Text Navigation */}
        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-7 text-sm font-medium text-slate-400 md:flex"
        >
          <a
            href="#progress"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Progress
          </a>
          <a
            href="#repositories"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Repositories
          </a>
          <a
            href="#activity"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Activity
          </a>
          <a
            href="#commits"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Explorer
          </a>
          <a
            href={liveDemoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[#00F5A0] transition-opacity hover:opacity-80"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Live Build</span>
          </a>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex min-h-[36px] items-center gap-2 rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F5A0] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing…' : 'Sync GitHub'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
