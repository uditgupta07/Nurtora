"""Single-process Docker entry point. The Windows launcher stays on loopback."""

import os
import sys
from urllib.request import Request, urlopen

import uvicorn

if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    if not 1 <= port <= 65535:
        raise SystemExit("Invalid container port.")
    if "--health" in sys.argv:
        host = os.getenv("RENDER_EXTERNAL_HOSTNAME", f"127.0.0.1:{port}")
        request = Request(f"http://127.0.0.1:{port}/api/health", headers={"Host": host})
        with urlopen(request, timeout=3) as response:
            sys.exit(0 if response.status == 200 else 1)
    uvicorn.run(
        "server.app:app",
        host="0.0.0.0",
        port=port,
        proxy_headers=False,
        access_log=False,
    )
