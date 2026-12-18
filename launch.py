"""Run the two local development servers until the user presses Ctrl+C."""
import shutil
import socket
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> None:
    local = ROOT / ".cache/node/node.exe"
    node = str(local) if local.exists() else shutil.which("node")
    vite = ROOT / "frontend/node_modules/vite/bin/vite.js"
    if not node or not vite.exists():
        raise SystemExit("Install Node.js and run npm ci in frontend. See README.md.")
    testing = "--smoke-test" in sys.argv
    api_port, ui_port = (18741, 18742) if testing else (8000, 5173)
    for port in (api_port, ui_port):
        with socket.socket() as sock:
            if sock.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Port {port} is in use. Close the previous server first.")
    processes = []
    try:
        processes.append(subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "api:app", "--host", "127.0.0.1", "--port", str(api_port)], cwd=ROOT))
        processes.append(subprocess.Popen([node, str(vite), "--mode", "smoke" if testing else "development"], cwd=ROOT / "frontend"))
        print(f"SiliconFlow at http://127.0.0.1:{ui_port}  |  Press Ctrl+C to stop both servers.", flush=True)
        opened = False
        while all(p.poll() is None for p in processes):
            time.sleep(.5)
            if not opened:
                try:
                    for port in (api_port, ui_port):
                        with socket.create_connection(("127.0.0.1", port), timeout=.3):
                            pass
                    if testing:
                        subprocess.run([node, "smoke.mjs",str(ui_port)], cwd=ROOT / "frontend", check=True, timeout=600)
                        return
                    if "--no-browser" not in sys.argv:
                        webbrowser.open("http://127.0.0.1:5173")
                    opened = True
                except OSError:
                    continue
        raise SystemExit("A local server exited. Check the messages above.")
    except KeyboardInterrupt:
        pass
    finally:
        for p in processes:
            if p.poll() is None:
                p.terminate()
            p.wait(timeout=10)


if __name__ == "__main__":
    main()
