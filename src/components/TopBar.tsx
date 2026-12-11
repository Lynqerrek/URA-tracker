import { useState } from 'react';
import {
  Check,
  Key,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  getStoredGitHubToken,
  setStoredGitHubToken,
} from '../services/githubTracker';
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
  rateLimitInfo,
  rateLimited,
  autoSync,
  onToggleAutoSync,
  onResetSnapshot,
  lastSyncedText,
}: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState(() => getStoredGitHubToken());
  const [tokenSavedToast, setTokenSavedToast] = useState(false);

  const hasToken = Boolean(getStoredGitHubToken());
  const remaining = rateLimitInfo?.remaining ?? (rateLimited ? 0 : 60);
  const limit = rateLimitInfo?.limit ?? (hasToken ? 5000 : 60);

  const handleSaveToken = () => {
    setStoredGitHubToken(tokenInput);
    setTokenSavedToast(true);
    setTimeout(() => setTokenSavedToast(false), 2200);
  };

  const handleClearToken = () => {
    setTokenInput('');
    setStoredGitHubToken('');
    setTokenSavedToast(true);
    setTimeout(() => setTokenSavedToast(false), 2200);
  };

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

          {/* Zone 3: Actions & Rate Limit Safety Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Rate-Limit Safeguard Badge / Settings Trigger */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Click to view GitHub API Quota & Rate Limit Settings"
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-mono transition-colors ${
                rateLimited || remaining <= 5
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  : hasToken
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              {rateLimited || remaining <= 5 ? (
                <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-[#00F5A0]" />
              )}
              <span className="hidden sm:inline">API Quota:</span>
              <span className="font-semibold tabular-nums">
                {remaining}/{limit}
              </span>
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
                  : 'Check GitHub for new commits safely'
              }
              className="inline-flex min-h-[36px] items-center gap-2 rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F5A0] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Checking…' : 'Sync GitHub'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Settings & Rate Limit Transparency Modal */}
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
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    GitHub Rate-Limit Protection
                  </h3>
                  <p className="text-xs text-slate-400">
                    Controls to ensure zero interference with other projects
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
              {/* Quota Status Card */}
              <div className="rounded-[10px] border border-white/[0.07] bg-black/30 p-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                  <span>GitHub Hourly API Limit</span>
                  <span className="font-mono text-slate-200">
                    {hasToken ? 'Authenticated (5,000/hr)' : 'Unauthenticated (60/hr)'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-2xl font-bold text-white tabular-nums">
                    {remaining}
                  </span>
                  <span className="text-xs text-slate-400">requests remaining of {limit}</span>
                </div>
                {rateLimitInfo?.resetTime && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Quota resets at <span className="text-slate-200">{rateLimitInfo.resetTime}</span>
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-300 leading-relaxed border-t border-white/[0.05] pt-2">
                  ✅ <strong>Safe Mode Active:</strong> Background auto-polling is turned off by
                  default. This tracker reads from the local static snapshot and uses{' '}
                  <strong>0 API requests</strong> while browsing.
                </p>
              </div>

              {/* Auto-Sync Toggle */}
              <div className="flex items-center justify-between rounded-[10px] border border-white/[0.07] bg-white/[0.02] p-3.5">
                <div>
                  <div className="font-medium text-white text-xs">Background Auto-Sync</div>
                  <div className="text-[11px] text-slate-400">
                    {autoSync
                      ? 'Calm 15-minute background checks enabled'
                      : 'Disabled (Recommended: 0 background requests)'}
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

              {/* Optional GitHub PAT for 5,000 requests */}
              <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-white">
                  <Key className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>Optional: GitHub Personal Access Token (PAT)</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  If you want higher GitHub limits (5,000 req/hr), paste a Fine-Grained or Classic
                  token (public repo read-only). Saved only in your browser&apos;s localStorage.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder="github_pat_..."
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    className="flex-1 rounded-[6px] border border-white/[0.1] bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder-slate-600 focus:border-[#00F5A0] focus:outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSaveToken}
                    className="rounded-[6px] bg-[#00F5A0] px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-[#00F5A0]/90 transition-colors shrink-0"
                  >
                    Save
                  </button>
                  {hasToken && (
                    <button
                      type="button"
                      onClick={handleClearToken}
                      className="rounded-[6px] border border-white/[0.1] px-2.5 py-1.5 text-xs text-slate-400 hover:text-white transition-colors shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {tokenSavedToast && (
                  <div className="flex items-center gap-1.5 text-xs text-[#00F5A0]">
                    <Check className="h-3.5 w-3.5" />
                    <span>Token setting updated</span>
                  </div>
                )}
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
                  Reload Bundled Offline Snapshot (0 requests)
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
