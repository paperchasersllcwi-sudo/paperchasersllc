#!/usr/bin/env python3
"""Rebuild search-index.json. Run after adding or editing pages: python3 tools/build_search_index.py"""
import json, re
from pathlib import Path
from bs4 import BeautifulSoup
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent.parent
SKIP = {"thank-you.html"}
clean = lambda s: re.sub(r"\s+", " ", s or "").strip()
entries, pdfs = [], {}

for page in sorted(ROOT.glob("*.html")):
    soup = BeautifulSoup(page.read_text(encoding="utf-8"), "html.parser")
    if page.name in SKIP or soup.find("meta", attrs={"http-equiv": re.compile("refresh", re.I)}):
        continue
    robots = soup.find("meta", attrs={"name": "robots"})
    if robots and "noindex" in robots.get("content", ""):
        continue
    for a in soup.find_all("a", href=re.compile(r"^docs/.*\.pdf$")):
        pdfs.setdefault(a["href"], page.name)
    desc = soup.find("meta", attrs={"name": "description"})
    body = soup.find("main") or soup.body
    for tag in body.select("script, style, nav, header, footer, form"):
        tag.decompose()
    entries.append({
        "u": page.name,
        "t": clean(soup.title.get_text()).split(" | ")[0],
        "k": "Article" if page.name.startswith("article-") else "Page",
        "d": clean(desc.get("content")) if desc else "",
        "h": clean(" ".join(h.get_text(" ") for h in body.find_all(["h1", "h2", "h3"]))),
        "b": clean(body.get_text(" ")),
    })

# Public guides only; marketing sheets and intake forms stay out of search.
for href in sorted(pdfs):
    if re.search(r"Rate_Sheet|Marketing|Intake|Checklist", href):
        continue
    text = clean(" ".join(p.extract_text() or "" for p in PdfReader(ROOT / href).pages))
    title = Path(href).stem.replace("Paper_Chasers_", "").replace("_", " ")
    entries.append({"u": href, "t": title, "k": "PDF guide", "d": "", "h": "", "b": text})

(ROOT / "search-index.json").write_text(json.dumps(entries, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(entries), "entries;", sum(e["k"] == "PDF guide" for e in entries), "PDFs")
