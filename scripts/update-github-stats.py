#!/usr/bin/env python3
"""Refresh the profile README's GitHub statistics SVG."""

from datetime import datetime, timezone
from html import escape
import json
import os
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen


USERNAME = "DakshLohchab"
API_ROOT = "https://api.github.com"
REPOSITORY_ROOT = Path(__file__).resolve().parent.parent
LANGUAGE_COLORS = {
    "Verilog": "#FFD700",
    "SystemVerilog": "#DAE1C2",
    "C++": "#F34B7D",
    "C": "#555555",
    "Python": "#3572A5",
    "TypeScript": "#3178C6",
    "JavaScript": "#F1E05A",
    "HTML": "#E34C26",
    "CSS": "#563D7C",
    "Shell": "#89E051",
    "Makefile": "#427819",
    "MATLAB": "#E16737",
    "Jupyter": "#DA5B0B",
    "Jupyter Notebook": "#DA5B0B",
    "Rust": "#DEA584",
    "Go": "#00ADD8",
    "VHDL": "#ADB2CB",
    "Assembly": "#6E4C13",
}


def github_get(url):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "DakshLohchab-profile-stats",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = Request(url, headers=headers)
    try:
        with urlopen(request, timeout=30) as response:
            return json.load(response)
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"GitHub API returned HTTP {error.code}: {detail}") from error


def fetch_profile_and_repositories():
    user = github_get(f"{API_ROOT}/users/{USERNAME}")
    repositories = []
    page = 1
    while True:
        page_repositories = github_get(
            f"{API_ROOT}/users/{USERNAME}/repos?per_page=100&sort=updated&page={page}"
        )
        repositories.extend(page_repositories)
        if len(page_repositories) < 100:
            break
        page += 1
    return user, repositories


def build_svg(user, repositories):
    login = escape(user["login"], quote=True)
    language_weights = {}
    total_stars = 0
    total_forks = 0
    for repository in repositories:
        total_stars += repository.get("stargazers_count", 0)
        total_forks += repository.get("forks_count", 0)
        language = repository.get("language")
        if language:
            current = language_weights.setdefault(language, {"weight": 0, "repos": 0})
            current["weight"] += max(repository.get("size", 0), 1)
            current["repos"] += 1

    total_weight = sum(item["weight"] for item in language_weights.values())
    languages = sorted(
        (
            {
                "name": name,
                "percentage": round(item["weight"] / total_weight * 100, 1),
                "color": LANGUAGE_COLORS.get(name, "#00D9FF"),
            }
            for name, item in language_weights.items()
        ),
        key=lambda item: item["percentage"],
        reverse=True,
    )[:8]

    featured_repositories = sorted(
        (repository for repository in repositories if not repository.get("fork")),
        key=lambda repository: repository.get("stargazers_count", 0),
        reverse=True,
    )[:3]
    featured = escape(
        "Featured: " + " · ".join(repository["name"] for repository in featured_repositories)
        if featured_repositories
        else "Public GitHub repositories"
    )

    total_percentage = sum(language["percentage"] for language in languages) or 100
    bar_x = 20
    bar_rects = []
    for index, language in enumerate(languages):
        width = (
            max(0, 396 - bar_x)
            if index == len(languages) - 1
            else max(6, round(language["percentage"] / total_percentage * 376))
        )
        bar_rects.append(
            f'<rect x="{bar_x}" y="50" width="{width}" height="12" '
            f'fill="{escape(language["color"], quote=True)}" />'
        )
        bar_x += width

    language_rows = []
    for index, language in enumerate(languages):
        column = index % 2
        row = index // 2
        x = 20 if column == 0 else 216
        y = 84 + row * 34
        name = escape(language["name"][:12] + "…" if len(language["name"]) > 13 else language["name"])
        color = escape(language["color"], quote=True)
        percentage = language["percentage"]
        language_rows.append(
            f'<rect x="{x}" y="{y}" width="10" height="10" rx="2" fill="{color}" />\n'
            f'<text x="{x + 18}" y="{y + 9}" fill="#E2E8F0">{name}</text>\n'
            f'<text x="{192 if column == 0 else 396}" y="{y + 9}" text-anchor="end" '
            f'fill="#67E8F9" font-weight="700">{percentage:.1f}%</text>'
        )

    bar_svg = "\n      ".join(bar_rects)
    language_rows_svg = "\n      ".join(language_rows)
    today = datetime.now(timezone.utc).date().isoformat()
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 295" width="900" height="295" role="img" aria-label="{login} Live GitHub Statistics and Languages Breakdown">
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
    <text x="396" y="32" text-anchor="end" fill="#00D9FF" font-family="ui-monospace, Menlo, monospace" font-size="12" font-weight="600">@{login}</text>
    <g transform="translate(20, 52)">
      <rect width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="14" y="24" fill="#38BDF8" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Public Repos</text>
      <text x="14" y="52" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">{user["public_repos"]}</text>
      <rect x="196" y="0" width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="210" y="24" fill="#FBBF24" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Total Stars</text>
      <text x="210" y="52" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">{total_stars}</text>
      <rect x="0" y="80" width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="14" y="104" fill="#A855F7" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Total Forks</text>
      <text x="14" y="132" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">{total_forks}</text>
      <rect x="196" y="80" width="180" height="68" rx="8" fill="#090D16" stroke="#1E293B" />
      <text x="210" y="104" fill="#10B981" font-family="-apple-system, sans-serif" font-size="11.5" font-weight="600">Followers</text>
      <text x="210" y="132" fill="#FFFFFF" font-family="ui-monospace, Menlo, monospace" font-size="22" font-weight="700">{user["followers"]}</text>
    </g>
    <text x="20" y="224" fill="#94A3B8" font-family="ui-monospace, Menlo, monospace" font-size="11">{featured}</text>
  </g>
  <g transform="translate(460, 30)">
    <rect width="416" height="240" rx="10" fill="#101829" stroke="#8B5CF6" stroke-opacity="0.35" />
    <text x="20" y="32" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="16" font-weight="700">Languages Breakdown</text>
    <text x="396" y="32" text-anchor="end" fill="#C084FC" font-family="ui-monospace, Menlo, monospace" font-size="11.5">{len(languages)} languages</text>
    <clipPath id="barClip"><rect x="20" y="50" width="376" height="12" rx="6" /></clipPath>
    <g clip-path="url(#barClip)">
      {bar_svg}
    </g>
    <g font-family="ui-monospace, Menlo, monospace" font-size="12">
      {language_rows_svg}
    </g>
    <text x="20" y="224" fill="#94A3B8" font-family="ui-monospace, Menlo, monospace" font-size="11">Updated {today} · weighted across public repositories</text>
  </g>
</svg>
"""


def main():
    user, repositories = fetch_profile_and_repositories()
    svg = build_svg(user, repositories)
    output_path = REPOSITORY_ROOT / "assets" / "github-stats-card.svg"
    output_path.write_text(svg, encoding="utf-8")
    print(
        f"Updated {output_path.relative_to(REPOSITORY_ROOT)} "
        f"from {len(repositories)} public repositories."
    )


if __name__ == "__main__":
    main()
