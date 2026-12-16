import { useState } from 'react';
import { Check, Code2, Copy, Download, Eye, Pencil, Save } from 'lucide-react';
import { GitHubStatsWidget } from './GitHubStatsWidget';

type StudioTab = 'preview' | 'source' | 'edit';

interface ReadmeStudioProps {
  markdown: string;
  html: string;
  loading: boolean;
  error: string | null;
  copied: boolean;
  onCopy: () => void;
  onSave: (nextMarkdown: string) => Promise<boolean>;
}

export function ReadmeStudio({
  markdown,
  html,
  loading,
  error,
  copied,
  onCopy,
  onSave,
}: ReadmeStudioProps) {
  const [tab, setTab] = useState<StudioTab>('preview');
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleOpenEdit = () => {
    setDraft(markdown);
    setTab('edit');
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'README.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    if (!draft.trim()) return;
    setSaving(true);
    const ok = await onSave(draft);
    setSaving(false);
    if (ok) {
      setSavedNotice(true);
      setTab('preview');
      window.setTimeout(() => setSavedNotice(false), 2600);
    }
  };

  const handleSyncUsername = async (username: string) => {
    if (!markdown.trim() || !username.trim()) return;
    await fetch('/api/sync-readme-stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    }).catch(() => null);

    const updated = markdown
      .replace(/username=[a-zA-Z0-9-]+/g, `username=${username}`)
      .replace(/user=[a-zA-Z0-9-]+/g, `user=${username}`);
    const ok = await onSave(updated);
    if (ok) {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2600);
    }
  };

  return (
    <section id="readme-studio" className="mx-auto max-w-[1200px] px-6 py-16 lg:py-20">
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#00D9FF]">
            04. GitHub Profile README Studio
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Upgraded README.md with animated 3D diagrams
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Updated directly in your repository with custom animated isometric SVGs in <span className="font-mono text-slate-300">./assets/</span>, 3D tooling badges, and live GitHub telemetry.
          </p>
        </div>

        {/* Studio Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="README Studio view mode"
            className="inline-flex items-center gap-1 rounded-lg border border-white/8 bg-[#10141C] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'preview'}
              onClick={() => setTab('preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'preview'
                  ? 'bg-[#00D9FF] text-[#090B0F]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Rendered Preview</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'source'}
              onClick={() => setTab('source')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'source'
                  ? 'bg-[#00D9FF] text-[#090B0F]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Markdown Source</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'edit'}
              onClick={handleOpenEdit}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'edit'
                  ? 'bg-[#00D9FF] text-[#090B0F]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Customize</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#10141C] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#00D9FF]/60 hover:text-white whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#00D9FF]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Markdown</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#10141C] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#00D9FF]/60 hover:text-white whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-[#00D9FF]/40 bg-[#00D9FF]/10 px-4 py-2.5 text-xs font-medium text-[#00D9FF]"
        >
          Saved changes directly to README.md.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </div>
      )}

      <GitHubStatsWidget
        defaultUsername="DakshLohchab"
        onApplyUsernameToReadme={handleSyncUsername}
      />

      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0D1117]">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">
            Loading README.md...
          </div>
        ) : tab === 'preview' ? (
          <div
            className="readme-rendered p-6 sm:p-10"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : tab === 'source' ? (
          <div className="max-h-[680px] overflow-auto p-6">
            <pre className="font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap break-words">
              {markdown}
            </pre>
          </div>
        ) : (
          <div className="p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                Edit your <span className="font-mono text-slate-200">README.md</span> (e.g., update your contact email or portfolio URL) and save directly to disk.
              </p>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D9FF] px-4 py-2 text-xs font-semibold text-[#090B0F] transition-colors hover:bg-[#38E2FF] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save to README.md'}</span>
              </button>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={24}
              aria-label="README.md Markdown editor"
              className="w-full rounded-lg border border-white/12 bg-[#090B0F] p-4 font-mono text-xs leading-relaxed text-slate-200 focus:border-[#00D9FF] focus:outline-none"
            />
          </div>
        )}
      </div>
    </section>
  );
}
