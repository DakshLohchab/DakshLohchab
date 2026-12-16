import { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroHeader, ProfileSections } from './components/ProfileSections';
import { HardwareViewport3D } from './components/HardwareViewport3D';
import { ReadmeStudio } from './components/ReadmeStudio';

export function App() {
  const [markdown, setMarkdown] = useState('');
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/readme')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load README.md');
        return res.json() as Promise<{ markdown: string; html: string }>;
      })
      .then((data) => {
        if (!active) return;
        setMarkdown(data.markdown);
        setHtml(data.html);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load README.md');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyReadme = useCallback(async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setError('Clipboard access was denied by the browser.');
    }
  }, [markdown]);

  const handleSaveReadme = useCallback(async (nextMarkdown: string): Promise<boolean> => {
    try {
      setError(null);
      const res = await fetch('/api/readme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markdown: nextMarkdown }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Failed to save README.md');
      }
      const data = (await res.json()) as { markdown: string; html: string };
      setMarkdown(data.markdown);
      setHtml(data.html);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save README.md');
      return false;
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#090B0F] text-[#E6EDF3]">
      <Navbar copied={copied} onCopyReadme={handleCopyReadme} />

      <main>
        <HeroHeader />
        <HardwareViewport3D />
        <ProfileSections />
        <hr className="mx-auto max-w-[1200px] border-white/8" />
        <ReadmeStudio
          markdown={markdown}
          html={html}
          loading={loading}
          error={error}
          copied={copied}
          onCopy={handleCopyReadme}
          onSave={handleSaveReadme}
        />
      </main>

      <footer className="border-t border-white/8 py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-6 text-xs text-slate-400 sm:flex-row">
          <span>Daksh Lohchab · VLSI &amp; Autonomous Robotics</span>
          <div className="flex items-center gap-6">
            <a
              href="https://github.com/DakshLohchab"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-white"
            >
              GitHub
            </a>
            <a
              href="https://linkedin.com/in/daksh-lohchab"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-white"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
