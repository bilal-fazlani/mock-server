"""Every link on the built home page must lead somewhere else.

Strict mode validates links written in Markdown, not the ones ``home.html``
builds from ``nav``. A loop variable named ``page`` there shadows the page the
``url`` filter resolves against, which once pointed the whole index of the guide
back at the home page while the build reported no issues.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tomllib
from html.parser import HTMLParser
from pathlib import Path

import pytest

SITE = Path(__file__).resolve().parent.parent


class Links(HTMLParser):
    """Collects ``(href, inside the index)`` for every link in the home page's content."""

    def __init__(self) -> None:
        super().__init__()
        self.found: list[tuple[str, bool]] = []
        self.home = self.index = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get("class") or "").split()
        self.home = self.home or "ms-home" in classes
        self.index = self.index or "ms-dir" in classes
        if tag == "footer":
            self.home = False
        if tag == "a" and self.home and attrs.get("href"):
            self.found.append((attrs["href"], self.index))

    def handle_endtag(self, tag):
        if tag == "nav":
            self.index = False


@pytest.fixture(scope="module")
def built(tmp_path_factory) -> Path:
    pytest.importorskip("zensical")
    copy = tmp_path_factory.mktemp("guide") / "site"
    shutil.copytree(SITE, copy, ignore=shutil.ignore_patterns("site", ".cache", "__pycache__", ".venv"))
    subprocess.run([sys.executable, "-m", "zensical", "build"], cwd=copy, check=True, capture_output=True, timeout=120)
    return copy / "site"


@pytest.fixture(scope="module")
def links(built) -> list[tuple[str, bool]]:
    parser = Links()
    parser.feed((built / "index.html").read_text())
    return parser.found


def target(built: Path, href: str) -> Path:
    path = (built / href).resolve()
    return path / "index.html" if path.is_dir() else path


def test_home_links_reach_another_page(built, links):
    assert links
    broken = [h for h, _ in links if not target(built, h).is_file() or target(built, h) == built / "index.html"]
    assert not broken, f"links that are missing or lead back to the home page: {broken}"


def test_index_lists_every_page_in_nav(built, links):
    nav = tomllib.loads((SITE / "zensical.toml").read_text())["project"]["nav"]
    pages = [path for section in nav for children in section.values() if isinstance(children, list)
             for child in children for path in child.values()]
    expected = {built / p.removesuffix("index.md").removesuffix(".md") / "index.html" for p in pages}
    indexed = {target(built, href) for href, in_index in links if in_index}
    assert expected <= indexed
