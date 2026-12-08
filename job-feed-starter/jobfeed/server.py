"""Minimal HTTP endpoint exposing GET /jobs from jobfeed.feed.search."""
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

_ROOT = str(Path(__file__).resolve().parent.parent)
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from jobfeed.feed import load, search


def _parse_bool(value, default=True):
    if value is None:
        return default
    lowered = value.strip().lower()
    if lowered in {"false", "0", "no"}:
        return False
    if lowered in {"true", "1", "yes"}:
        return True
    return default


def make_handler(jobs_provider):
    """Build a request handler class backed by jobs_provider()."""

    class JobFeedHandler(BaseHTTPRequestHandler):
        def _send_json(self, status_code, payload):
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            parsed = urlsplit(self.path)
            if parsed.path not in {"/jobs", "/api/jobs"}:
                self._send_json(404, {"error": "Not found"})
                return

            params = parse_qs(parsed.query)
            city = params.get("city", [None])[0]
            q = params.get("q", [None])[0]
            fresher_raw = params.get("fresher_only", [None])[0]
            fresher_only = _parse_bool(fresher_raw, default=True)

            results = search(
                jobs_provider(),
                city=city,
                role_contains=q,
                fresher_only=fresher_only,
            )
            self._send_json(200, results)

    return JobFeedHandler


def create_server(host="127.0.0.1", port=8000, jobs=None):
    """Create a ThreadingHTTPServer serving GET /jobs."""
    cached_jobs = jobs if jobs is not None else load()
    handler = make_handler(lambda: cached_jobs)
    return ThreadingHTTPServer((host, port), handler)


def main():
    server = create_server()
    host, port = server.server_address
    print(f"Serving GET /jobs on http://{host}:{port}/jobs")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
