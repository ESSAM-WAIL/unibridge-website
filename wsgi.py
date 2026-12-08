"""WSGI adapter for UniBridge on PythonAnywhere (free, no card).

server.py is a plain stdlib http.server app, not a WSGI app, so this
adapter runs it on a loopback port in a background thread inside the
WSGI worker and forwards each request to it unchanged. server.py is
not modified: all routing, sessions, uploads and the SQLite/Postgres
layer keep working exactly as before.

PythonAnywhere web app setup:
  - Working directory: the cloned unibridge-website repo.
  - WSGI file: sys.path insert for the repo, then
        from wsgi import application
  - No packages to install in SQLite mode (no DATABASE_URL):
    psycopg is imported only when DATABASE_URL is set.
  - Set UNIBRIDGE_ADMIN_PASSWORD in the project's .env file
    (server.py reads it at startup); without it the app generates
    a random admin password file nobody knows.
"""

import os
import threading
import urllib.request
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.request import Request

import server

_HOST = "127.0.0.1"
_server = ThreadingHTTPServer((_HOST, 0), server.Handler)
_PORT = _server.server_address[1]
_thread = threading.Thread(target=_server.serve_forever, daemon=True)
_thread.start()

_HOP_BY_HOP = {
    "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
    "te", "trailer", "transfer-encoding", "upgrade",
}


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Never follow redirects from the loopback app: a 3xx it returns (e.g.
    /team -> /admin) must reach the visitor's browser unchanged. The
    default opener used to resolve the redirect internally and return the
    target page's body with a 200 status at the original URL, so the SPA
    loaded at /team and rendered home there instead of redirecting."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def application(environ, start_response):
    path = environ.get("PATH_INFO", "/") or "/"
    query = environ.get("QUERY_STRING", "")
    url = f"http://{_HOST}:{_PORT}{path}"
    if query:
        url += "?" + query

    method = environ.get("REQUEST_METHOD", "GET")
    length = 0
    try:
        length = int(environ.get("CONTENT_LENGTH") or 0)
    except ValueError:
        length = 0
    body = environ["wsgi.input"].read(length) if length > 0 else None

    headers = {}
    for key, value in environ.items():
        if key.startswith("HTTP_"):
            name = key[5:].replace("_", "-").title()
            if name.lower() not in _HOP_BY_HOP:
                headers[name] = value
    if environ.get("CONTENT_TYPE"):
        headers["Content-Type"] = environ["CONTENT_TYPE"]

    request = Request(url, data=body, headers=headers, method=method)
    try:
        response = _OPENER.open(request, timeout=120)
        status = f"{response.status} {response.reason or ''}".strip()
        response_headers = [
            (name, value)
            for name, value in response.headers.items()
            if name.lower() not in _HOP_BY_HOP
        ]
        payload = response.read()
    except HTTPError as error:
        status = f"{error.code} {error.reason or ''}".strip()
        response_headers = [
            (name, value)
            for name, value in error.headers.items()
            if name.lower() not in _HOP_BY_HOP
        ]
        payload = error.read()
    except URLError:
        start_response("502 Bad Gateway", [("Content-Type", "text/plain")])
        return [b"UniBridge backend unavailable"]

    start_response(status, response_headers)
    return [payload]
