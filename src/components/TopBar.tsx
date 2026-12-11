import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Play,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import type { RateLimitInfo } from '../types/tracker';

interface TopBarProps {
  syncing: boolean;
  onSync: () => void;
  liveDemoUrl: string;
  rateLimitInfo?: RateLimitInfo;
  rateLimited?: boolean;
  autoSync: boolean;
  onToggleAutoSync: () => void;
  onResetSnapshot: () => void;
  lastSyncedText?: string;
}

export function TopBar({
  syncing,
  onSync,
  liveDemoUrl,
  autoSync,
  onToggleAutoSync,
  onResetSnapshot,
  lastSyncedText,
}: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#07090F]/92 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1640px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#progress"
              className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap sm:text-base"
            >
              URA: Unauthorized Rooftop Access
            </a>
          </div>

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

          {/* Zone 3: Actions & Rate-Limit-Free Shield Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* 100% Rate-Limit Free Badge / Info Trigger */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Click to view API-Free Architecture details"
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#00F5A0]/25 bg-[#00F5A0]/5 px-2.5 py-1.5 text-xs font-mono text-[#00F5A0] hover:bg-[#00F5A0]/10 transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#00F5A0]" />
              <span className="hidden sm:inline">Rate-Limit Free:</span>
              <span className="font-semibold tabular-nums">0 REST calls</span>
              <SlidersHorizontal className="h-3 w-3 text-slate-400 ml-0.5" />
            </button>

            {/* Sync GitHub Button */}
            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              title={
                lastSyncedText
                  ? `Last updated: ${lastSyncedText}`
                  : 'Sync latest commits via Git engine'
              }
              className="inline-flex min-h-[36px] items-center gap-2 rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F5A0] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing…' : 'Sync GitHub'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Info & Settings Modal */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-lg rounded-[14px] border border-white/[0.1] bg-[#0D1017] p-5 shadow-2xl sm:p-6 text-slate-200">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-[6px] bg-[#00F5A0]/10 p-1.5 text-[#00F5A0]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    100% Rate-Limit Free Architecture
                  </h3>
                  <p className="text-xs text-slate-400">
                    Completely independent of the 60 req/hr GitHub REST API
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              {/* How it works card */}
              <div className="rounded-[10px] border border-[#00F5A0]/20 bg-[#00F5A0]/5 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#00F5A0]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>How your GitHub quota is protected</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  This application <strong>does not call the GitHub REST API (api.github.com)</strong>.
                  Instead, it uses two rate-limit-proof methods:
                </p>
                <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-4">
                  <li>
                    <strong>Native Git Engine:</strong> Backend updates use standard Git clones (<code className="text-slate-200 font-mono">git fetch</code>), which communicate via Git&apos;s wire transfer protocol without any REST rate limits.
                  </li>
                  <li>
                    <strong>Local JSON Snapshot:</strong> The app loads pre-compiled, exact repository snapshots locally (<code className="text-slate-200 font-mono">ura-summary.json</code>) using 0 API requests.
                  </li>
                </ul>
              </div>

              {/* Status summary */}
              <div className="rounded-[10px] border border-white/[0.07] bg-black/30 p-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>GitHub REST API Quota Used:</span>
                  <span className="font-mono font-bold text-[#00F5A0]">0 / 60 (Untouched)</span>
                </div>
                <div className="mt-2 text-xs text-slate-400 leading-relaxed border-t border-white/[0.05] pt-2">
                  Your other development projects, terminal commands, and IDE tools will never be blocked by this app.
                </div>
              </div>

              {/* Background Sync Preference */}
              <div className="flex items-center justify-between rounded-[10px] border border-white/[0.07] bg-white/[0.02] p-3.5">
                <div>
                  <div className="font-medium text-white text-xs">Background Auto-Sync</div>
                  <div className="text-[11px] text-slate-400">
                    {autoSync
                      ? 'Calm 15-minute background Git checks enabled'
                      : 'Disabled (Manual Sync only)'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleAutoSync}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    autoSync ? 'bg-[#00F5A0]' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#07090F] shadow ring-0 transition duration-200 ease-in-out ${
                      autoSync ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Reset to Bundled Snapshot */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onResetSnapshot();
                    setSettingsOpen(false);
                  }}
                  className="text-xs text-slate-400 hover:text-white underline underline-offset-4"
                >
                  Reload Bundled Offline Snapshot
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-[6px] border border-white/[0.12] bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/[0.1] transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
