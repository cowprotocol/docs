#!/usr/bin/env python3
"""Rehearse the docs URL migration against a local Docusaurus build."""
import argparse
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
MEV_PATTERN = "/mevblocker/(.+)"


class Article(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.ids = []
        self.canonical = None

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "article":
            self.depth += 1
        if self.depth and attributes.get("id"):
            self.ids.append(attributes["id"])
        if tag == "link" and attributes.get("rel") == "canonical":
            self.canonical = attributes.get("href")

    def handle_endtag(self, tag):
        if tag == "article":
            self.depth -= 1


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def capture_published(output):
    """Capture only docs.cow.fi sitemap entries; the regular audit is offline."""
    origin = "https://docs.cow.fi"

    def get(url):
        with urlopen(Request(url, headers={"User-Agent": "CoWDocsMigrationReview/1"}), timeout=30) as response:
            if urlsplit(response.geturl()).netloc != "docs.cow.fi":
                raise ValueError(f"unexpected redirect from {url} to {response.geturl()}")
            return response.read()

    sitemap = ElementTree.fromstring(get(origin + "/sitemap.xml"))
    urls = [node.text for node in sitemap.findall("{*}url/{*}loc")]
    if not urls or len(urls) != len(set(urls)):
        raise ValueError("sitemap is empty or contains duplicate URLs")

    def scan(url):
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.netloc != "docs.cow.fi" or parts.query or parts.fragment:
            raise ValueError(f"unexpected sitemap URL: {url}")
        page = Article()
        page.feed(get(url).decode("utf-8"))
        page.close()
        expected = "https://docs.mevblocker.io/" if parts.path == "/mevblocker" else url
        if not page.canonical or page.canonical.rstrip("/") != expected.rstrip("/"):
            raise ValueError(f"{url} returned unexpected canonical {page.canonical}")
        return parts.path, page.ids

    with ThreadPoolExecutor(max_workers=4) as pool:
        snapshot = dict(pool.map(scan, sorted(urls)))
    # No partially refreshed snapshot on a failed request.
    output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Captured {len(snapshot)} routes and {sum(map(len, snapshot.values()))} article IDs")


def built_pages(build):
    pages = {}
    for file in sorted(build.rglob("*.html")):
        relative = file.relative_to(build)
        if relative.parts[0] == "code-examples" or relative.name == "404.html":
            route = "/" + relative.as_posix()
        elif relative.name == "index.html":
            route = "/" if relative.parent == Path(".") else "/" + relative.parent.as_posix()
        else:
            route = "/" + relative.with_suffix("").as_posix()
        if route in pages:
            raise ValueError(f"two build outputs for {route}")
        article = Article()
        article.feed(file.read_text(encoding="utf-8"))
        article.close()
        pages[route] = set(article.ids)
    if "/" not in pages:
        raise ValueError(f"{build} contains no homepage; run npm run build")
    return pages


def is_external(url):
    return urlsplit(url).scheme == "https" and bool(urlsplit(url).netloc)


def normal_path(path):
    return path.rstrip("/") or "/"


def valid_path(path):
    return path.startswith("/") and not any(
        token in path for token in ("//", "#", "?", "/./", "/../", "\\")
    )


def audit(pages, published, plan, legacy):
    moves = plan["moves"]
    aliases = plan["consolidations"]
    external = plan["replaceExternalDestinations"]
    overrides = plan["overrideLegacySources"]
    rules = {}
    for rule in legacy:
        source = rule["source"]
        if source in rules:
            raise ValueError(f"duplicate historical source {source}")
        if source != MEV_PATTERN and not re.fullmatch(r"/[A-Za-z0-9_,./-]*", source):
            raise ValueError(f"unsupported historical matcher {source}; model its syntax")
        if set(rule) not in ({"source", "destination", "statusCode"}, {"source", "destination", "permanent"}):
            raise ValueError(f"unexpected historical rule shape {source}")
        rules[source] = rule
    if unknown := set(overrides) - rules.keys():
        raise ValueError(f"nonexistent legacy sources in overrides: {sorted(unknown)}")
    if unknown := set(external) - {row["destination"] for row in legacy}:
        raise ValueError(f"unused external overrides: {sorted(unknown)}")
    if overlap := set(moves) & set(aliases):
        raise ValueError(f"source both moved and consolidated: {sorted(overlap)}")
    if overlap := (set(moves) | set(aliases)) & set(rules):
        raise ValueError(f"source already reserved by historical rule: {sorted(overlap)}")
    if unknown := set(moves) - pages.keys():
        raise ValueError(f"move points from unbuilt pages: {sorted(unknown)}")
    if unknown := set(aliases) - (pages.keys() | published.keys() | {row["destination"] for row in legacy}):
        raise ValueError(f"unknown consolidation source: {sorted(unknown)}")
    old_docs = {p for p in pages if p == "/cow-protocol" or p.startswith("/cow-protocol/")}
    if unknown := old_docs - (set(moves) | set(aliases)):
        raise ValueError(f"unclassified pre-migration docs paths: {sorted(unknown)}")

    owners = {}
    normalized_owners = {}
    for current in sorted(pages.keys() - set(aliases)):
        final = moves.get(current, current)
        if not valid_path(final) or final != normal_path(final):
            raise ValueError(f"invalid proposed canonical URL {final}")
        key = final.casefold()
        if key in normalized_owners:
            raise ValueError(f"{current} and {normalized_owners[key]} both claim {final}")
        normalized_owners[key] = current
        owners[final] = current

    sources = [*rules, *moves, *aliases]
    reserved = {normal_path(s).casefold(): s for s in sources}
    for final in owners:
        collision = reserved.get(normal_path(final).casefold())
        if collision or (MEV_PATTERN in rules and re.fullmatch(MEV_PATTERN, final)):
            raise ValueError(f"canonical {final} shadowed by redirect {collision or MEV_PATTERN}")

    def destination(url):
        """Return the future canonical path for an existing content location or alias."""
        visited = set()
        fragment = ""
        while True:
            if next_url := external.get(url):
                url = next_url
            if is_external(url):
                return url
            parts = urlsplit(url)
            if not valid_path(parts.path) or parts.netloc or parts.scheme or parts.query:
                raise ValueError(f"invalid or unsupported redirect destination {url}")
            if parts.fragment:
                fragment = parts.fragment
            path = normal_path(parts.path)
            if path in visited:
                raise ValueError(f"redirect loop at {path} via {sorted(visited)}")
            visited.add(path)
            if path in aliases:
                url = aliases[path]
            elif path in moves:
                path = moves[path]
                break
            elif path in owners:
                break
            elif path in rules:
                url = overrides.get(path, rules[path]["destination"])
            elif MEV_PATTERN in rules and re.fullmatch(MEV_PATTERN, path):
                url = rules[MEV_PATTERN]["destination"]
            else:
                raise ValueError(f"missing built destination {path}")
        if path not in owners:
            raise ValueError(f"no rendered content owns {path}")
        return path + (f"#{fragment}" if fragment else "")

    rows = []
    for source, rule in rules.items():
        rows.append({**rule, "destination": destination(overrides.get(source, rule["destination"]))})
    for source in sorted(set(moves) | set(aliases)):
        rows.append({"source": source, "destination": destination(source), "statusCode": 301})

    # Check the compiled one-hop rules separately from the resolver that emits them.
    by_path = {}
    normalized_duplicates = 0
    errors = []
    historic_wildcard = None
    for row in rows:
        source, target = row["source"], row["destination"]
        if not valid_path(source):
            raise ValueError(f"invalid redirect source {source}")
        if source == MEV_PATTERN:
            historic_wildcard = target
        else:
            key = normal_path(source)
            outcome = {k: v for k, v in row.items() if k != "source"}
            if key in by_path:
                if by_path[key] != outcome:
                    raise ValueError(f"trailing-slash conflict at {source}")
                normalized_duplicates += 1
            by_path[key] = outcome
            if MEV_PATTERN in rules and re.fullmatch(MEV_PATTERN, source):
                raise ValueError(f"exact redirect overlaps wildcard: {source}")
        if is_external(target):
            continue
        parts = urlsplit(target)
        if parts.path not in owners or normal_path(parts.path).casefold() in reserved:
            raise ValueError(f"nonterminal destination for {source}: {target}")
        if parts.fragment and unquote(parts.fragment) not in pages[owners[parts.path]]:
            errors.append(f"{source} -> {target} (missing target section)")

    def follow(url):
        path, mark, original_fragment = url.partition("#")
        outcome = by_path.get(normal_path(path))
        if outcome:
            target = outcome["destination"]
        elif historic_wildcard and re.fullmatch(MEV_PATTERN, path):
            target = historic_wildcard
        else:
            target = normal_path(path)
        if mark and "#" not in target:
            return f"{target}#{original_fragment}"
        return target

    checked = set()
    missing = {}
    for source in sorted(pages.keys() | published.keys()):
        for anchor in sorted(pages.get(source, set()) | set(published.get(source, [])) | {""}):
            old = source + (f"#{anchor}" if anchor else "")
            final = follow(old)
            parts = urlsplit(final)
            if is_external(final) or parts.path not in owners:
                errors.append(f"{old} -> {final} (no local page)")
            elif anchor and (unquote(parts.fragment) != anchor or anchor not in pages[owners[parts.path]]):
                missing[old] = final
            if anchor:
                checked.add(old)

    page_rows = [{
        "source": route,
        "canonical": follow(route),
        "published": route in published,
        "rendered": route in pages,
    } for route in sorted(pages.keys() | published.keys())]
    return {
        "counts": {
            "publishedRoutes": len(published), "publishedArticleIds": sum(map(len, published.values())),
            "renderedHtmlRoutes": len(pages), "uniqueBookmarksChecked": len(checked),
            "moves": len(moves), "consolidations": len(aliases), "finalPages": len(owners),
            "existingRules": len(legacy), "reservedSolverRules": sum(r["source"].startswith("/solvers/") for r in legacy),
            "legacyExternalRules": sum(is_external(r["destination"]) for r in legacy),
            "candidateExternalRules": sum(is_external(r["destination"]) for r in rows),
            "candidateRules": len(rows), "equivalentTrailingSlashPairs": normalized_duplicates,
            "missingBookmarks": len(missing), "otherErrors": len(errors),
        },
        "pages": page_rows, "candidateRedirects": rows, "missingBookmarks": missing, "errors": errors,
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--build", type=Path, default=ROOT / "build")
    cli.add_argument("--report", type=Path, help="save page mapping, candidate Vercel rules and failures as JSON")
    cli.add_argument("--capture-published", type=Path, metavar="FILE",
                     help="fetch the public sitemap and page IDs into FILE instead of running the offline audit")
    args = cli.parse_args()
    if args.capture_published:
        capture_published(args.capture_published)
        return 0
    report = audit(built_pages(args.build), read_json(HERE / "published-bookmarks.json"),
                   read_json(HERE / "route-plan.json"), read_json(ROOT / "vercel.json")["redirects"])
    print(json.dumps(report["counts"], indent=2))
    for source, target in report["missingBookmarks"].items():
        print(f"Missing bookmark: {source} -> {target}", file=sys.stderr)
    for error in report["errors"]:
        print(error, file=sys.stderr)
    if args.report:
        with args.report.open("w", encoding="utf-8") as file:
            json.dump(report, file, indent=2, ensure_ascii=False)
            file.write("\n")
    return int(bool(report["missingBookmarks"] or report["errors"]))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError) as error:
        sys.exit(f"Migration audit failed: {error}")
