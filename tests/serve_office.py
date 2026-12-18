"""Loopback-only test harness for the office UI, with the real core and a fake AstrBot Bridge."""
import json
import sys
import tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from core import Company, load_themes


def run():
    directory = ROOT / "views" / "office"
    with tempfile.TemporaryDirectory() as temp:
        company = Company(Path(temp) / "company.json", directory / "themes")
        company.state["mode"] = "open"
        lock = Lock()

        class Handler(SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(directory), **kwargs)

            def result(self, error=None):
                out = ({"error": str(error)} if error else
                       {"state": company.view(), "themes": load_themes(company.theme_dir),
                        "providers": [], "bots": []})
                data = json.dumps(out, ensure_ascii=False).encode("utf-8")
                self.send_response(400 if error else 200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                if self.path != "/__bridge/state":
                    return super().do_GET()
                with lock:
                    self.result()

            def do_POST(self):
                if self.path != "/__bridge/action":
                    return self.send_error(404)
                with lock:
                    try:
                        size = int(self.headers.get("Content-Length", "0"))
                        if not 0 < size < 256_000:
                            return self.send_error(400)
                        company.apply(json.loads(self.rfile.read(size)))
                    except (ValueError, TypeError) as error:
                        return self.result(error)
                    self.result()

            def log_message(self, *args):
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            print(f"http://127.0.0.1:{server.server_port}", flush=True)
            server.serve_forever()


if __name__ == "__main__":
    run()
