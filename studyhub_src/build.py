#!/usr/bin/env python3
"""
Build do Databricks Data Engineer Professional Study Hub.

Gera um ÚNICO arquivo HTML autocontido (CSS + JS + dados + SVG embutidos)
a partir das fontes em studyhub_src/. Ver TECHNICAL_DECISIONS.md (TD-001..TD-006).

Uso:  python3 build.py [--out <caminho.html>]
Requer: Python 3.10+, PyYAML, Markdown, Pygments (apenas no build; o HTML final
não tem nenhuma dependência).
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import re
import sys
from pathlib import Path

import markdown
import yaml
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name
from pygments.util import ClassNotFound

ROOT = Path(__file__).resolve().parent
OUT_DEFAULT = ROOT.parent / "databricks_data_engineer_professional_study_hub.html"

CALLOUTS = {
    "info": ("ℹ", "Nota"),
    "tip": ("✔", "Boa prática"),
    "warn": ("⚠", "Atenção"),
    "exam": ("🎯", "Foco na certificação"),
    "compat": ("⚙", "Compatibilidade"),
    "illus": ("◇", "Resultado ilustrativo previamente definido"),
    "trap": ("⚑", "Pegadinha conceitual"),
    "legacy": ("↺", "Nomenclatura"),
}
LANG_LABEL = {
    "python": "Python", "py": "Python", "sql": "SQL", "yaml": "YAML", "yml": "YAML",
    "bash": "Shell", "shell": "Shell", "sh": "Shell", "json": "JSON", "text": "Texto",
    "toml": "TOML", "ini": "INI", "scala": "Scala",
}
KIND_LABEL = {"exec": "Executável*", "illus": "Ilustrativo", "out": "Saída ilustrativa", "cfg": "Configuração"}

warnings: list[str] = []


def warn(msg: str) -> None:
    warnings.append(msg)


# ---------------------------------------------------------------- parsing helpers
FM_RE = re.compile(r"^---\n(.*?)\n---\n(.*)$", re.S)
FENCE_RE = re.compile(r"^```([\w+-]*)([^\n]*)\n(.*?)^```[ \t]*$", re.S | re.M)
BLOCK_RE = re.compile(r"^:::(\w+)[ \t]*([^\n]*)\n(.*?)^:::[ \t]*$", re.S | re.M)
ATTR_RE = re.compile(r'(\w+)="([^"]*)"')


def slug(s: str) -> str:
    s = re.sub(r"<[^>]+>", "", s).lower()
    s = re.sub(r"[^\w\s-]", "", s, flags=re.U)
    return re.sub(r"[\s_]+", "-", s).strip("-")[:60]


class Renderer:
    def __init__(self, topic_id: str):
        self.tid = topic_id
        self.stash: list[str] = []
        self.diagrams: list[dict] = []
        self.compares: list[dict] = []
        self.codes = 0

    def ph(self, content: str) -> str:
        self.stash.append(content)
        return f'\n\n<div data-ph="{len(self.stash) - 1}"></div>\n\n'

    # code fences ----------------------------------------------------------
    def code(self, m: re.Match) -> str:
        lang = (m.group(1) or "text").lower()
        attrs = dict(ATTR_RE.findall(m.group(2) or ""))
        body = m.group(3).rstrip("\n")
        try:
            lexer = get_lexer_by_name({"yml": "yaml", "shell": "bash"}.get(lang, lang))
        except ClassNotFound:
            lexer = get_lexer_by_name("text")
        fmt = HtmlFormatter(nowrap=True, classprefix="")
        hl = highlight(body, lexer, fmt)
        kind = attrs.get("kind", "")
        head = [f'<span class="code-lang">{LANG_LABEL.get(lang, lang.upper())}</span>']
        if attrs.get("title"):
            head.append(f'<span class="code-title">{html.escape(attrs["title"])}</span>')
        if kind:
            head.append(f'<span class="code-kind k-{kind}">{KIND_LABEL.get(kind, kind)}</span>')
        if attrs.get("env"):
            head.append(f'<span class="code-env" title="Ambiente necessário">{html.escape(attrs["env"])}</span>')
        self.codes += 1
        return self.ph(
            f'<div class="code"><div class="code-head">{"".join(head)}'
            f'<button class="copy" type="button" aria-label="Copiar código">Copiar</button></div>'
            f'<pre class="hl"><code>{hl}</code></pre></div>'
        )

    # ::: blocks -----------------------------------------------------------
    def block(self, m: re.Match) -> str:
        kind, title, inner = m.group(1), m.group(2).strip(), m.group(3)
        if kind == "diagram":
            did = f"{self.tid}--dg{len(self.diagrams) + 1}"
            fig = (f'<figure class="diagram" id="{did}"><div class="dg-wrap">{inner.strip()}</div>'
                   f'<figcaption>{html.escape(title)}</figcaption></figure>')
            self.diagrams.append({"id": did, "title": title, "topic": self.tid, "svg": inner.strip()})
            return self.ph(fig)
        if kind == "compare":
            cid = f"{self.tid}--cmp{len(self.compares) + 1}"
            body = md_to_html(inner, self)
            self.compares.append({"id": cid, "title": title, "topic": self.tid, "html": body})
            return self.ph(f'<div class="compare" id="{cid}"><div class="compare-title">⇄ {html.escape(title)}</div>'
                           f'<div class="table-wrap">{body}</div></div>')
        if kind == "details":
            body = md_to_html(inner, self)
            return self.ph(f'<details class="more"><summary>{html.escape(title or "Aprofundamento")}</summary>'
                           f'<div class="more-body">{body}</div></details>')
        if kind in CALLOUTS:
            icon, default = CALLOUTS[kind]
            body = md_to_html(inner, self)
            return self.ph(f'<aside class="callout c-{kind}"><div class="callout-title"><span aria-hidden="true">{icon}</span> '
                           f'{html.escape(title or default)}</div>{body}</aside>')
        warn(f"[{self.tid}] bloco ::: desconhecido: {kind}")
        return inner

    def restore(self, s: str) -> str:
        for _ in range(4):  # placeholders podem conter placeholders
            s = re.sub(r'(?:<p>)?<div data-ph="(\d+)"></div>(?:</p>)?', lambda m: self.stash[int(m.group(1))], s)
        return s


def md_to_html(text: str, r: Renderer) -> str:
    text = FENCE_RE.sub(r.code, text)
    text = BLOCK_RE.sub(r.block, text)
    out = markdown.markdown(text, extensions=["tables", "sane_lists", "attr_list", "def_list"])
    out = out.replace("\\|", "|")  # pipes escapados em células de tabela
    # tabelas responsivas
    out = re.sub(r"<table>", '<div class="table-wrap"><table>', out)
    out = out.replace("</table>", "</table></div>")
    # links externos: nova aba
    out = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener"', out)
    return out


def add_heading_ids(h: str) -> tuple[str, list[dict]]:
    toc, seen = [], set()

    def rep(m):
        lvl, inner = m.group(1), m.group(2)
        s = slug(inner) or "sec"
        base, i = s, 2
        while s in seen:
            s, i = f"{base}-{i}", i + 1
        seen.add(s)
        toc.append({"id": s, "t": re.sub(r"<[^>]+>", "", inner), "l": int(lvl)})
        return f'<h{lvl} id="{s}">{inner}</h{lvl}>'

    return re.sub(r"<h([23])>(.*?)</h\1>", rep, h), toc


def plain(h: str) -> str:
    t = re.sub(r"<(script|style|svg)[\s\S]*?</\1>", " ", h)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", html.unescape(t)).strip()


# ---------------------------------------------------------------- loaders
def load_yaml(name: str):
    return yaml.safe_load((ROOT / "data" / name).read_text(encoding="utf-8"))


def load_topics(blueprint) -> tuple[list[dict], list[dict], list[dict]]:
    topics, diagrams, compares = [], [], []
    for f in sorted((ROOT / "content").rglob("*.md")):
        raw = f.read_text(encoding="utf-8")
        m = FM_RE.match(raw)
        if not m:
            warn(f"{f.name}: sem front matter")
            continue
        meta = yaml.safe_load(m.group(1))
        tid = meta["id"]
        r = Renderer(tid)
        body = md_to_html(m.group(2), r)
        body = r.restore(body)
        body, toc = add_heading_ids(body)
        refl = meta.get("reflect", []) or []
        for q in refl:
            q["q"] = markdown.markdown(q["q"])
            q["a"] = r.restore(md_to_html(q.get("a", ""), r)) if q.get("a") else ""
        for d in r.diagrams:
            diagrams.append(d)
        for c in r.compares:
            c["html"] = r.restore(c["html"])
            compares.append(c)
        val = meta.get("validated")
        topics.append({
            "id": tid,
            "title": meta["title"],
            "sub": meta.get("subtitle", ""),
            "domain": meta.get("domain", 0),
            "section": meta.get("section", "domain" if meta.get("domain") else "ref"),
            "order": meta.get("order", 100),
            "objectives": [str(o) for o in meta.get("objectives", [])],
            "course": meta.get("course", []),
            "classes": meta.get("classes", []),
            "tech": meta.get("tech", []),
            "priority": meta.get("priority", ""),
            "level": meta.get("level", ""),
            "validated": val.isoformat() if isinstance(val, (dt.date, dt.datetime)) else (str(val) if val else ""),
            "status": meta.get("status", "Implementado no HTML"),
            "refs": [{"t": x[0], "u": x[1]} for x in meta.get("refs", [])],
            "related": meta.get("related", []),
            "reflect": refl,
            "html": body,
            "toc": toc,
            "text": plain(body)[:20000],
            "file": str(f.relative_to(ROOT)),
        })
        if not meta.get("refs") and meta.get("domain"):
            warn(f"[{tid}] sem referências oficiais")
        if len(refl) > 2:
            warn(f"[{tid}] mais de 2 questões de reflexão (diretriz: 1–2)")
    topics.sort(key=lambda t: (t["domain"] if t["domain"] else 99, t["order"], t["title"]))
    return topics, diagrams, compares


def validate(topics, blueprint, course, glossary):
    ids = {t["id"] for t in topics}
    if len(ids) != len(topics):
        warn("IDs de tópico duplicados")
    objs = {}
    for d in blueprint["domains"]:
        for o in d["objectives"]:
            objs[str(o["id"])] = o
    total = sum(d["weight"] for d in blueprint["domains"])
    if total != 100:
        warn(f"Pesos somam {total}%")
    covered = {}
    for t in topics:
        for o in t["objectives"]:
            if o not in objs:
                warn(f"[{t['id']}] objetivo inexistente {o}")
            covered.setdefault(o, []).append(t["id"])
        for rel in t["related"]:
            if rel not in ids:
                warn(f"[{t['id']}] related inexistente {rel}")
    for o in objs:
        if o not in covered:
            warn(f"Objetivo {o} sem tópico associado")
    for blk in course["blocks"]:
        for les in blk["lessons"]:
            for tid in les.get("topics", []):
                if tid not in ids:
                    warn(f"Aula '{les['title']}' aponta para tópico inexistente {tid}")
    for g in glossary:
        for rel in g.get("topics", []):
            if rel not in ids:
                warn(f"Glossário '{g['term']}' aponta para tópico inexistente {rel}")
    return covered


def pygments_css() -> str:
    light = HtmlFormatter(style="default").get_style_defs(".hl")
    dark = HtmlFormatter(style="github-dark").get_style_defs('[data-theme="dark"] .hl')
    # remove fundos (o fundo do bloco é controlado pelo tema da app)
    strip = lambda css: re.sub(r"background(-color)?:[^;]+;", "", css)
    return strip(light) + "\n" + strip(dark)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(OUT_DEFAULT))
    args = ap.parse_args()

    blueprint = load_yaml("blueprint.yaml")
    course = load_yaml("course.yaml")
    glossary = load_yaml("glossary.yaml")
    nomen = load_yaml("nomenclature.yaml")
    sources = load_yaml("sources.yaml")
    api = load_yaml("api.yaml")
    topics, diagrams, compares = load_topics(blueprint)
    covered = validate(topics, blueprint, course, glossary)

    for a in api:
        for k in ("purpose", "notes", "compat"):
            if a.get(k):
                a[k + "_html"] = markdown.markdown(a[k])
        if a.get("example"):
            lang = a.get("lang", "sql")
            r2 = Renderer("api")
            ph = r2.code(FENCE_RE.match(f"```{lang}\n{a['example'].rstrip()}\n```\n"))
            a["example_html"] = r2.restore(ph)
    for g in glossary:
        g["pt_html"] = markdown.markdown(g.get("pt", ""))

    data = {
        "meta": {
            "built": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            "version": blueprint["app_version"],
        },
        "exam": blueprint["exam"],
        "domains": blueprint["domains"],
        "course": course,
        "topics": topics,
        "glossary": glossary,
        "nomenclature": nomen,
        "sources": sources,
        "api": api,
        "diagrams": diagrams,
        "compares": compares,
        "coverage": covered,
    }
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    shell = (ROOT / "app" / "shell.html").read_text(encoding="utf-8")
    css = (ROOT / "app" / "app.css").read_text(encoding="utf-8") + "\n/* pygments */\n" + pygments_css()
    appjs = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
    out = (shell.replace("/*__CSS__*/", css)
                .replace("/*__DATA__*/", js)
                .replace("/*__APP__*/", appjs)
                .replace("__VERSION__", blueprint["app_version"]))
    Path(args.out).write_text(out, encoding="utf-8")

    print(f"OK  -> {args.out}  ({len(out)/1024:.0f} KB)")
    print(f"     tópicos={len(topics)} diagramas={len(diagrams)} comparativos={len(compares)} "
          f"glossário={len(glossary)} api={len(api)}")
    nobj = sum(len(d['objectives']) for d in blueprint['domains'])
    print(f"     objetivos cobertos: {sum(1 for d in blueprint['domains'] for o in d['objectives'] if str(o['id']) in covered)}/{nobj}")
    if warnings:
        print(f"AVISOS ({len(warnings)}):")
        for w in warnings:
            print("  -", w)


if __name__ == "__main__":
    main()
