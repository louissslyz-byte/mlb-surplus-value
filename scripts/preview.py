"""Local file-only preview using the same SPA entry paths as Vercel."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((ROOT/"vercel.json").read_text())
RULES = [(re.compile(rule["source"].replace(":id", "") + "/?$"), rule["destination"])
         for rule in CONFIG["rewrites"]]
REDIRECTS = {rule["source"]:rule["destination"] for rule in CONFIG["redirects"]}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT/"public"), **kwargs)

    def send_head(self):
        request = urlsplit(self.path)
        if request.path.rstrip("/") in REDIRECTS:
            self.send_response(307)
            self.send_header("Location", REDIRECTS[request.path.rstrip("/")])
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        for source, destination in RULES:
            if source.fullmatch(request.path):
                self.path = urlunsplit(request._replace(path=destination))
                break
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)
        return None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8791)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        print(f"Static preview at http://127.0.0.1:{args.port}/", flush=True)
        server.serve_forever()
