from __future__ import annotations

import re
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
LINK = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
WINDOWS_ABSOLUTE_PATH = re.compile(r"(?<![A-Za-z0-9])[A-Za-z]:[\\/]")
FORBIDDEN = (
    "frey",
    "cozy-room",
    "petalwake",
    "fish-home",
    "dsh-",
    "godot",
    "blender",
    "cabin world",
)


def markdown_files() -> list[Path]:
    return [
        ROOT / "README.md",
        *sorted((ROOT / "docs").rglob("*.md")),
        *sorted((ROOT / "art-source").rglob("*.md")),
    ]


def test_markdown_links_and_references_are_current():
    failures: list[str] = []
    for document in markdown_files():
        text = document.read_text(encoding="utf-8")
        lowered = text.lower()
        if "当前开发进度：" not in text:
            failures.append(
                f"{document.relative_to(ROOT)} is missing the current progress note"
            )
        if WINDOWS_ABSOLUTE_PATH.search(text):
            failures.append(
                f"{document.relative_to(ROOT)} contains a machine-specific Windows path"
            )
        for token in FORBIDDEN:
            if token in lowered:
                failures.append(f"{document.relative_to(ROOT)} mentions {token}")
        for raw_target in LINK.findall(text):
            target = raw_target.strip().strip("<>").split("#", 1)[0].split("?", 1)[0]
            if not target or target.startswith(("http://", "https://", "mailto:")):
                continue
            path_text = unquote(target).replace("/", "\\")
            candidate = (document.parent / path_text).resolve()
            try:
                candidate.relative_to(ROOT)
            except ValueError:
                failures.append(
                    f"{document.relative_to(ROOT)} links outside repository: {target}"
                )
                continue
            if not candidate.exists():
                failures.append(
                    f"{document.relative_to(ROOT)} has missing link: {target}"
                )
    assert failures == []


def test_docs_only_describe_v2_entry():
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    manifest = (ROOT / "plugin.toml").read_text(encoding="utf-8")
    assert 'entry = "static/house-v2/index.html"' in manifest
    assert "static/index.html" not in readme
    assert "static/v2/" not in readme


def test_furniture_five_view_sources_are_categorized():
    root = ROOT / "art-source" / "furniture" / "five-view"
    files = sorted(root.glob("*.png"))
    assert len(files) == 15
    assert all(path.stem.replace("-", "").isalpha() for path in files)
    assert (root / "README.md").is_file()
