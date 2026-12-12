"""Exercise direct static routes and validate every V7 CSV hash."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
PAGES = ("/","/rankings","/teams","/teams/144","/players/650644","/players/663886","/players/677588",
         "/players/669684","/players/673548","/trade","/compare","/methodology")
DOWNLOADS = ("guarantee-coverage.csv","signed-contract-coverage.csv","guarantee-annual.csv",
             "lockout-contract-diff.csv","lockout-farm-summary.csv")


def smoke(base):
    def get(route):
        with urlopen(base.rstrip("/") + route,timeout=20) as response:
            assert response.status == 200, route
            return response.read()

    index = (ROOT/"public/index.html").read_bytes()
    for route in PAGES:
        assert get(route) == index, route
    checks = {}
    for name in DOWNLOADS:
        route = "/downloads/" + name
        actual = get(route)
        assert actual == (ROOT/"public"/route.lstrip("/")).read_bytes(), route
        checks[route] = sha256(actual).hexdigest()
    path = "/data/deployment.json"
    assert json.loads(get(path))["role"] == "public"
    path = "/data/details/44.json"
    assert json.loads(get(path))["650644"]["player"]["sv_cents"] == 75124141
    for route in ("/api/unified/meta","/api/deployment","/data/missing.json","/downloads/missing.csv"):
        try:
            get(route)
        except HTTPError as error:
            assert error.code == 404, route
        else:
            raise AssertionError(f"Unexpected response for {route}")
    return dict(pages=PAGES, csv_sha256=checks, backend_endpoints=0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    args = parser.parse_args()
    print(json.dumps(smoke(args.url),indent=2))
