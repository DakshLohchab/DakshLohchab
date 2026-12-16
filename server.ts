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
