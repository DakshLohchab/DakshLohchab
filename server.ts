import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const README_PATH = path.join(__dirname, 'README.md');

marked.setOptions({
  gfm: true,
  breaks: false,
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Serve README SVG/media assets both locally and matching GitHub's ./assets/* path
  app.use('/assets', express.static(path.join(__dirname, 'assets')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/readme', async (_req, res) => {
    try {
      const markdown = await fs.readFile(README_PATH, 'utf-8');
      const html = await marked.parse(markdown);
      res.json({ markdown, html });
    } catch (err) {
      console.error('Failed to read README.md:', err);
      res.status(500).json({ error: 'Unable to read README.md' });
    }
  });

  app.put('/api/readme', async (req, res) => {
    const markdown = req.body?.markdown;
    if (typeof markdown !== 'string' || markdown.trim().length === 0) {
      res.status(400).json({ error: 'Markdown content must be a non-empty string' });
      return;
    }
    try {
      await fs.writeFile(README_PATH, markdown, 'utf-8');
      const html = await marked.parse(markdown);
      res.json({ markdown, html });
    } catch (err) {
      console.error('Failed to update README.md:', err);
      res.status(500).json({ error: 'Unable to save README.md' });
    }
  });

  const LANGUAGE_COLORS: Record<string, string> = {
    Verilog: '#FFD700',
    SystemVerilog: '#DAE1C2',
    'C++': '#F34B7D',
    C: '#555555',
    Python: '#3572A5',
    TypeScript: '#3178C6',
    JavaScript: '#F1E05A',
    HTML: '#E34C26',
    CSS: '#563D7C',
    Shell: '#89E051',
    Makefile: '#427819',
    MATLAB: '#E16737',
    Jupyter: '#DA5B0B',
    'Jupyter Notebook': '#DA5B0B',
    Rust: '#DEA584',
    Go: '#00ADD8',
    VHDL: '#ADB2CB',
    Assembly: '#6E4C13',
  };

  interface GitHubStatsPayload {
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

  const githubCache = new Map<string, { expiresAt: number; payload: GitHubStatsPayload }>();

  app.get('/api/github-stats', async (req, res) => {
    const rawUser = String(req.query.username || 'DakshLohchab').trim();
    if (!/^[a-zA-Z0-9-]{1,39}$/.test(rawUser)) {
      res.status(400).json({ error: 'Invalid GitHub username format' });
      return;
    }

    const forceRefresh = req.query.refresh === '1';
    const cacheKey = rawUser.toLowerCase();
    const cached = githubCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'DakshLohchab-README-Studio',
    };

    try {
      const [userRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(rawUser)}`, { headers }),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(rawUser)}/repos?per_page=100&sort=updated`,
          { headers },
        ),
      ]);

      if (userRes.status === 404) {
        res.status(404).json({ error: `GitHub user "${rawUser}" was not found` });
        return;
      }

      if (!userRes.ok || !reposRes.ok) {
        const status = userRes.status === 403 || reposRes.status === 403 ? 429 : 502;
        res.status(status).json({
          error:
            status === 429
              ? 'GitHub API rate limit reached. Please try again in a few minutes.'
              : 'Failed to fetch live GitHub statistics.',
        });
        return;
      }

      const userData = (await userRes.json()) as {
        login: string;
        name: string | null;
        avatar_url: string;
        bio: string | null;
        html_url: string;
        public_repos: number;
        followers: number;
        following: number;
      };

      const reposData = (await reposRes.json()) as Array<{
        name: string;
        description: string | null;
        language: string | null;
        stargazers_count: number;
        forks_count: number;
        size: number;
        fork: boolean;
        html_url: string;
      }>;

      let totalStars = 0;
      let totalForks = 0;
      const langMap = new Map<string, { weight: number; repos: number }>();

      for (const repo of reposData) {
        totalStars += repo.stargazers_count || 0;
        totalForks += repo.forks_count || 0;
        if (repo.language) {
          const prev = langMap.get(repo.language) || { weight: 0, repos: 0 };
          // Weight by repository size (at least 1 so empty/tiny repos still register)
          const weight = Math.max(repo.size || 0, 1);
          langMap.set(repo.language, {
            weight: prev.weight + weight,
            repos: prev.repos + 1,
          });
        }
      }

      const totalWeight = Array.from(langMap.values()).reduce((acc, item) => acc + item.weight, 0);
      const languages = Array.from(langMap.entries())
        .map(([name, info]) => ({
          name,
          repos: info.repos,
          percentage: totalWeight > 0 ? Number(((info.weight / totalWeight) * 100).toFixed(1)) : 0,
          color: LANGUAGE_COLORS[name] || '#00D9FF',
        }))
        .sort((a, b) => b.percentage - a.percentage)
        .slice(0, 8);

      const topRepos = [...reposData]
        .filter((r) => !r.fork)
        .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
        .slice(0, 3)
        .map((r) => ({
          name: r.name,
          description: r.description || 'Repository',
          language: r.language,
          stars: r.stargazers_count || 0,
          forks: r.forks_count || 0,
          htmlUrl: r.html_url,
        }));

      const payload: GitHubStatsPayload = {
        user: {
          login: userData.login,
          name: userData.name || userData.login,
          avatarUrl: userData.avatar_url,
          bio: userData.bio || '',
          htmlUrl: userData.html_url,
          publicRepos: userData.public_repos,
          followers: userData.followers,
          following: userData.following,
        },
        stats: {
          totalStars,
          totalForks,
          activeRepos: reposData.filter((r) => !r.fork).length,
        },
        languages,
        topRepos,
        fetchedAt: new Date().toISOString(),
      };

      githubCache.set(cacheKey, {
        expiresAt: Date.now() + 5 * 60 * 1000,
        payload,
      });

      res.json(payload);
    } catch (err) {
      console.error('GitHub API error:', err);
      res.status(502).json({ error: 'Unable to reach GitHub API right now.' });
    }
  });

  function escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function buildGitHubStatsSvg(payload: GitHubStatsPayload): string {
    const login = escapeXml(payload.user.login);
    const langs = payload.languages.slice(0, 8);
    const totalPct = langs.reduce((acc, l) => acc + l.percentage, 0) || 100;

    let barX = 20;
    const barTotalWidth = 376;
    const barRects = langs
      .map((lang, i) => {
        const w =
          i === langs.length - 1
            ? Math.max(0, 20 + barTotalWidth - barX)
            : Math.max(6, Math.round((lang.percentage / totalPct) * barTotalWidth));
        const rect = `<rect x="${barX}" y="50" width="${w}" height="12" fill="${escapeXml(lang.color)}" />`;
        barX += w;
        return rect;
      })
      .join('\n      ');

    const langRows = langs
      .map((lang, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = col === 0 ? 20 : 216;
        const textX = x + 18;
        const pctX = col === 0 ? 192 : 396;
        const y = 84 + row * 34;
        const shortName = escapeXml(lang.name.length > 13 ? `${lang.name.slice(0, 12)}…` : lang.name);
        return `
      <rect x="${x}" y="${y}" width="10" height="10" rx="2" fill="${escapeXml(lang.color)}" />
      <text x="${textX}" y="${y + 9}" fill="#E2E8F0">${shortName}</text>
      <text x="${pctX}" y="${y + 9}" text-anchor="end" fill="#67E8F9" font-weight="700">${lang.percentage.toFixed(1)}%</text>`;
      })
      .join('');

    const featured =
      payload.topRepos.length > 0
        ? escapeXml(`Featured: ${payload.topRepos.map((r) => r.name).join(' · ')}`)
        : 'Public GitHub repositories';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 295" width="900" height="295" role="img" aria-label="${login} Live GitHub Statistics and Languages Breakdown">
  <defs>
    <linearGradient id="statsBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070A12" />
      <stop offset="100%" stop-color="#0D1426" />
    </linearGradient>
    <linearGradient id="topSpec" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#00D9FF" />
      <stop offset="50%" stop-color="#8B5CF6" />
      <stop offset="100%" stop-color="#F59E0B" />
    </linearGradient>
  </defs>

  <rect width="900" height="295" rx="14" fill="url(#statsBg)" stroke="#1E293B" stroke-width="1.5" />
  <rect x="24" y="12" width="852" height="3" rx="1.5" fill="url(#topSpec)" opacity="0.85" />

  <g transform="translate(24, 30)">
    <rect width="416" height="240" rx="10" fill="#101829" stroke="#00D9FF" stroke-opacity="0.35" />
    <text x="20" y="32" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="16" font-weight="700">GitHub Statistics</text>
    <text x="396" y="32" text-anchor="end" fill="#00D9FF" font-family="ui-monospace, Menlo, monospace" font-size="12" font-weight="600">@${login}</text>

    <g transform="translate(20, 52)">
      <rect width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="14" y="24" fill="#38BDF8" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Public Repos</text>
      <text x="14" y="52" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">${payload.user.publicRepos}</text>

      <rect x="196" y="0" width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="210" y="24" fill="#FBBF24" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Total Stars</text>
      <text x="210" y="52" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">${payload.stats.totalStars}</text>

      <rect x="0" y="80" width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="14" y="104" fill="#A855F7" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Total Forks</text>
      <text x="14" y="132" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">${payload.stats.totalForks}</text>

      <rect x="196" y="80" width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="210" y="104" fill="#10B981" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Followers</text>
      <text x="210" y="132" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">${payload.user.followers}</text>
    </g>

    <text x="20" y="224" fill="#94A3B8" font-family="ui-monospace, Menlo, monospace" font-size="11">${featured}</text>
  </g>

  <g transform="translate(460, 30)">
    <rect width="416" height="240" rx="10" fill="#101829" stroke="#8B5CF6" stroke-opacity="0.35" />
    <text x="20" y="32" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="16" font-weight="700">Languages Breakdown</text>
    <text x="396" y="32" text-anchor="end" fill="#C084FC" font-family="ui-monospace, Menlo, monospace" font-size="11.5">${langs.length} languages</text>

    <clipPath id="barClip"><rect x="20" y="50" width="376" height="12" rx="6" /></clipPath>
    <g clip-path="url(#barClip)">
      ${barRects}
    </g>

    <g font-family="ui-monospace, Menlo, monospace" font-size="12">${langRows}
    </g>

    <text x="20" y="224" fill="#94A3B8" font-family="ui-monospace, Menlo, monospace" font-size="11">Weighted across public GitHub repositories</text>
  </g>
</svg>
`;
  }

  app.post('/api/sync-readme-stats', async (req, res) => {
    const rawUser = String(req.body?.username || 'DakshLohchab').trim();
    if (!/^[a-zA-Z0-9-]{1,39}$/.test(rawUser)) {
      res.status(400).json({ error: 'Invalid GitHub username format' });
      return;
    }

    const cached = githubCache.get(rawUser.toLowerCase());
    if (!cached) {
      res.status(400).json({ error: 'Fetch GitHub stats first before syncing to README.md' });
      return;
    }

    try {
      const svgContent = buildGitHubStatsSvg(cached.payload);
      await fs.writeFile(path.join(__dirname, 'assets', 'github-stats-card.svg'), svgContent, 'utf-8');
      res.json({ ok: true, username: cached.payload.user.login });
    } catch (err) {
      console.error('Failed to write github-stats-card.svg:', err);
      res.status(500).json({ error: 'Unable to update github-stats-card.svg' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
