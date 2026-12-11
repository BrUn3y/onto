"""Run the real API with a disposable database and optional live Gemini."""

import os
import signal
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn


def main() -> None:
    vertex_settings = {"ONTO_VERTEX_PROJECT", "ONTO_VERTEX_MODEL", "ONTO_VERTEX_LOCATION"}
    live_gemini = os.environ.get("ONTO_E2E_LIVE_GEMINI") == "1"
    if live_gemini and not all(os.environ.get(name, "").strip() for name in vertex_settings - {"ONTO_VERTEX_LOCATION"}):
        sys.exit("Live Gemini E2E requires ONTO_VERTEX_PROJECT and ONTO_VERTEX_MODEL.")

    # Never reuse a developer's database or hosted demo settings.
    for name in tuple(os.environ):
        if name.startswith("ONTO_") and not (live_gemini and name in vertex_settings):
            del os.environ[name]
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))
    # Uvicorn re-raises SIGTERM after shutdown. Unwind the temporary directory
    # context rather than letting the default SIGTERM handler exit immediately.
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    with TemporaryDirectory(prefix="onto-e2e-") as directory:
        os.environ["ONTO_DB_PATH"] = str(Path(directory) / "onto.sqlite3")
        uvicorn.run("app:app", host="127.0.0.1", port=int(sys.argv[1]), access_log=False)


if __name__ == "__main__":
    main()
