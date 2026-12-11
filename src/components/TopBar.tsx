import { Play, RefreshCw } from 'lucide-react';

interface TopBarProps {
  syncing: boolean;
  onSync: () => void;
  liveDemoUrl: string;
}

export function TopBar({ syncing, onSync, liveDemoUrl }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090D16]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Wordmark */}
        <a
          href="#progress"
          className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          URA: Unauthorized Rooftop Access
        </a>

        {/* Zone 2: Clean Text Navigation Links */}
        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex"
        >
          <a
            href="#progress"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline hover:underline-offset-4"
          >
            Progress
          </a>
          <a
            href="#activity"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline hover:underline-offset-4"
          >
            Activity
          </a>
          <a
            href="#commits"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline hover:underline-offset-4"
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
            <span>Play Build</span>
          </a>
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#00F5A0] px-4 py-2 text-xs font-bold text-slate-950 transition-all hover:bg-[#22f7ae] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F5A0] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing…' : 'Sync GitHub'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
