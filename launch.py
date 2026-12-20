"""Loopback-only desktop preview. No network installs or configuration mutations."""

from pathlib import Path
import os
import sys
import threading
import time
import webbrowser
from urllib.request import build_opener, ProxyHandler

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
if not (ROOT / "web/out/index.html").is_file():
    raise SystemExit("Build the web client first. See README.md.")
# Reuse the isolated runtime from this workspace only in a Codex preview.
if not (ROOT / ".venv").exists() and "codex-runtimes" in sys.executable:
    for name in ("googlelibs", "pylibs"):
        lib = ROOT.parents[1] / "work" / name
        if lib.is_dir():
            sys.path.insert(0, str(lib))
try:
    import uvicorn
    from server.app import app
except ImportError as exc:
    raise SystemExit(
        f"Install requirements.txt using Python 3.12 first. See README.md. {exc}"
    ) from exc

port = int(os.getenv("NURTORA_PORT", "8000"))
url = f"http://127.0.0.1:{port}"


def show():
    http = build_opener(ProxyHandler({}))
    for _ in range(50):
        try:
            with http.open(url + "/api/health", timeout=0.5) as check:
                if check.status == 200 and b'"environment":"local"' in check.read():
                    webbrowser.open_new_tab(url)
                    return
        except OSError:
            pass
        time.sleep(0.25)


if __name__ == "__main__":
    print(
        f"Nurtora local preview at {url}. Use fictional profiles only. Press Ctrl+C to stop.",
        flush=True,
    )
    if "--no-open" not in sys.argv:
        threading.Thread(target=show, daemon=True).start()
    uvicorn.run(app, host="127.0.0.1", port=port, proxy_headers=False, access_log=False)
