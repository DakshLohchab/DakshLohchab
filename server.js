import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

marked.setOptions({
  gfm: true,
  breaks: false,
});

function renderReadmePage() {
  const readmePath = path.join(__dirname, 'README.md');
  const markdown = fs.readFileSync(readmePath, 'utf-8');
  const contentHtml = marked.parse(markdown);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Daksh Lohchab</title>
  <meta name="description" content="VLSI Engineer, Robotics Enthusiast, Hardware Designer & Problem Solver — Portfolio & Profile" />
  <meta property="og:title" content="Daksh Lohchab" />
  <meta property="og:description" content="VLSI Engineer, Robotics Enthusiast, Hardware Designer & Problem Solver — Portfolio & Profile" />
  <style>
    :root {
      color-scheme: dark;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 24px 16px 48px;
      background-color: #0d1117;
      color: #e6edf3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.6;
    }
    .markdown-body {
      max-width: 980px;
      margin: 0 auto;
      padding: 32px;
      background-color: #0d1117;
      border: 1px solid #30363d;
      border-radius: 6px;
    }
    .markdown-body h1,
    .markdown-body h2,
    .markdown-body h3 {
      margin-top: 24px;
      margin-bottom: 16px;
      font-weight: 600;
      line-height: 1.25;
    }
    .markdown-body h1 {
      font-size: 2em;
      padding-bottom: 0.3em;
      border-bottom: 1px solid #21262d;
      margin-top: 0;
    }
    .markdown-body h2 {
      font-size: 1.5em;
      padding-bottom: 0.3em;
      border-bottom: 1px solid #21262d;
    }
    .markdown-body h3 {
      font-size: 1.25em;
    }
    .markdown-body p {
      margin-top: 0;
      margin-bottom: 16px;
    }
    .markdown-body a {
      color: #58a6ff;
      text-decoration: none;
    }
    .markdown-body a:hover {
      text-decoration: underline;
    }
    .markdown-body hr {
      height: 0.25em;
      padding: 0;
      margin: 24px 0;
      background-color: #30363d;
      border: 0;
    }
    .markdown-body img {
      max-width: 100%;
      height: auto;
      vertical-align: middle;
    }
    .markdown-body table {
      border-spacing: 0;
      border-collapse: collapse;
      margin-top: 0;
      margin-bottom: 16px;
      width: auto;
      max-width: 100%;
      overflow: auto;
    }
    .markdown-body table th,
    .markdown-body table td {
      padding: 8px 14px;
      border: 1px solid #30363d;
      vertical-align: top;
    }
    .markdown-body table tr:nth-child(2n) {
      background-color: #161b22;
    }
    .markdown-body pre {
      padding: 16px;
      overflow: auto;
      font-size: 85%;
      line-height: 1.45;
      background-color: #161b22;
      border-radius: 6px;
      display: inline-block;
      text-align: left;
      max-width: 100%;
    }
    .markdown-body code,
    .markdown-body samp {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
    }
    .markdown-body blockquote {
      margin: 0 0 16px;
      padding: 0 1em;
      color: #8b949e;
      border-left: 0.25em solid #30363d;
    }
    .markdown-body ul {
      padding-left: 2em;
      margin-top: 0;
      margin-bottom: 16px;
      display: inline-block;
      text-align: left;
    }
    .markdown-body li + li {
      margin-top: 0.25em;
    }
    .markdown-body [align="center"] table {
      margin-left: auto;
      margin-right: auto;
      text-align: left;
    }
    .markdown-body [align="center"] a > img,
    .markdown-body [align="center"] p > img {
      margin: 2px;
    }
    .markdown-body [align="center"] blockquote {
      display: inline-block;
      text-align: left;
    }
    @media (max-width: 767px) {
      .markdown-body {
        padding: 16px;
      }
    }
  </style>
</head>
<body>
  <main class="markdown-body">
    ${contentHtml}
  </main>
</body>
</html>`;
}

app.get('/', (_req, res) => {
  res.type('html').send(renderReadmePage());
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
