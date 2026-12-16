import { Check, Copy } from 'lucide-react';

interface NavbarProps {
  copied: boolean;
  onCopyReadme: () => void;
}

export function Navbar({ copied, onCopyReadme }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/8 bg-[#090B0F]/95">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Daksh Lohchab
        </a>

        {/* Zone 2: 4 single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
        >
          <a
            href="#lab-3d"
            className="transition-colors hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            3D Lab
          </a>
          <a
            href="#expertise"
            className="transition-colors hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Expertise
          </a>
          <a
            href="#stack"
            className="transition-colors hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Tech Stack
          </a>
          <a
            href="#readme-studio"
            className="transition-colors hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            README Studio
          </a>
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onCopyReadme}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00D9FF] px-4 py-2 text-xs font-semibold text-[#090B0F] transition-colors hover:bg-[#38E2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00D9FF] whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied README</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy README</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
