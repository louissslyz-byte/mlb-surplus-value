"""Export the approved V7 bundle into public/. The original repository is read only."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree

REPO = Path(__file__).resolve().parent.parent
SOURCE_FILES = REPO / "src"


def put(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n")


def swap(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError(f"Unexpected frozen frontend input: {old}")
    return text.replace(old, new, 1)


def adapt(route, original):
    if route == "/assets/ui.js":
        text = swap(original.decode(), "https://www.mlbstatic.com/team-logos/", "/assets/team-logos/")
        return text.encode()
    return original


def fixtures(app, destination):
    from svdb_unified_sv.trade import evaluate
    from svdb_unified_sv.catalogue import InvalidRequest

    directions = [
        {"kind":"player","mlbam":"595345","from":142,"to":144},
        {"kind":"player","mlbam":"677588","from":144,"to":135},
        {"kind":"player","mlbam":"650633","from":135,"to":142},
        {"kind":"cash","from":142,"to":144,"cents":125000003},
    ]
    two = [directions[0],directions[1] | {"to":142},directions[-1]]
    cases = [
        dict(clubs=[142,144],assets=two),
        dict(clubs=[142,135,144],assets=directions),
        dict(clubs=[142,135,144],assets=directions+[dict(kind="player",mlbam="673548",**{"from":135,"to":142})]),
        dict(clubs=[142,144],assets=[dict(kind="cash",cents=1000000000000,**{"from":142,"to":144})]*40),
        dict(clubs=[142,144],assets=two+[two[0]]),
        dict(clubs=[142,144],assets=[dict(kind="cash",cents=0,**{"from":142,"to":144})]),
        dict(clubs=[142,144],assets=[two[0]|{"from":144,"to":142}]),
    ]
    outcomes = []
    for draft in cases:
        try:
            result = dict(value=evaluate(app,draft))
        except InvalidRequest as error:
            result = dict(error=str(error))
        outcomes.append(dict(draft=draft,**result))
    filters = [
        {}, {"offset":40}, {"offset":1280}, {"mode":"players", "offset":11640},
        {"mode":"players","source":"UNAVAILABLE","q":"suzuki"},
        {"mode":"players","q":"Jose Tena"}, {"mode":"players","q":"José Tena"},
        {"q":"Shohei"}, {"q":"677588"}, {"mode":"trade","team":144,"q":"tena"},
        {"team":144,"position":"SS","verified":"1"}, {"source":"CONTRACT","verified":"1"},
        {"source":"CONTROL"}, {"source":"PROSPECT"}, {"mode":"roster","team":144},
        {"mode":"farm","team":121,"limit":100}, {"mode":"trade"}, {"offset":-1}, {"limit":101},
    ]
    searches = []
    for query in filters:
        try:
            value = app.directory_items(query)
            value["items"] = [row["mlbam"] for row in value["items"]]
            result = dict(value=value)
        except InvalidRequest as error:
            result = dict(error=str(error))
        searches.append(dict(query=query,**result))
    put(destination,dict(trade=outcomes,search=searches))


def export(project, logos, fixtures_path):
    sys.path.insert(0, str(project))
    from svdb_lockout_v7 import serve
    import svdb_lockout_v7_activation as activation

    before = activation.hashes()
    stamp = activation.identity(serve.RELEASE)
    app = serve.Catalogue(serve.OUT)
    meta = app.metadata()
    assert meta["population"] == 11658 and meta["priced"] == 1291
    assert meta["counts"] == dict(CONTRACT=275,CONTROL=316,PROSPECT=700,UNAVAILABLE=10367)
    fa = {row["mlbam"] for row in app.order if row["admission"] == "FREE_AGENT"}
    assert len(fa) == 822 and all(p["sv_cents"] is None and not p["trade_eligible"]
                                for p in app.order if p["mlbam"] in fa)
    farm_assets = sum(p["prospect_sv_cents"] is not None for p in app.prospects.values())
    assert len(app.teams) == len(app.farms) == 30 and farm_assets == 701

    with TemporaryDirectory(prefix="snapshot-", dir=REPO) as tmp:
        public = Path(tmp) / "public"
        data = public / "data"
        put(data / "meta.json", meta)
        put(data / "deployment.json", dict(release=stamp["release"],release_id=stamp["release_id"],
            snapshot_date=stamp["snapshot_date"],valuation_date=stamp["valuation_date"],
            manifest_sha256=stamp["manifest_sha256"],role="public",label="Public snapshot"))
        fields = sorted({field for player in app.order for field in player})
        index = [[player.get(field) for field in fields] for player in app.order]
        # Preserve optional field presence, including the distinction between absent and null.
        put(data / "players-index.json", dict(fields=fields,players=index,
            optional=[field for field in fields if any(field not in player for player in app.order)]))
        shards = {f"{i:02d}":{} for i in range(100)}
        for player in app.order:
            mid = player["mlbam"]
            detail = app.detail(mid)
            assert detail["player"] == player
            if mid in fa:
                assert all(row["amount_cents"] is None for row in detail["annual"])
            shards[mid[-2:].zfill(2)][mid] = detail
        for shard, profiles in shards.items():
            put(data / "details" / (shard+".json"), profiles)
        for route in ("/api/unified/teams", *(f"/api/unified/teams/{club}" for club in app.teams)):
            status, body = app.request(route)
            assert status == 200
            put(data / (route.removeprefix("/api/unified/")+".json"), body["data"])

        html = serve.previous.BASE.v4.previous.UI / "static/index.html"
        css_link = '  <link rel="stylesheet" href="/assets/unified.css">'
        bilingual_link = '  <link rel="stylesheet" href="/assets/bilingual.css">'
        (public/"index.html").write_text(
            swap(
                swap(html.read_text(encoding="utf-8"), css_link, css_link+"\n"+bilingual_link),
                '/assets/unified-app.js"', '/assets/unified-app.js?v=i18n-v1"',
            ),
            encoding="utf-8",
        )
        for route, (original, _) in serve.assets().items():
            target = public / route.lstrip("/")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(adapt(route, original))
        # The static site's presentation and data adapters live in src.
        for source in sorted(SOURCE_FILES.iterdir()):
            if source.suffix in {".js", ".css"}:
                shutil.copyfile(source, public/"assets"/source.name)
        with (public/"assets/unified.css").open("a") as style:
            style.write("\n.snapshot-label{display:block;font-size:.69rem;line-height:1.1;font-weight:600;color:#526579}\n")

        logo_paths = []
        for club in sorted(app.teams):
            name = f"{club}.svg"
            blob = (logos/name).read_bytes()
            root = ElementTree.fromstring(blob)
            assert root.tag == "{http://www.w3.org/2000/svg}svg"
            assert not re.search(rb"<(?:script|foreignObject)\b|\son[a-z]+\s*=",blob,re.I), name
            target = public/"assets/team-logos"/name
            target.parent.mkdir(exist_ok=True)
            target.write_bytes(blob)
            logo_paths.append(name)
        checksums = {}
        for route, name in serve.DOWNLOADS.items():
            target = public / route.lstrip("/")
            target.parent.mkdir(exist_ok=True)
            shutil.copyfile(serve.OUT/name, target)
            assert target.read_bytes() == (serve.OUT/name).read_bytes()
            checksums[route] = sha256(target.read_bytes()).hexdigest()

        if fixtures_path:
            fixtures(app, fixtures_path)
        assert activation.hashes() == before
        target_public = REPO/"public"
        previous = Path(tmp)/"previous-public"
        if target_public.exists():
            target_public.rename(previous)
        try:
            public.rename(target_public)
        except OSError:
            if previous.exists():
                previous.rename(target_public)
            raise

    print(json.dumps(dict(release=serve.RELEASE,players=len(app.players),priced=meta["priced"],
        source_counts=dict(Counter(p["source"] for p in app.order)),unsigned=len(fa),shards=len(shards),
        clubs=len(app.teams),farm_assets=farm_assets,logos=len(logo_paths),csv_sha256=checksums), indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("--logos", type=Path, default=REPO/"public/assets/team-logos")
    parser.add_argument("--fixtures", type=Path)
    args = parser.parse_args()
    export(args.project.resolve(),args.logos.resolve(),args.fixtures)
