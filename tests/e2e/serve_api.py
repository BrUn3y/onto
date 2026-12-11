"""Run the real API with a disposable database and no hosted or AI configuration."""

import os
import signal
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn


def main() -> None:
    # Don't use settings from a developer's live session (Vertex AI, SQLite, etc.).
    for name in tuple(os.environ):
        if name.startswith("ONTO_"):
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
