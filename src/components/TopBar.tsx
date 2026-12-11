import { Play, RefreshCw } from 'lucide-react';

interface TopBarProps {
  syncing: boolean;
  onSync: () => void;
  liveDemoUrl: string;
}

export function TopBar({ syncing, onSync, liveDemoUrl }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B0F17]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Zone */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#progress"
            className="font-display text-base font-extrabold tracking-tight text-white sm:text-lg whitespace-nowrap"
          >
            URA: Unauthorized Rooftop Access
          </a>
        </div>

        {/* 4 Navigation Links */}
        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-6 text-xs font-semibold uppercase tracking-wider text-slate-400 md:flex"
        >
          <a
            href="#progress"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Progress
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
            Commits
          </a>
          <a
            href="https://github.com/Lynqerrek/gratest"
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            GitHub
          </a>
        </nav>

        {/* Action Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={liveDemoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap"
          >
            <Play className="h-3 w-3 fill-slate-200" />
            <span>Play 3D</span>
          </a>

          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex min-h-[36px] items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-black transition-all hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing…' : 'Sync GitHub'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
