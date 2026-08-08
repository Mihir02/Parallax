#!/usr/bin/env python3
"""
Parallax — local proxy server.

Serves index.html and routes API requests through POST /proxy so the browser
never makes cross-origin calls (no CORS problems, works against any API).

Run:      python3 server.py [port]     (default port 8787)
Then open http://localhost:8787

NOTE: this is a developer tool meant to run on your own machine. The /proxy
endpoint will fetch any URL you give it — do not expose this server publicly.
"""

import json
import os
import ssl
import sys
import time
import gzip
import zlib
import urllib.request
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
PROXY_TIMEOUT = 30  # seconds

# headers the browser/client sets that must not be forwarded verbatim
HOP_BY_HOP = {
    "host", "content-length", "connection", "keep-alive", "transfer-encoding",
    "te", "trailer", "upgrade", "proxy-authorization", "proxy-connection",
    "accept-encoding",
}


def decode_body(data: bytes, encoding: str) -> bytes:
    try:
        if encoding == "gzip":
            return gzip.decompress(data)
        if encoding == "deflate":
            try:
                return zlib.decompress(data)
            except zlib.error:
                return zlib.decompress(data, -zlib.MAX_WBITS)
    except Exception:
        pass
    return data


class Handler(BaseHTTPRequestHandler):
    server_version = "Parallax/1.0"

    # ---------- helpers ----------
    def send_json(self, code: int, obj: dict) -> None:
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):  # quieter logs
        sys.stderr.write("  %s\n" % (fmt % args))

    # ---------- static ----------
    def do_GET(self):
        if self.path in ("/", "/index.html"):
            path = os.path.join(ROOT, "index.html")
            if not os.path.exists(path):
                self.send_json(500, {"error": "index.html not found next to server.py"})
                return
            with open(path, "rb") as f:
                body = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/healthz":
            self.send_json(200, {"ok": True})
        else:
            self.send_json(404, {"error": "not found"})

    # ---------- proxy ----------
    def do_POST(self):
        if self.path != "/proxy":
            self.send_json(404, {"error": "not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", 0))
            payload = json.loads(self.rfile.read(length) or b"{}")
        except (ValueError, json.JSONDecodeError):
            self.send_json(400, {"error": "invalid JSON payload"})
            return

        url = (payload.get("url") or "").strip()
        method = (payload.get("method") or "GET").upper()
        headers = payload.get("headers") or {}
        body = payload.get("body")

        if not url.lower().startswith(("http://", "https://")):
            self.send_json(400, {"error": "url must start with http:// or https://"})
            return

        data = body.encode("utf-8") if isinstance(body, str) and body else None
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header("Accept", "application/json, */*")
        req.add_header("Accept-Encoding", "gzip, deflate")
        req.add_header("User-Agent", "Parallax/1.0 (+local dev proxy)")
        for k, v in headers.items():
            if k.lower() not in HOP_BY_HOP and v is not None:
                req.add_header(k, str(v))

        ctx = ssl.create_default_context()
        t0 = time.perf_counter()
        try:
            with urllib.request.urlopen(req, timeout=PROXY_TIMEOUT, context=ctx) as resp:
                raw = resp.read()
                elapsed = round((time.perf_counter() - t0) * 1000)
                raw = decode_body(raw, (resp.headers.get("Content-Encoding") or "").lower())
                self.send_json(200, {
                    "status": resp.status,
                    "statusText": resp.reason or "",
                    "time": elapsed,
                    "size": len(raw),
                    "contentType": resp.headers.get("Content-Type", ""),
                    "body": raw.decode("utf-8", "replace"),
                })
        except urllib.error.HTTPError as e:
            # 4xx/5xx from upstream — still a successful comparison input
            raw = e.read()
            elapsed = round((time.perf_counter() - t0) * 1000)
            raw = decode_body(raw, (e.headers.get("Content-Encoding") or "").lower() if e.headers else "")
            self.send_json(200, {
                "status": e.code,
                "statusText": e.reason or "",
                "time": elapsed,
                "size": len(raw),
                "contentType": e.headers.get("Content-Type", "") if e.headers else "",
                "body": raw.decode("utf-8", "replace"),
            })
        except Exception as e:
            elapsed = round((time.perf_counter() - t0) * 1000)
            self.send_json(200, {"error": type(e).__name__ + ": " + str(e), "time": elapsed})


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Parallax running →  http://localhost:{port}")
    print("Requests to both environments are routed through this proxy (no CORS).")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nbye")


if __name__ == "__main__":
    main()