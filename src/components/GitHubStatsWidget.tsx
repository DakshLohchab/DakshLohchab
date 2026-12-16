import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, GitFork, RefreshCw, Star, Users, BookOpen } from 'lucide-react';

interface GitHubStatsResponse {
  user: {
    login: string;
    name: string;
    avatarUrl: string;
    bio: string;
    htmlUrl: string;
    publicRepos: number;
    followers: number;
    following: number;
  };
  stats: {
    totalStars: number;
    totalForks: number;
    activeRepos: number;
  };
  languages: Array<{
    name: string;
    repos: number;
    percentage: number;
    color: string;
  }>;
  topRepos: Array<{
    name: string;
    description: string;
    language: string | null;
    stars: number;
    forks: number;
    htmlUrl: string;
  }>;
  fetchedAt: string;
}

interface GitHubStatsWidgetProps {
  defaultUsername?: string;
  onApplyUsernameToReadme?: (username: string) => void;
}

export function GitHubStatsWidget({
  defaultUsername = 'DakshLohchab',
  onApplyUsernameToReadme,
}: GitHubStatsWidgetProps) {
  const [inputUsername, setInputUsername] = useState(defaultUsername);
  const [activeUsername, setActiveUsername] = useState(defaultUsername);
  const [data, setData] = useState<GitHubStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredLang, setHoveredLang] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const loadStats = useCallback(async (username: string, forceRefresh = false) => {
    const clean = username.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setAvatarFailed(false);
    try {
      const url = `/api/github-stats?username=${encodeURIComponent(clean)}${forceRefresh ? '&refresh=1' : ''}`;
      const res = await fetch(url);
      const body = (await res.json()) as GitHubStatsResponse & { error?: string };
      if (!res.ok) {
        throw new Error(body.error || 'Failed to load GitHub statistics');
      }
      setData(body);
      setActiveUsername(body.user.login);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch GitHub statistics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats(defaultUsername);
  }, [defaultUsername, loadStats]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadStats(inputUsername, false);
  };

  return (
    <div className="mb-8 rounded-xl border border-white/10 bg-[#0D1117] p-5 sm:p-6">
      {/* Header & Dynamic Username Lookup Bar */}
      <div className="mb-5 flex flex-col gap-4 border-b border-white/8 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Live GitHub Statistics &amp; Languages Breakdown
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Real-time repository telemetry fetched from the GitHub REST API
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-white/12 bg-[#090B0F] px-3 py-1.5 focus-within:border-[#00D9FF]">
            <span className="font-mono text-xs text-slate-500">@</span>
            <input
              type="text"
              value={inputUsername}
              onChange={(e) => setInputUsername(e.target.value)}
              placeholder="GitHub username"
              aria-label="GitHub username"
              className="ml-1 w-36 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none sm:w-44"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !inputUsername.trim()}
            className="rounded-lg bg-[#00D9FF] px-3.5 py-1.5 text-xs font-semibold text-[#090B0F] transition-colors hover:bg-[#38E2FF] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {loading ? 'Loading...' : 'Fetch Stats'}
          </button>

          <button
            type="button"
            onClick={() => void loadStats(activeUsername, true)}
            disabled={loading}
            title="Refresh live GitHub data"
            aria-label="Refresh live GitHub data"
            className="inline-flex items-center justify-center rounded-lg border border-white/12 bg-[#090B0F] p-1.5 text-slate-300 transition-colors hover:border-[#00D9FF]/60 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {onApplyUsernameToReadme && data && (
            <button
              type="button"
              onClick={() => onApplyUsernameToReadme(data.user.login)}
              className="rounded-lg border border-white/12 bg-[#10141C] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-[#00D9FF]/60 hover:text-[#00D9FF] whitespace-nowrap shrink-0"
            >
              Sync to README
            </button>
          )}
        </form>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadStats(inputUsername || activeUsername, true)}
            className="rounded-md border border-red-400/40 px-2.5 py-1 font-medium text-red-100 hover:bg-red-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data && !error && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="h-52 rounded-xl border border-white/8 bg-[#10141C] p-5 lg:col-span-6" />
          <div className="h-52 rounded-xl border border-white/8 bg-[#10141C] p-5 lg:col-span-6" />
        </div>
      )}

      {/* Loaded Statistics & Languages Cards */}
      {data && (
        <div className="grid items-stretch gap-5 lg:grid-cols-12">
          {/* Card 1: GitHub Statistics */}
          <div className="flex flex-col justify-between rounded-xl border border-white/8 bg-[#10141C] p-5 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {data.user.avatarUrl && !avatarFailed ? (
                    <img
                      src={data.user.avatarUrl}
                      alt={`${data.user.login} avatar`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="h-11 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#090B0F] font-display text-base font-semibold text-[#00D9FF]">
                      {data.user.login.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="truncate font-display text-base font-semibold text-white">
                      {data.user.name}
                    </div>
                    <a
                      href={data.user.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#00D9FF] hover:underline"
                    >
                      <span>@{data.user.login}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                  Updated {new Date(data.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {/* 4-Metric Tabular Grid */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-white/6 bg-[#090B0F] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <BookOpen className="h-3 w-3 text-[#00D9FF]" />
                    <span>Repos</span>
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                    {data.user.publicRepos}
                  </div>
                </div>

                <div className="rounded-lg border border-white/6 bg-[#090B0F] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Star className="h-3 w-3 text-amber-400" />
                    <span>Stars</span>
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                    {data.stats.totalStars}
                  </div>
                </div>

                <div className="rounded-lg border border-white/6 bg-[#090B0F] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <GitFork className="h-3 w-3 text-[#00D9FF]" />
                    <span>Forks</span>
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                    {data.stats.totalForks}
                  </div>
                </div>

                <div className="rounded-lg border border-white/6 bg-[#090B0F] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Users className="h-3 w-3 text-[#00D9FF]" />
                    <span>Followers</span>
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                    {data.user.followers}
                  </div>
                </div>
              </div>
            </div>

            {/* Highlighted Top Repositories */}
            {data.topRepos.length > 0 && (
              <div className="mt-4 border-t border-white/8 pt-3.5">
                <div className="mb-2 text-[11px] font-medium text-slate-400">
                  Notable Public Repositories
                </div>
                <div className="space-y-1.5">
                  {data.topRepos.map((repo) => (
                    <a
                      key={repo.name}
                      href={repo.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-md px-2 py-1 text-xs transition-colors hover:bg-white/5"
                    >
                      <span className="truncate font-mono text-slate-200">
                        {repo.name}
                      </span>
                      <span className="flex items-center gap-3 font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {repo.language && <span>{repo.language}</span>}
                        <span>★ {repo.stars}</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Languages Breakdown */}
          <div className="flex flex-col justify-between rounded-xl border border-white/8 bg-[#10141C] p-5 lg:col-span-6">
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <h4 className="font-display text-base font-semibold text-white">
                  Most Used Languages
                </h4>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {data.languages.length} detected
                </span>
              </div>

              {data.languages.length === 0 ? (
                <div className="mt-8 rounded-lg border border-white/6 bg-[#090B0F] p-6 text-center text-xs text-slate-400">
                  No primary repository languages detected across public repositories yet.
                </div>
              ) : (
                <>
                  {/* Interactive Stacked Language Bar */}
                  <div
                    role="img"
                    aria-label="Language distribution bar"
                    className="mt-4 flex h-3 w-full overflow-hidden rounded-md bg-[#090B0F]"
                  >
                    {data.languages.map((lang) => {
                      const dimmed = hoveredLang !== null && hoveredLang !== lang.name;
                      return (
                        <div
                          key={lang.name}
                          onMouseEnter={() => setHoveredLang(lang.name)}
                          onMouseLeave={() => setHoveredLang(null)}
                          title={`${lang.name}: ${lang.percentage}%`}
                          className="h-full transition-opacity duration-150"
                          style={{
                            width: `${Math.max(lang.percentage, 2)}%`,
                            backgroundColor: lang.color,
                            opacity: dimmed ? 0.3 : 1,
                          }}
                        />
                      );
                    })}
                  </div>

                  {/* Language Percentage Breakdown Grid */}
                  <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {data.languages.map((lang) => {
                      const highlighted = hoveredLang === lang.name;
                      return (
                        <div
                          key={lang.name}
                          onMouseEnter={() => setHoveredLang(lang.name)}
                          onMouseLeave={() => setHoveredLang(null)}
                          className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 transition-colors ${
                            highlighted
                              ? 'border-[#00D9FF]/50 bg-[#090B0F]'
                              : 'border-white/6 bg-[#090B0F]/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-xs"
                              style={{ backgroundColor: lang.color }}
                            />
                            <span className="truncate text-xs font-medium text-slate-200">
                              {lang.name}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 font-mono text-xs tabular-nums shrink-0">
                            <span className="text-[11px] text-slate-500">
                              {lang.repos} {lang.repos === 1 ? 'repo' : 'repos'}
                            </span>
                            <span className="font-semibold text-white">
                              {lang.percentage.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <p className="mt-4 border-t border-white/8 pt-3 text-[11px] text-slate-400">
              Weighted by repository size across public GitHub repositories for{' '}
              <span className="font-mono text-slate-200">@{data.user.login}</span>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
