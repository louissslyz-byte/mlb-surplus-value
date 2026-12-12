"""Record original release hashes and process identities without changing either site."""
import argparse
import json
from pathlib import Path
import sys


def state(project):
    sys.path.insert(0, str(project))
    import svdb_lockout_v7_activation as live

    pid = live.owned(8779, live.command(live.RELEASE, 8779), 61240)
    deployment = live.data(8779, "/api/deployment")
    assert deployment == dict(live.identity(live.RELEASE), role="formal", pid=pid, port=8779, bind="127.0.0.1")
    assert live.data(8779, "/api/health") == dict(deployment, status="ok")
    return dict(sha256=live.hashes(), formal=live.listener(8779) | deployment, fallback=live.prior.fallback())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    args = parser.parse_args()
    print(json.dumps(state(args.project.resolve()), indent=2, sort_keys=True))
