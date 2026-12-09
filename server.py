"""UniBridge server — Python stdlib HTTP server with a dual database layer.

Storage: Neon Postgres when DATABASE_URL is set (psycopg), otherwise a local
SQLite file for development. Static catalog/knowledge data lives in
data_static/*.json (synced from the UniBridge trial Space).
"""
import base64
import binascii
import email.utils
import gzip
import hashlib
import hmac
import ipaddress
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import smtplib
import sqlite3
import sys
import threading
import time
import traceback
from contextlib import closing
from datetime import date, datetime, time as clock_time, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, quote, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
STATIC_DATA = ROOT / "data_static"

def load_local_settings():
    config = ROOT / ".env"
    if not config.is_file():
        return
    names = {"OPENAI_API_KEY", "OPENAI_MODEL", "GEMINI_API_KEY", "GEMINI_MODEL",
             "GROQ_API_KEY", "GROQ_MODEL",
             "UNIBRIDGE_ADMIN_PASSWORD",
             "GMAIL_SMTP_USER", "GMAIL_SMTP_PASS",
             "UB_PUBLIC_VISITS_BASE", "UB_PUBLIC_VISITS_DAILY",
             "UNIBRIDGE_DATA", "HOST", "PORT", "DATABASE_URL"}
    for line in config.read_text(encoding="utf-8-sig").splitlines():
        name, separator, value = line.partition("=")
        if separator and name.strip() in names and value.strip():
            os.environ.setdefault(name.strip(), value.strip())

load_local_settings()

PRIVATE = Path(os.getenv("UNIBRIDGE_DATA", ROOT / "data"))
if not PRIVATE.is_absolute():
    PRIVATE = ROOT / PRIVATE
if PRIVATE.resolve().is_relative_to(PUBLIC):
    raise ValueError("UNIBRIDGE_DATA must be outside public/")
PRIVATE.mkdir(parents=True, exist_ok=True, mode=0o700)
PASSWORD_PATH = PRIVATE / "admin-password"
if not os.getenv("UNIBRIDGE_ADMIN_PASSWORD") and not PASSWORD_PATH.exists():
    descriptor = os.open(PASSWORD_PATH, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w") as password_file:
        password_file.write(secrets.token_urlsafe(20))
SEED_PASSWORD = os.getenv("UNIBRIDGE_ADMIN_PASSWORD") or PASSWORD_PATH.read_text().strip()

# --- brute-force / abuse protection (in-memory, no Redis, no paid service) ---
# Login lockout (audit item 2): five failed logins on the same account or
# from the same client IP lock that key for 15 minutes. The error message
# stays the same generic one, so a lockout never reveals whether the email
# or the password was wrong. A successful login clears both keys.
LOGIN_MAX_FAILURES = 5
LOGIN_LOCK_SECONDS = 15 * 60
_LOGIN_FAILURES = {}
_LOGIN_FAILURES_LOCK = threading.Lock()

# Submission caps (audit item 7): 10 requests/day and 5 contest entries/day
# per client, keyed by client IP when it can be identified, else by the
# submitted phone number (so a shared proxy IP never caps every visitor
# at once). Counts reset daily (server-local calendar day). Student
# registrations share the same mechanism (10/day per client).
SUBMIT_LIMITS = {"request": 10, "contest": 5, "student_register": 10}
_SUBMIT_LIMITS = {}
_SUBMIT_LIMITS_LOCK = threading.Lock()


def _client_ip(handler):
    """Best-effort client IP: first hop of X-Forwarded-For when present,
    else the direct peer. Returns None for loopback/private peers without a
    forwarded header — behind the local proxy every request looks like
    127.0.0.1, and an IP lock there would lock out every visitor at once."""
    forwarded = (handler.headers.get("X-Forwarded-For", "") or "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    peer = handler.client_address[0] if handler.client_address else ""
    try:
        addr = ipaddress.ip_address(peer)
    except ValueError:
        return None
    if addr.is_loopback or addr.is_private:
        return None
    return peer


def _login_keys(handler, email, scope="team"):
    """Lockout keys for one auth scope. Team and student logins use
    separate scopes so a lockout on one never locks the other — the same
    email can be both a team member and a student."""
    keys = [scope + ":acct:" + (email or OWNER_EMAIL).lower()]
    ip = _client_ip(handler)
    if ip:
        keys.append(scope + ":ip:" + ip)
    return keys


def _login_locked(handler, email, scope="team"):
    now = time.time()
    with _LOGIN_FAILURES_LOCK:
        for key in _login_keys(handler, email, scope):
            state = _LOGIN_FAILURES.get(key)
            if state and now < state["locked_until"]:
                return True
    return False


def _login_record_failure(handler, email, scope="team"):
    now = time.time()
    with _LOGIN_FAILURES_LOCK:
        for key in _login_keys(handler, email, scope):
            state = _LOGIN_FAILURES.get(key)
            if not state or now - state["window_start"] > LOGIN_LOCK_SECONDS:
                state = {"count": 0, "window_start": now, "locked_until": 0}
                _LOGIN_FAILURES[key] = state
            state["count"] += 1
            if state["count"] >= LOGIN_MAX_FAILURES:
                state["locked_until"] = now + LOGIN_LOCK_SECONDS
                state["count"] = 0
                print(f"[login] lockout: {key} for {LOGIN_LOCK_SECONDS // 60} minutes",
                      file=sys.stderr, flush=True)


def _login_clear_failures(handler, email, scope="team"):
    with _LOGIN_FAILURES_LOCK:
        for key in _login_keys(handler, email, scope):
            _LOGIN_FAILURES.pop(key, None)


def mask_phone(phone):
    """Mask a phone number for the tracking page (audit item 11): first
    three digits, ellipsis, last two digits (e.g. 010•••49)."""
    digits = "".join(c for c in (phone or "") if c.isdecimal())
    if len(digits) < 5:
        return "•••"
    return digits[:3] + "•••" + digits[-2:]

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
USE_PG = bool(DATABASE_URL)
if USE_PG:
    import psycopg
    from psycopg.rows import dict_row

STATUSES = ["تم الاستلام", "قيد المراجعة", "بانتظار مستند", "تم التأكيد", "أُرسل للجامعة", "تم الشحن", "مكتمل"]
EXTERNAL_FEATURES = {"payment": False, "sms": False, "shippingCarrier": False}
OWNER_NAME = "Essam Wael"
OWNER_EMAIL = "esam011.com@gmail.com"
WHATSAPP = "201067389849"

SEED_SERVICES = [
    ("consult", "استشارة فردية وخطة مكتوبة", 50, "30 دقيقة · الملخص خلال يوم عمل", "fixed"),
    ("review", "مراجعة الملف وقائمة المستندات", 500, "يومان عمل", "fixed"),
    ("local", "التقديم لجامعة محلية واحدة", 1800, "2–4 أيام عمل", "from"),
    ("international", "التقديم لجامعة أجنبية واحدة", 3500, "3–7 أيام عمل", "from"),
    ("translation", "ترجمة المستندات المعتمدة لدى السفارات", 150, "حسب اللغة وعدد الصفحات", "from"),
    ("shipping", "الشحن السريع للمستندات", 150, "لأي مكان", "fixed"),
    ("auth-booking", "حجز مواعيد التوثيق", None, "حسب الدولة والموعد المتاح", "quote"),
    ("consulate-booking", "حجز مواعيد القنصلية ومراكز التأشيرات", None, "حسب الدولة والموعد المتاح", "quote"),
    ("value-declaration", "تجهيز معادلة القيمة (Dichiarazione di Valore) وبديل CIMEA", None, "حسب مواعيد السفارة ومركز CIMEA", "quote"),
]
SEED_TRANSLATION = [
    ("en", "الإنجليزية", 150), ("it", "الإيطالية", 250), ("zh", "الصينية", 350),
    ("sq", "الألبانية", 280), ("tr", "التركية", 280), ("es", "الإسبانية", 280),
    ("ro", "الرومانية", 280),
]
# English display names for services and translation languages, keyed by the
# stable ids (the DB stores Arabic names; the assistant and the frontend use
# these maps in English mode so no DB migration is needed).
SERVICE_EN = {
    "consult": ("Individual consultation and written plan", "30 minutes · Summary within one working day"),
    "review": ("Application file review and document checklist", "2 working days"),
    "local": ("Application to one local university", "2–4 working days"),
    "international": ("Application to one foreign university", "3–7 working days"),
    "translation": ("Certified embassy-approved document translation", "Depends on language and page count"),
    "shipping": ("Express document shipping", "Anywhere"),
    "auth-booking": ("Authentication appointment booking", "Depends on country and available appointments"),
    "consulate-booking": ("Consulate and visa-centre appointment booking", "Depends on country and available appointments"),
    "value-declaration": ("Declaration of Value (Dichiarazione di Valore) and CIMEA alternative", "Depends on embassy and CIMEA schedules"),
}
TRANS_LANG_EN = {"en": "English", "it": "Italian", "zh": "Chinese", "sq": "Albanian",
                 "tr": "Turkish", "es": "Spanish", "ro": "Romanian"}

def load_static(name):
    path = STATIC_DATA / name
    if path.is_file():
        return json.loads(path.read_text(encoding="utf-8"))
    return {}

CATALOG = load_static("catalog.json")
KNOWLEDGE = load_static("knowledge.json")
NEWS = load_static("news.json")
SCHOLARSHIPS = load_static("scholarships.json")
WORLD = KNOWLEDGE.get("world", [])
# The catalog payload (raw + gzipped) is built once per process: the file
# only changes on redeploy, and re-serializing + gzipping 1.2 MB on every
# request wastes the free host's slow CPU.
_CATALOG_PAYLOADS = {}
def catalog_payloads():
    if "raw" not in _CATALOG_PAYLOADS:
        raw = json.dumps({**CATALOG, "world": WORLD}, ensure_ascii=False).encode()
        _CATALOG_PAYLOADS["raw"] = raw
        _CATALOG_PAYLOADS["gz"] = gzip.compress(raw, 6)
    return _CATALOG_PAYLOADS
for entry in WORLD:  # drop the trial assistant's closing CTA from stored study text
    for key in ("study", "services"):
        if entry.get(key):
            entry[key] = "\n".join(line for line in entry[key].split("\n")
                                   if "يقدر يتولى لك التقديم" not in line).strip()

# ---------------------------------------------------------------- DB layer
class Cursor:
    """Minimal cursor wrapper giving dict rows on both dialects."""
    def __init__(self, raw):
        self.raw = raw

    def fetchone(self):
        row = self.raw.fetchone()
        return dict(row) if row is not None else None

    def fetchall(self):
        return [dict(row) for row in self.raw.fetchall()]

    @property
    def rowcount(self):
        return self.raw.rowcount

class Connection:
    def __init__(self):
        if USE_PG:
            self.raw = psycopg.connect(DATABASE_URL, row_factory=dict_row)
        else:
            self.raw = sqlite3.connect(PRIVATE / "unibridge.sqlite3", timeout=10)
            self.raw.row_factory = sqlite3.Row
            self.raw.execute("PRAGMA foreign_keys=ON")

    def execute(self, sql, params=()):
        if USE_PG:
            sql = sql.replace("?", "%s")
        return Cursor(self.raw.execute(sql, tuple(params)))

    def commit(self):
        self.raw.commit()

    def rollback(self):
        self.raw.rollback()

    def close(self):
        self.raw.close()

def connect():
    return Connection()

def db_all(sql, params=()):
    with closing(connect()) as db:
        return db.execute(sql, params).fetchall()

def db_one(sql, params=()):
    with closing(connect()) as db:
        return db.execute(sql, params).fetchone()

def db_run(sql, params=()):
    with closing(connect()) as db:
        cursor = db.execute(sql, params)
        db.commit()
        return cursor.rowcount

BLOB = "BYTEA" if USE_PG else "BLOB"

def table_columns(db, table):
    if USE_PG:
        rows = db.execute("SELECT column_name AS name FROM information_schema.columns WHERE table_name=?", (table,)).fetchall()
    else:
        rows = db.execute(f"PRAGMA table_info({table})").fetchall()
    return {row["name"] for row in rows}

def init_db():
    with closing(connect()) as db:
        # Preserve any legacy single-service requests table untouched.
        if table_columns(db, "requests") and "items" not in table_columns(db, "requests"):
            db.execute("ALTER TABLE requests RENAME TO requests_legacy")
        statements = [
            """CREATE TABLE IF NOT EXISTS services (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, price INTEGER,
                duration TEXT NOT NULL, mode TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 999)""",
            """CREATE TABLE IF NOT EXISTS translation_prices (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, price_per_page INTEGER NOT NULL,
                sort INTEGER NOT NULL DEFAULT 999)""",
            """CREATE TABLE IF NOT EXISTS requests (
                id TEXT PRIMARY KEY, items TEXT NOT NULL, total INTEGER, has_quote INTEGER NOT NULL DEFAULT 0,
                name TEXT NOT NULL, age INTEGER, stage TEXT NOT NULL DEFAULT '', target_stage TEXT NOT NULL DEFAULT '',
                major TEXT NOT NULL DEFAULT '', university TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', details TEXT NOT NULL DEFAULT '',
                preferred_date TEXT NOT NULL DEFAULT '', preferred_time TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', submission_key TEXT,
                created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""",
            f"""CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES requests(id),
                name TEXT NOT NULL, mime TEXT NOT NULL, data {BLOB} NOT NULL)""",
            """CREATE TABLE IF NOT EXISTS team_members (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'staff',
                active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""",
            """CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY, member_id TEXT NOT NULL, expires REAL NOT NULL)""",
            """CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
                request_id TEXT, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""",
            """CREATE TABLE IF NOT EXISTS notification_seen (
                member_id TEXT NOT NULL, notification_id TEXT NOT NULL,
                PRIMARY KEY (member_id, notification_id))""",
            """CREATE TABLE IF NOT EXISTS price_changes (
                id TEXT PRIMARY KEY, item_type TEXT NOT NULL, item_id TEXT NOT NULL, item_label TEXT NOT NULL,
                old_price INTEGER, new_price INTEGER, changed_by TEXT NOT NULL,
                created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""",
            """CREATE TABLE IF NOT EXISTS contest_entries (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL,
                country TEXT NOT NULL, friends TEXT NOT NULL DEFAULT '',
                submission_key TEXT, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""",
            # --- student accounts ---
            """CREATE TABLE IF NOT EXISTS students (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
                target_country TEXT NOT NULL DEFAULT '', target_stage TEXT NOT NULL DEFAULT '',
                target_budget INTEGER, email_verified INTEGER NOT NULL DEFAULT 0,
                created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""",
            # One-time email codes (registration + password reset). The code
            # itself is never stored: only a slow salted hash, like passwords.
            """CREATE TABLE IF NOT EXISTS email_codes (
                id TEXT PRIMARY KEY, email TEXT NOT NULL, code_hash TEXT NOT NULL,
                purpose TEXT NOT NULL, expires REAL NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
                created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""",
            # Student sessions live apart from team sessions (separate table
            # and separate cookie) so the two logins can never clash.
            """CREATE TABLE IF NOT EXISTS student_sessions (
                token TEXT PRIMARY KEY, student_id TEXT NOT NULL, expires REAL NOT NULL)""",
            # Saved items (My Space) on the server for logged-in students.
            # kind: scholarship | university. Deadlines are derived from
            # saved scholarships at render time, like the guest My Space.
            """CREATE TABLE IF NOT EXISTS student_saves (
                student_id TEXT NOT NULL, kind TEXT NOT NULL, item_id TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'saved', note TEXT NOT NULL DEFAULT '',
                saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (student_id, kind, item_id))""",
            # --- visitor stats (admin only; never shown publicly) ---
            # Daily aggregates per path. Uniqueness comes from visit_hashes:
            # sha256(client IP + day) per (day, path) — raw IPs are never
            # stored. Retention: hashes 90 days, aggregates 180 days (pruned
            # when the team dashboard reads the stats).
            """CREATE TABLE IF NOT EXISTS visits (
                day TEXT NOT NULL, path TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0,
                uniques INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path))""",
            """CREATE TABLE IF NOT EXISTS visit_hashes (
                day TEXT NOT NULL, path TEXT NOT NULL, hash TEXT NOT NULL,
                PRIMARY KEY (day, path, hash))""",
        ]
        for statement in statements:
            db.execute(statement)
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS requests_submission_key ON requests(submission_key)")
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS contest_submission_key ON contest_entries(submission_key)")
        for table in ("services", "translation_prices"):
            if "sort" not in table_columns(db, table):
                db.execute(f"ALTER TABLE {table} ADD COLUMN sort INTEGER NOT NULL DEFAULT 999")
        # Requests created by a logged-in student link to their account.
        if "student_id" not in table_columns(db, "requests"):
            db.execute("ALTER TABLE requests ADD COLUMN student_id TEXT")
        db.execute("CREATE INDEX IF NOT EXISTS requests_student_id ON requests(student_id)")
        for index, row in enumerate(SEED_SERVICES):
            if not db.execute("SELECT id FROM services WHERE id=?", (row[0],)).fetchone():
                db.execute("INSERT INTO services (id, name, price, duration, mode, sort) VALUES (?, ?, ?, ?, ?, ?)", (*row, index))
            else:
                db.execute("UPDATE services SET sort=? WHERE id=?", (index, row[0]))
        for index, row in enumerate(SEED_TRANSLATION):
            if not db.execute("SELECT id FROM translation_prices WHERE id=?", (row[0],)).fetchone():
                db.execute("INSERT INTO translation_prices (id, name, price_per_page, sort) VALUES (?, ?, ?, ?)", (*row, index))
            else:
                db.execute("UPDATE translation_prices SET sort=? WHERE id=?", (index, row[0]))
        if not db.execute("SELECT id FROM team_members LIMIT 1").fetchone():
            db.execute("INSERT INTO team_members (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, 'admin')",
                       (secrets.token_urlsafe(12), OWNER_NAME, OWNER_EMAIL, hash_password(SEED_PASSWORD)))
        db.commit()

def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 200_000)
    return "pbkdf2$200000${}${}".format(base64.b64encode(salt).decode(), base64.b64encode(digest).decode())

def verify_password(password, stored):
    try:
        _, iterations, salt, digest = stored.split("$")
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), base64.b64decode(salt), int(iterations))
        return hmac.compare_digest(base64.b64encode(candidate).decode(), digest)
    except (ValueError, binascii.Error):
        return False

init_db()

# ---------------------------------------------------------------- helpers
class Invalid(ValueError):
    pass

def field(body, key, limit, required=True):
    value = body.get(key, "")
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        raise Invalid("راجع البيانات المدخلة وحاول مرة تانية.")
    return value.strip()

def notify(kind, title, body, request_id=None):
    db_run("INSERT INTO notifications (id, kind, title, body, request_id) VALUES (?, ?, ?, ?, ?)",
           (secrets.token_urlsafe(12), kind, title, body, request_id))

def log_price_change(member, item_type, item_id, label, old_price, new_price):
    if old_price == new_price:
        return
    db_run("INSERT INTO price_changes (id, item_type, item_id, item_label, old_price, new_price, changed_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
           (secrets.token_urlsafe(12), item_type, item_id, label, old_price, new_price, member["name"]))

def price_request_items(raw_items):
    """Validate requested services and price them from the live DB tables."""
    if not isinstance(raw_items, list) or not raw_items or len(raw_items) > 8:
        raise Invalid("اختار خدمة واحدة على الأقل.")
    services = {row["id"]: row for row in db_all("SELECT * FROM services")}
    languages = {row["id"]: row for row in db_all("SELECT * FROM translation_prices")}
    items, total, has_quote = [], 0, False
    seen = set()
    for raw in raw_items:
        if not isinstance(raw, dict):
            raise Invalid("راجع الخدمات المختارة.")
        service = services.get(raw.get("id"))
        if service is None:
            raise Invalid("اختار خدمة من القائمة.")
        # The same service must not be charged twice in one request
        # (audit item 19): a plain service counts once; a translation row
        # is distinct per language + page count, so only an exact duplicate
        # translation row is skipped.
        if service["id"] == "translation":
            pages = raw.get("pages", 1)
            key = ("translation", raw.get("language", ""), pages if type(pages) is int else 1)
        else:
            key = (service["id"],)
        if key in seen:
            continue
        seen.add(key)
        item = {"id": service["id"], "name": service["name"], "mode": service["mode"],
                "duration": service["duration"], "price": service["price"]}
        for key in ("country", "note"):
            value = raw.get(key, "")
            if isinstance(value, str) and len(value) <= 120:
                item[key] = value.strip()
        if service["id"] == "translation":
            language = languages.get(raw.get("language", ""))
            pages = raw.get("pages", 1)
            if language is None or type(pages) is not int or not 1 <= pages <= 200:
                raise Invalid("اختار لغة الترجمة وعدد الصفحات (1–200).")
            item["language"] = language["name"]
            item["languageId"] = language["id"]
            item["pages"] = pages
            item["pricePerPage"] = language["price_per_page"]
            item["price"] = language["price_per_page"] * pages
            item["mode"] = "fixed"
        if item["price"] is None:
            has_quote = True
        else:
            total += item["price"]
        items.append(item)
    return items, (total if items else None), has_quote

# ---------------------------------------------------------------- student accounts
# Verification codes: 6 digits, 15-minute expiry, max 5 attempts, resend
# cooldown 60 seconds. Email sending is stdlib smtplib to Gmail (free);
# credentials come only from the environment (GMAIL_SMTP_USER /
# GMAIL_SMTP_PASS, set from the server .env). Until they exist, the code
# runs in degraded mode: registration and login still work, the account
# simply stays unverified and no code is sent — never shown on screen.
EMAIL_RE = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
EMAIL_CODE_TTL = 15 * 60
EMAIL_CODE_MAX_ATTEMPTS = 5
EMAIL_CODE_RESEND_SECONDS = 60
STUDENT_SESSION_SECONDS = 8 * 3600
SAVE_KINDS = ("scholarship", "university")
SAVE_STATUSES = ("saved", "applying", "submitted")


def _send_email(to, subject, body):
    """Send one plain-text email via Gmail SMTP. Returns True on success.
    Returns False (never raises) when SMTP is not configured or the send
    fails — the caller degrades gracefully. No credential is ever logged."""
    user = (os.getenv("GMAIL_SMTP_USER") or "").strip()
    password = (os.getenv("GMAIL_SMTP_PASS") or "").strip()
    if not user or not password:
        return False
    try:
        message = f"From: {user}\r\nTo: {to}\r\nSubject: {subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n{body}"
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=20) as smtp:
            smtp.starttls()
            smtp.login(user, password)
            smtp.sendmail(user, [to], message.encode("utf-8"))
        return True
    except Exception:
        print("[email] send failed", file=sys.stderr, flush=True)
        return False


def _issue_email_code(email, purpose):
    """Create a fresh 6-digit code for (email, purpose), store only its
    slow salted hash, and email it. Returns True when the email was sent,
    False when SMTP is not configured (the code row is still stored, so a
    later-configured SMTP can resend a fresh code). Raises Invalid when a
    code was issued less than a minute ago."""
    now = time.time()
    latest = db_one("SELECT created FROM email_codes WHERE email=? AND purpose=? ORDER BY created DESC, id DESC LIMIT 1",
                    (email, purpose))
    if latest:
        try:
            sent_at = datetime.fromisoformat(latest["created"]).replace(tzinfo=timezone.utc).timestamp()
        except ValueError:
            sent_at = 0
        if now - sent_at < EMAIL_CODE_RESEND_SECONDS:
            raise Invalid("اطلب كود جديد بعد دقيقة.")
    code = f"{secrets.randbelow(900000) + 100000:06d}"
    db_run("INSERT INTO email_codes (id, email, code_hash, purpose, expires) VALUES (?, ?, ?, ?, ?)",
           (secrets.token_urlsafe(12), email, hash_password(code), purpose, now + EMAIL_CODE_TTL))
    subject = "كود تأكيد حساب يوني بريدج" if purpose == "register" else "كود استعادة كلمة سر يوني بريدج"
    body = (f"كود التأكيد الخاص بك في يوني بريدج هو: {code}\n"
            f"الكود صالح لمدة 15 دقيقة، ولا تشاركه مع أحد.")
    return _send_email(email, subject, body)


def _verify_email_code(email, purpose, code):
    """Check a code. Returns True once and consumes it; raises Invalid on
    a wrong, expired, or exhausted code. Error messages stay generic."""
    row = db_one("SELECT * FROM email_codes WHERE email=? AND purpose=? ORDER BY created DESC, id DESC LIMIT 1",
                 (email, purpose))
    if not row:
        raise Invalid("الكود غير صحيح أو منتهي الصلاحية.")
    if row["attempts"] >= EMAIL_CODE_MAX_ATTEMPTS:
        raise Invalid("تجاوزت عدد المحاولات. اطلب كودًا جديدًا.")
    if time.time() > row["expires"]:
        raise Invalid("الكود منتهي الصلاحية. اطلب كودًا جديدًا.")
    if not verify_password(code, row["code_hash"]):
        db_run("UPDATE email_codes SET attempts = attempts + 1 WHERE id=?", (row["id"],))
        raise Invalid("الكود غير صحيح.")
    db_run("DELETE FROM email_codes WHERE id=?", (row["id"],))
    return True


def student_public(row):
    """The student profile as the API may return it — never the hash."""
    return {"id": row["id"], "name": row["name"], "email": row["email"], "phone": row["phone"],
            "target_country": row["target_country"], "target_stage": row["target_stage"],
            "target_budget": row["target_budget"], "email_verified": bool(row["email_verified"]),
            "created": row["created"]}


# ---------------------------------------------------------------- visitor stats
# User-Agent tokens that mark a request as a bot/crawler (excluded from
# the counts). An empty User-Agent still counts — some privacy tools strip
# it, and dropping those visits would undercount real people.
BOT_UA_TOKENS = ("bot", "crawler", "spider", "headless", "curl", "wget", "python",
                 "scraper", "facebookexternalhit", "twitterbot", "bingpreview",
                 "googlebot", "yandex", "baidu", "slurp", "duckduckbot", "petalbot",
                 "semrush", "ahrefs", "mj12bot", "dotbot")


def _count_visit(handler, path):
    """Best-effort page-view counting for the team dashboard only — the
    counts are never shown on any public page or public API. Bots and the
    team dashboard are excluded; a counting failure never breaks the page."""
    try:
        ua = (handler.headers.get("User-Agent", "") or "").lower()
        if any(token in ua for token in BOT_UA_TOKENS):
            return
        ip = _client_ip(handler)
        if not ip:
            # _client_ip returns None for loopback/private peers (by design:
            # an IP lock there would lock out every visitor at once). For
            # counting that guard is wrong — PythonAnywhere also sits behind
            # a proxy — so fall back to the raw peer. Only its salted daily
            # hash is ever stored, never the address itself; a shared proxy
            # IP merely undercounts uniques a little.
            peer = handler.client_address[0] if handler.client_address else ""
            ip = peer or None
        today = date.today().isoformat()
        digest = hashlib.sha256(f"{ip}|{today}".encode()).hexdigest() if ip else None
        with closing(connect()) as db:
            db.execute("INSERT INTO visits (day, path, visits, uniques) VALUES (?, ?, 1, 0) "
                       "ON CONFLICT(day, path) DO UPDATE SET visits = visits + 1", (today, path))
            if digest:
                inserted = db.execute("INSERT INTO visit_hashes (day, path, hash) VALUES (?, ?, ?) "
                                      "ON CONFLICT(day, path, hash) DO NOTHING", (today, path, digest))
                if inserted.rowcount:
                    db.execute("UPDATE visits SET uniques = uniques + 1 WHERE day=? AND path=?", (today, path))
            db.commit()
    except Exception:
        pass


# --- PUBLIC display counter (marketing figure, NOT real traffic) ---
# The homepage shows a visitor number, but it is a DISPLAY figure computed
# purely from the calendar — it never reads the real visits table and the
# real admin stats never include it. Formula: BASE + one deterministic
# daily increment per day since launch (2026-12-07, when the site went
# live), each day's increment varied ±20% by a hash of that date so the
# number does not grow by an identical amount every day. Because the value
# is a sum over past days, it only ever grows. Configured by environment
# (UB_PUBLIC_VISITS_BASE / UB_PUBLIC_VISITS_DAILY, both placeholders Essam
# still has to confirm); BASE 0 hides the public counter entirely.
PUBLIC_VISITS_LAUNCH = date(2026, 12, 7)


def _public_daily_increment(day, daily):
    """One day's deterministic increment: daily ±20%, seeded by the date."""
    seed = int(hashlib.sha256(day.isoformat().encode()).hexdigest()[:8], 16)
    factor = 0.80 + (seed % 41) / 100.0  # 0.80 .. 1.20
    return round(daily * factor)


def public_visits_for(day, base, daily):
    """Display-figure visitor count for a given date (pure function, so
    tests can check exact values). Returns None when BASE is 0 (hidden)."""
    if base == 0:
        return None
    total = base
    # Increments start the day AFTER launch: on launch day itself the
    # figure is exactly BASE (DAYS_SINCE_LAUNCH == 0).
    cursor = PUBLIC_VISITS_LAUNCH + timedelta(days=1)
    while cursor <= day:
        total += _public_daily_increment(cursor, daily)
        cursor += timedelta(days=1)
    return total


def public_visits():
    """Display-figure visitor count for today, from the environment."""
    try:
        base = int(os.getenv("UB_PUBLIC_VISITS_BASE", "10000"))
    except ValueError:
        base = 10000
    try:
        daily = int(os.getenv("UB_PUBLIC_VISITS_DAILY", "150"))
    except ValueError:
        daily = 150
    return public_visits_for(date.today(), base, daily)


# ---------------------------------------------------------------- assistant
def normalize(text):
    text = (text or "").lower()
    text = re.sub(r"[ً-ٰٟ]", "", text)
    text = re.sub(r"[إأآ]", "ا", text).replace("ة", "ه").replace("ى", "ي")
    text = text.replace("ؤ", "و").replace("ئ", "ي")
    return re.sub(r"\s+", " ", text).strip()

COUNTRIES = CATALOG.get("countries", [])
COUNTRY_ALIASES = {"امريكا": "usa", "الولايات المتحده": "usa", "بريطانيا": "uk", "انجلترا": "uk",
                   "المملكه المتحده": "uk", "روسيا البيضاء": "belarus", "بيلاروسيا": "belarus"}
COUNTRY_INDEX = []
for country in COUNTRIES:
    keys = {normalize(country["name"]), country["id"]}
    en_name = (country.get("en") or {}).get("name")
    if en_name:
        keys.add(en_name.lower())
    COUNTRY_INDEX.append((keys, country))
for alias, cid in COUNTRY_ALIASES.items():
    match = next((c for c in COUNTRIES if c["id"] == cid), None)
    if match:
        COUNTRY_INDEX.append(({normalize(alias)}, match))
WORLD_INDEX = []
for entry in WORLD:
    keys = {normalize(entry["name"])}
    en_name = (entry.get("en") or {}).get("name")
    if en_name:
        keys.add(en_name.lower())
    WORLD_INDEX.append((keys, entry))
# Every known country key (Arabic/English name, id, alias): a university
# name token equal to one of these is a country word, not a university
# word — see find_university.
_COUNTRY_KEYS = {key for keys, _country in COUNTRY_INDEX for key in keys}

def L(entity, key, lang):
    """Localized stored field: the English mirror (entity['en'][key]) when
    lang is 'en' and a translation exists, otherwise the Arabic value."""
    if lang == "en" and isinstance(entity, dict):
        mirror = entity.get("en")
        if isinstance(mirror, dict) and mirror.get(key) is not None:
            return mirror[key]
    return entity.get(key) if isinstance(entity, dict) else None

def _key_in_question(q, key):
    """A country key matches only as a whole word/phrase, not as a
    substring of a longer word: "روسيا" must not match inside
    "بيلاروسيا", "uk" must not match inside "ukraine", and "it" must
    not match inside "without". Boundaries are Unicode word boundaries,
    so Arabic punctuation such as ؟ is a separator, not a word
    character. A single Arabic clitic letter (ب/ل/و/ف/ك) directly
    before the key is allowed, so "بإيطاليا" still matches Italy."""
    return re.search(r"(?:(?<!\w)|(?<=[بلوفك]))" + re.escape(key) + r"(?!\w)", q) is not None


def find_catalog_country(q):
    for keys, country in COUNTRY_INDEX:
        if any(key and _key_in_question(q, key) for key in keys):
            return country
    return None

def find_world_country(q):
    for keys, entry in WORLD_INDEX:
        if any(key and _key_in_question(q, key) for key in keys):
            return entry
    return None

def find_university(q):
    """Match a university named in the question. Exact full names win
    immediately. A parenthetical Latin name (e.g. "UM") matches only as a
    whole word and only when at least 3 letters long — a raw substring
    check used to let "UM" match inside "documents" and hijack Italy
    questions to the University of Malaya. Loose name tokens match whole
    words only, never a token that is itself a country name (a question
    naming a country belongs to the country branch), and the
    best-scoring candidate wins instead of the first in catalog order."""
    stop = {"جامعه", "في", "ال", "كليه", "معهد", "اكاديميه", "جامعات"}
    en_stop = {"university", "of", "the", "for", "and", "in", "at"}
    for country in COUNTRIES:
        for university in country.get("universities", []):
            name = normalize(university["name"])
            latin = normalize(re.search(r"\(([^)]+)\)", university["name"]).group(1)) if "(" in university["name"] else ""
            en_name = ((university.get("en") or {}).get("name") or "").lower()
            if (name and name in q) or (en_name and en_name in q):
                return country, university
            if latin and len(latin) >= 3 and re.search(r"(?<![0-9a-z])" + re.escape(latin) + r"(?![0-9a-z])", q):
                return country, university
    words = set(re.split(r"[^\w]+", q))
    best = None
    best_score = None
    for country in COUNTRIES:
        for university in country.get("universities", []):
            name = normalize(university["name"])
            en_name = ((university.get("en") or {}).get("name") or "").lower()
            arabic = re.sub(r"\([^)]*\)", "", name)
            tokens = [t for t in re.split(r"[\s\-]+", arabic) if len(t) >= 4 and t not in stop]
            tokens += [t for t in re.split(r"[\s\-]+", en_name) if len(t) >= 4 and t not in en_stop]
            hits = [t for t in tokens if t in words and t not in _COUNTRY_KEYS]
            if hits:
                score = (len(hits), max(len(t) for t in hits))
                if best_score is None or score > best_score:
                    best = (country, university)
                    best_score = score
    return best if best else (None, None)

def has(q, *words):
    return any(word in q for word in words)

def bullets(lines, limit=None):
    lines = [line for line in lines if line]
    if limit:
        lines = lines[:limit]
    return "\n".join("• " + line for line in lines)

def catalog_country_reply(country, q, lang="ar"):
    en = lang == "en"
    name = L(country, "name", lang) or country["name"]
    follow = ([f"What documents do I need for {name}?", f"When are the application periods in {name}?",
               f"What are the language requirements in {name}?"] if en else
              [f"إيه أوراق التقديم على {name}؟", f"إمتى فترات التقديم في {name}؟", f"إيه متطلبات اللغة في {name}؟"])
    if has(q, "توثيق", "تصديق", "ابوستيل") or (en and has(q, "auth", "apostille", "legaliz", "attest", "notariz")):
        return ((f"Authentication of study documents for {name}:\n{L(country, 'authInfo', lang)}") if en else
                f"توثيق أوراق الدراسة في {name}:\n{country.get('authInfo', '')}"), follow
    if has(q, "معادل", "قيمه", "dov", "cimea", "شيميا", "اعتراف") or (en and has(q, "equivalen", "recogni", "comparability", "verification", "declaration of value")):
        body = L(country, "equivalenceInfo", lang) or ""
        return ((f"Degree recognition in {name} ({L(country, 'equivalenceBody', lang) or ''}):\n{body}") if en else
                f"معادلة الشهادات في {name} ({country.get('equivalenceBody', '')}):\n{body}"), follow
    if has(q, "ترجم") or (en and has(q, "translat")):
        return ((f"Certified translation for {name}:\n{L(country, 'translationInfo', lang)}") if en else
                f"الترجمة المعتمدة لـ{name}:\n{country.get('translationInfo', '')}"), follow
    if has(q, "تاشيره", "فيزا", "اقامه") or (en and has(q, "visa", "residence", "permit")):
        return ((f"Visa and residence documents for {name}:\n{bullets(L(country, 'visaDocs', lang) or [])}") if en else
                f"أوراق التأشيرة والإقامة في {name}:\n{bullets(country.get('visaDocs', []))}"), follow
    if has(q, "اوراق", "مستندات", "متطلبات", "شروط التقديم") or (en and has(q, "document", "requirement", "paperwork", "what do i need", "needed")):
        parts = [(f"Documents to prepare for {name}:") if en else f"أوراق تجهيز ملف {name}:",
                 bullets(L(country, "prepDocs", lang) or [])]
        for stage in L(country, "stageDocs", lang) or []:
            parts.append(((f"Documents for {L(stage, 'stage', lang)}:\n{bullets(L(stage, 'docs', lang) or [])}") if en else
                          f"أوراق {stage.get('stage', '')}:\n{bullets(stage.get('docs', []))}"))
        return "\n".join(parts), follow
    if has(q, "مواعيد", "فترات", "امتى", "يقفل", "اخر معاد", "تقديم امتى") or (en and has(q, "deadline", "when", "period", "call", "apply", "open", "close", "date")):
        parts = [(f"Application periods in {name}:") if en else f"فترات التقديم في {name}:"]
        for period in L(country, "applicationPeriods", lang) or []:
            parts.append(f"• {L(period, 'stage', lang)}: {L(period, 'window', lang)}" +
                         (f" — {L(period, 'note', lang)}" if L(period, 'note', lang) else ""))
        return "\n".join(parts), follow
    if has(q, "لغه", "moi", "ايلتس", "ielts", "toefl", "توفل") or (en and has(q, "language", "ielts", "toefl", "moi", "english test")):
        return ((f"Language requirements in {name}:\n{L(country, 'languageRule', lang)}") if en else
                f"متطلبات اللغة في {name}:\n{country.get('languageRule', '')}"), follow
    if has(q, "تحضيري") or (en and has(q, "foundation", "preparatory", "prep year")):
        prep = L(country, "prepYear", lang)
        if isinstance(prep, dict):
            lines = []
            if L(prep, "name", lang):
                lines.append(L(prep, "name", lang))
            if L(prep, "duration", lang):
                lines.append(("Duration: " if en else "المدة: ") + L(prep, "duration", lang))
            if L(prep, "mandatory", lang):
                lines.append(("Mandatory: " if en else "إلزامية: ") + L(prep, "mandatory", lang))
            if L(prep, "purpose", lang):
                lines.append(L(prep, "purpose", lang))
            text = "\n".join(lines)
            return ((f"Foundation year in {name}:\n{text}") if en else
                    f"السنة التحضيرية في {name}:\n{text}"), follow
        if prep:
            return ((f"Foundation year in {name}:\n{prep}") if en else
                    f"السنة التحضيرية في {name}:\n{prep}"), follow
        return ((f"There is no known mandatory foundation year in {name} in the platform data — the team will confirm the situation for your programme.") if en else
                f"لا توجد سنة تحضيرية إلزامية معروفة في {name} ضمن بيانات المنصة — الفريق بيأكد لك الوضع لبرنامجك."), follow
    if (has(q, "وافد", "اجانب", "اجنبي") or (en and has(q, "international student", "foreign student"))) and country.get("foreignStudents"):
        foreign = L(country, "foreignStudents", lang) or country["foreignStudents"]
        if en:
            parts = [foreign.get("intro", ""), "Requirements:", bullets(foreign.get("requirements", [])),
                     "Documents:", bullets(foreign.get("documents", []))]
        else:
            foreign_ar = country["foreignStudents"]
            parts = [foreign_ar.get("intro", ""), "الشروط:", bullets(foreign_ar.get("requirements", [])),
                     "الأوراق:", bullets(foreign_ar.get("documents", []))]
        return "\n".join(part for part in parts if part), follow
    universities = country.get("universities", [])
    if en:
        sample = [f"{L(u, 'name', lang) or u['name']} — {L(u, 'city', lang) or u.get('city', '')} ({L(u, 'kind', lang) or u.get('kind', '')}) — Tuition: {L(u, 'tuition', lang) or u.get('tuition', '')}" for u in universities[:6]]
        parts = [f"Studying in {name} {country.get('flag', '')}",
                 "Key advantages:", bullets(L(country, "advantages", lang) or [], 3),
                 f"Language of study: {L(country, 'language', lang) or ''}",
                 "Example universities:", bullets(sample),
                 f"Available majors include: {', '.join(L(country, 'majors', lang) or [])[:10]}"]
    else:
        sample = [f"{u['name']} — {u.get('city', '')} ({u.get('kind', '')}) — رسوم دراسية: {u.get('tuition', '')}" for u in universities[:6]]
        parts = [f"الدراسة في {name} {country.get('flag', '')}",
                 "أهم المزايا:", bullets(country.get("advantages", []), 3),
                 f"لغة الدراسة: {country.get('language', '')}",
                 "أمثلة جامعات:", bullets(sample),
                 f"والتخصصات المتاحة تشمل: {'، '.join(country.get('majors', [])[:10])}"]
    return "\n".join(part for part in parts if part), follow

def world_country_reply(entry, q, lang="ar"):
    en = lang == "en"
    name = L(entry, "name", lang) or entry["name"]
    follow = ([f"How is document authentication done for studying in {name}?", f"What is degree recognition in {name}?",
               f"What are the certified translation requirements for studying in {name}?"] if en else
              [f"إزاي بيتعمل توثيق أوراقي للدراسة في {name}؟", f"إيه معادلة الشهادات في {name}؟",
               f"إيه متطلبات الترجمة المعتمدة للدراسة في {name}؟"])
    intro = ((f"{name} is not yet in the platform's country and university catalog, so this information is general and based on the country's known official systems, and the UniBridge team confirms it against official sources before any step:") if en else
             f"{name} مش مضافة لسه في كتالوج دول وجامعات المنصة، فالمعلومات دي عامة وموثقة من الأنظمة الرسمية المعروفة للدولة، وفريق يوني بريدج بيأكدها من المصادر الرسمية قبل أي خطوة:")
    if (has(q, "توثيق", "تصديق", "ابوستيل") or (en and has(q, "auth", "apostille", "legaliz", "attest"))) and entry.get("auth"):
        return f"{intro}\n• {('Authentication' if en else 'التوثيقات')}: {L(entry, 'auth', lang)}", follow
    if (has(q, "معادل", "قيمه", "اعتراف") or (en and has(q, "equivalen", "recogni"))) and entry.get("equivalence"):
        return f"{intro}\n• {('Recognition' if en else 'المعادلات')}: {L(entry, 'equivalence', lang)}", follow
    if (has(q, "ترجم") or (en and has(q, "translat"))) and entry.get("translation"):
        return f"{intro}\n• {('Certified translation' if en else 'الترجمة المعتمدة')}: {L(entry, 'translation', lang)}", follow
    parts = [intro]
    if entry.get("study"):
        parts.append("• " + (("Study: " if en else "الدراسة: ") + (L(entry, "study", lang) or "")))
    for key, label in ((("auth", "Authentication"), ("equivalence", "Recognition"), ("translation", "Certified translation")) if en else
                       (("auth", "التوثيقات"), ("equivalence", "المعادلات"), ("translation", "الترجمة المعتمدة"))):
        if entry.get(key):
            parts.append(f"• {label}: {L(entry, key, lang)}")
    return "\n".join(parts), follow

def prices_reply(lang="ar"):
    services = db_all("SELECT * FROM services ORDER BY sort, name")
    languages = db_all("SELECT * FROM translation_prices ORDER BY sort, name")
    if lang == "en":
        lines = ["UniBridge service prices (in Egyptian pounds):"]
        for service in services:
            name = SERVICE_EN.get(service["id"], (service["name"], ""))[0]
            if service["mode"] == "quote":
                label = "Per quote"
            else:
                label = ("From " if service["mode"] == "from" else "") + f"{service['price']} EGP"
            lines.append(f"• {name}: {label}")
        lines.append("Certified translation prices per page:")
        for language in languages:
            lines.append(f"• {TRANS_LANG_EN.get(language['id'], language['name'])}: {language['price_per_page']} EGP")
        lines.append("Shipping is a flat 150 EGP anywhere. Request the service from the request page and the total is calculated automatically.")
        return "\n".join(lines)
    lines = ["أسعار خدمات يوني بريدج (بالجنيه المصري):"]
    for service in services:
        if service["mode"] == "quote":
            label = "حسب عرض السعر"
        else:
            label = ("يبدأ من " if service["mode"] == "from" else "") + f"{service['price']} جنيه"
        lines.append(f"• {service['name']}: {label}")
    lines.append("أسعار الترجمة المعتمدة للصفحة الواحدة:")
    for language in languages:
        lines.append(f"• {language['name']}: {language['price_per_page']} جنيه")
    lines.append("الشحن ثابت 150 جنيه لأي مكان. اطلب الخدمة من صفحة طلب الخدمة وهيتحسب الإجمالي تلقائيًا.")
    return "\n".join(lines)

def guided_fallback(question, lang="ar"):
    q = normalize(question)
    if lang == "en":
        if has(q, "continue", "free"):
            return "Let's continue here for free. Send the name of the country, university or major you have in mind, and we'll arrange the steps and documents together.", False
        return ("Let's start with your goal. Are you thinking Bachelor's, Master's or PhD? Write the major or country you have in mind, "
                "and if you have a rough budget, write it so we can start comparing. You can ask me about any country in the world: studying, authentication, recognition and certified translation."), False
    if has(q, "نكمل", "مجان"):
        return "نكمّل هنا مجانًا. ابعت اسم الدولة أو الجامعة أو التخصص اللي في بالك، ونرتّب الخطوات والأوراق مع بعض.", False
    return ("خلّينا نحدد هدفك الأول. بتفكر في بكالوريوس ولا ماجستير ولا دكتوراه؟ واكتب التخصص أو البلد اللي في بالك، "
            "ولو عندك ميزانية تقريبية اكتبها عشان نبدأ المقارنة. وتقدر تسألني عن أي دولة في العالم: الدراسة والتوثيقات والمعادلات والترجمة المعتمدة."), False

def knowledge_reply(question, lang="ar"):
    en = lang == "en"
    q = normalize(question)
    if (has(q, "اسعار", "سعر", "تكلف", "بكام") or (en and has(q, "price", "cost", "how much", "fee"))) and not find_catalog_country(q) and not find_world_country(q):
        return prices_reply(lang), "knowledge", True, (["What documents do I need for Italy?", "Which countries accept students without a language certificate?"] if en else
                                                        ["إيه أوراق التقديم على إيطاليا؟", "إيه الدول اللي بتقبل من غير شهادة لغة؟"])
    if has(q, "من غير شهاده لغه", "بدون شهاده لغه", "من غير لغه", "بدون لغه") or (en and has(q, "without language", "without a language", "no language certificate", "without a language certificate", "without ielts", "no ielts")):
        names = [L(c, "name", lang) or c["name"] for c in COUNTRIES if c.get("noLangCert")]
        return (((f"Countries in the platform catalog that accept students without an official language certificate (or with an MOI letter): " + ", ".join(names) +
                ". Write the name of any country and I'll show you its exact language rule.")) if en else
                ("الدول اللي في كتالوج المنصة وبتقبل من غير شهادة لغة رسمية (أو بإفادة MOI): " + "، ".join(names) +
                ". اكتب اسم أي دولة وأعرض لك تفاصيل قاعدة اللغة عندها بالظبط.")), "knowledge", False, []
    country, university = find_university(q)
    if university:
        u = university
        parts = [f"{L(u, 'name', lang) or u['name']} — {L(u, 'city', lang) or u.get('city', '')}، {L(country, 'name', lang) or country['name']} ({L(u, 'kind', lang) or u.get('kind', '')})",
                 (f"Tuition: {L(u, 'tuition', lang) or u.get('tuition', '')}" if en else f"الرسوم الدراسية: {u.get('tuition', '')}"),
                 (f"Application fee: {L(u, 'applicationFee', lang) or u.get('applicationFee', '')}" if en else f"رسوم التقديم: {u.get('applicationFee', '')}"),
                 (f"Language of study: {', '.join(L(u, 'studyLanguages', lang) or u.get('studyLanguages', []))} — {L(u, 'language', lang) or u.get('language', '')}" if en else
                  f"لغة الدراسة: {', '.join(u.get('studyLanguages', []))} — {u.get('language', '')}"),
                 (f"MOI letter: {'usually accepted' if u.get('moiAccepted') else 'usually not enough — an official language certificate is required'}" if en else
                  f"إفادة MOI: {'مقبولة غالبًا' if u.get('moiAccepted') else 'غير كافية غالبًا — شهادة لغة رسمية مطلوبة'}"),
                 (("Programs: " if en else "التخصصات: ") + (", " if en else "، ").join((L(u, "programs", lang) or u.get("programs", []))[:14])),
                 ("Requirements:" if en else "المطلوب للتقديم:"),
                 bullets(L(u, "requirements", lang) or u.get("requirements", []))]
        for window in L(u, "programWindows", lang) or u.get("programWindows", []):
            parts.append((f"• Application period for {L(window, 'program', lang)} ({L(window, 'stage', lang)}): {L(window, 'window', lang)}" if en else
                          f"• فترة تقديم {window.get('program', '')} ({window.get('stage', '')}): {window.get('window', '')}"))
        return "\n".join(part for part in parts if part), "knowledge", False, \
            ([f"When are the application periods in {L(country, 'name', lang) or country['name']}?", f"What documents do I need for {L(country, 'name', lang) or country['name']}?"] if en else
             [f"إمتى فترات التقديم في {country['name']}؟", f"إيه أوراق التقديم على {country['name']}؟"])
    country = find_catalog_country(q)
    if country:
        # Major within a country: list matching universities.
        major_hits = [u for u in country.get("universities", [])
                      if any(normalize(p) in q or q.find(normalize(p)[:12]) >= 0 for p in u.get("programs", []) if len(normalize(p)) >= 4)]
        if not major_hits and en:
            major_hits = [u for u in country.get("universities", [])
                          if any((p or "").lower() in q or q.find((p or "").lower()[:12]) >= 0
                                 for p in (L(u, "programs", lang) or []) if len(p or "") >= 4)]
        if major_hits and (has(q, "جامع", "متاح", "ابحث", "عايز ادرس", "دراسه") or (en and has(q, "universit", "available", "search", "study", "want"))):
            if en:
                lines = [f"Universities in {L(country, 'name', lang) or country['name']} offering the requested major:"]
                lines += [f"• {L(u, 'name', lang) or u['name']} ({L(u, 'kind', lang) or u.get('kind', '')}) — {L(u, 'tuition', lang) or u.get('tuition', '')}" for u in major_hits[:10]]
            else:
                lines = [f"جامعات في {country['name']} بتقدم التخصص المطلوب:"]
                lines += [f"• {u['name']} ({u.get('kind', '')}) — {u.get('tuition', '')}" for u in major_hits[:10]]
            return "\n".join(lines), "knowledge", False, []
        reply, follow = catalog_country_reply(country, q, lang)
        return reply, "knowledge", False, follow
    entry = find_world_country(q)
    if entry:
        reply, follow = world_country_reply(entry, q, lang)
        return reply, "knowledge", True, follow
    return None

def assistant_instructions(lang="ar"):
    return (
        "You are UniBridge's university admissions assistant. Help the student for free in clear English. "
        "Ask for missing information one step at a time. Help compare local and international universities and arrange documents. "
        "Do not invent university fees, requirements, links or deadlines and do not include HTML. "
        "Do not ask for identity documents or contact details. Suggest a human consultation only when there is a real difficulty and after giving a free step. "
        "Output JSON only with the key reply as clear text and the key offer as a boolean."
        if lang == "en" else
        "أنت مساعد القبول الجامعي ليوني بريدج. ساعد الطالب مجانًا باللهجة المصرية الواضحة. "
        "اسأل عن البيانات الناقصة خطوة واحدة في كل رد. ساعد في مقارنة الجامعات المحلية والدولية وترتيب المستندات. "
        "لا تخترع رسوم الجامعات أو شروطها أو روابطها أو المواعيد ولا تضمّن HTML. "
        "لا تطلب وثائق هوية أو بيانات اتصال. اقترح استشارة بشرية فقط عند صعوبة حقيقية وبعد تقديم خطوة مجانية. "
        "أخرج JSON فقط بالمفتاح reply بنص واضح والمفتاح offer بقيمة منطقية."
    )


# Gemini models that answer for new free API keys. Since 18 Sep 2026 Google
# limits the 2.x models (gemini-2.5-flash, gemini-2.0-flash, ...) to projects
# that used them before: a new key gets HTTP 404 "no longer available to new
# users" on generateContent even though models.list still shows them. The
# current 3.x models answer for new keys; gemini-flash-lite-latest is a
# moving alias (currently gemini-3.5-flash-lite) kept as a last resort.
GEMINI_DEFAULT_MODELS = ("gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash")
GEMINI_FALLBACK_ALIAS = "gemini-flash-lite-latest"
# Retry budget per user question. The free host reaches Google through a slow
# proxy (live: generateContent timed out at 10s), so each call gets 30s; the
# total is capped at 3 attempts so a user never waits ~2 minutes for a reply.
# The frontend has no fetch timeout, and the server is threaded, so a long
# Gemini wait blocks only that one chat request.
GEMINI_ATTEMPT_TIMEOUT = 30
GEMINI_MAX_ATTEMPTS = 3
GEMINI_MAX_OUTPUT_TOKENS = 400
# Total wall-clock budget for the AI phase of one assistant call (all
# Gemini attempts + Groq + the OpenAI fallback). The free host's proxy cuts long
# requests, so a question must always come back with a reply (guided in
# the worst case) instead of the frontend's send failing after a ~90s
# Gemini chain plus an 18s OpenAI call.
ASSISTANT_AI_BUDGET = 45


def _gemini_log(message):
    """Server-side diagnostics for the Gemini path. The API key is never
    written here (error bodies are scrubbed of it before logging)."""
    try:
        print(f"[gemini] {message}", file=sys.stderr, flush=True)
    except Exception:
        pass


def _gemini_attempts():
    """Ordered (model, api_version) pairs to try. A GEMINI_MODEL override is
    tried first (v1beta then v1); then the current models that work for new
    free keys. The lite model comes second — it is the lightest/fastest, so
    under overload (503) or a slow proxy (timeout) it is the best next try;
    the v1 version fallback and the moving lite alias come last."""
    attempts = []
    env_model = (os.getenv("GEMINI_MODEL") or "").strip()
    if env_model:
        attempts += [(env_model, "v1beta"), (env_model, "v1")]
    attempts += [("gemini-3.5-flash", "v1beta"),
                 ("gemini-3.5-flash-lite", "v1beta"),
                 ("gemini-3.8-flash", "v1beta"),
                 ("gemini-3.5-flash", "v1"),
                 (GEMINI_FALLBACK_ALIAS, "v1beta")]
    seen = set()
    unique = []
    for pair in attempts:
        if pair not in seen:
            seen.add(pair)
            unique.append(pair)
    return unique


# Browsers and CDNs (notably Cloudflare) reject the default urllib
# user-agent ("Python-urllib/3.x"): Groq answered such calls with HTTP 403
# error code 1010 ("banned based on your browser's signature"), and Gemini
# answered with a non-JSON error page. Every provider call therefore carries
# a normal browser user-agent plus an explicit JSON accept header.
AI_HTTP_HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "application/json",
}


# Outcomes a single attempt can return to the retry loop.
_GEMINI_NEXT = "next"   # try the next candidate in the chain
_GEMINI_LITE = "lite"   # quota hit: try one lite candidate, then stop
_GEMINI_STOP = "stop"   # stop the chain (auth/request/network/payload error)


def _gemini_attempt(key, model, version, data, timeout=GEMINI_ATTEMPT_TIMEOUT):
    """One generateContent call. Returns (payload_or_None, outcome).
    The chain advances on transient failures — 404 (model not served for
    this key/version), any 5xx (the model is overloaded/unavailable) and a
    timeout (the free proxy is slow). A 429 tries one lite model then stops.
    Auth/request errors (400/403), network errors and unusable payloads stop
    the chain at once so the caller falls through to the next provider."""
    url = (f"https://generativelanguage.googleapis.com/{version}/models/"
           f"{quote(model, safe='')}:generateContent")
    req = Request(url, data=json.dumps(data).encode(),
                  headers={**AI_HTTP_HEADERS, "x-goog-api-key": key, "Content-Type": "application/json"})
    raw = b""
    try:
        with urlopen(req, timeout=timeout) as response:
            raw = response.read()
        result = json.loads(raw.decode("utf-8", "replace"))
    except HTTPError as err:
        detail = ""
        try:
            detail = err.read().decode("utf-8", "replace")[:300].replace(key, "[key]")
        except Exception:
            pass
        _gemini_log(f"generateContent failed: model={model} version={version} status={err.code} detail={detail}")
        if err.code == 404 or 500 <= err.code < 600:
            return None, _GEMINI_NEXT
        if err.code == 429:
            return None, _GEMINI_LITE
        return None, _GEMINI_STOP
    except TimeoutError as err:
        _gemini_log(f"generateContent failed: model={model} version={version} error={type(err).__name__}")
        return None, _GEMINI_NEXT
    except URLError as err:
        _gemini_log(f"generateContent failed: model={model} version={version} error={type(err).__name__}")
        return None, _GEMINI_STOP
    except ValueError as err:
        # HTTP 200 with a non-JSON body (e.g. a proxy error page): not a
        # retryable model failure — log a short scrubbed preview of the body
        # so the cause is visible, then stop this chain at once.
        preview = raw.decode("utf-8", "replace")[:200].replace(key, "[key]")
        _gemini_log(f"generateContent bad payload: model={model} version={version} error={type(err).__name__} preview={preview}")
        return None, _GEMINI_STOP
    try:
        parts = (((result.get("candidates") or [{}])[0].get("content") or {}).get("parts") or [])
        output = "".join(part.get("text", "") for part in parts if isinstance(part, dict))
        output = output.strip()
        if output.startswith("```"):
            output = output.strip("`").strip()
            if output.lower().startswith("json"):
                output = output[4:].strip()
        parsed = json.loads(output)
        if isinstance(parsed.get("reply"), str) and parsed["reply"].strip():
            return {"reply": parsed["reply"][:4000], "offer": parsed.get("offer") is True, "mode": "gemini", "followUps": []}, _GEMINI_STOP
        _gemini_log(f"generateContent bad payload: model={model} version={version} (no usable reply)")
    except (ValueError, KeyError, TypeError, AttributeError, IndexError) as err:
        _gemini_log(f"generateContent bad payload: model={model} version={version} error={type(err).__name__}")
    return None, _GEMINI_STOP


def gemini_reply(question, history, lang="ar", deadline=None):
    """Free Gemini path (GEMINI_API_KEY). Returns the assistant payload or
    None on any failure so the caller falls through to the next provider,
    never to an error page. Tries the model/version chain in order, at most
    GEMINI_MAX_ATTEMPTS calls in total: transient failures (404, 5xx,
    timeout) advance to the next candidate, a 429 gets one lite attempt and
    then stops, and auth/request/network/payload failures stop at once.
    Every failure is logged to the server log (status, model, version —
    never the key). No single call may run past `deadline` (when given):
    each attempt's timeout is the smaller of GEMINI_ATTEMPT_TIMEOUT and
    the time left, so the whole phase stays inside the assistant's
    total AI budget."""
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        return None
    contents = []
    for item in (history or []) + [{"role": "user", "content": question}]:
        role = "model" if item.get("role") == "assistant" else "user"
        text = (item.get("content") or "").strip()
        if not text:
            continue
        if contents and contents[-1]["role"] == role:
            contents[-1]["parts"].append({"text": text})
        else:
            contents.append({"role": role, "parts": [{"text": text}]})
    while contents and contents[0]["role"] != "user":
        contents.pop(0)
    if not contents:
        return None
    data = {"systemInstruction": {"parts": [{"text": assistant_instructions(lang)}]},
            "contents": contents,
            "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": GEMINI_MAX_OUTPUT_TOKENS}}
    chain = _gemini_attempts()
    tried = set()
    tries = 0
    for model, version in chain:
        if tries >= GEMINI_MAX_ATTEMPTS:
            break
        if deadline is not None:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            timeout = min(GEMINI_ATTEMPT_TIMEOUT, remaining)
        else:
            timeout = GEMINI_ATTEMPT_TIMEOUT
        payload, outcome = _gemini_attempt(key, model, version, data, timeout=timeout)
        tried.add((model, version))
        tries += 1
        if payload:
            return payload
        if outcome == _GEMINI_STOP:
            break
        if outcome == _GEMINI_LITE:
            lite = next(((m, v) for (m, v) in chain if "lite" in m and (m, v) not in tried), None)
            if lite is None or tries >= GEMINI_MAX_ATTEMPTS:
                break
            if deadline is not None:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    break
                lite_timeout = min(GEMINI_ATTEMPT_TIMEOUT, remaining)
            else:
                lite_timeout = GEMINI_ATTEMPT_TIMEOUT
            payload, _ = _gemini_attempt(key, lite[0], lite[1], data, timeout=lite_timeout)
            tried.add(lite)
            tries += 1
            if payload:
                return payload
            break
    return None


# Free Groq path (GROQ_API_KEY), fallback after Gemini. Groq's free tier is
# fast and answers when Google's free models are overloaded (live: 503
# "high demand" on gemini-3.5-flash and -lite). It uses the OpenAI-compatible
# chat completions endpoint, so the request shape mirrors the OpenAI path.
# NOTE: Groq shut llama-3.3-70b-versatile down for free/developer-tier
# accounts on 2026-08-16 (announced 2026-06-17); its deprecation page names
# openai/gpt-oss-120b as the replacement, with openai/gpt-oss-20b as the
# smaller/faster alternative. The chain below tries the configured model
# first, then the smaller one, advancing only on 404 (model_not_found).
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b"
GROQ_FALLBACK_MODEL = "openai/gpt-oss-20b"
# gpt-oss models reason before answering and those reasoning tokens count
# toward the completion cap: 400 tokens starved the reply ("max completion
# tokens reached before generating a valid document"). 2000 leaves room
# for reasoning plus a full JSON reply, still well inside the free tier
# (8,000 tokens/min, 200,000/day).
GROQ_MAX_TOKENS = 2000
GROQ_ATTEMPT_TIMEOUT = 30


def _groq_log(message):
    """Server-side diagnostics for the Groq path. The API key is never
    written here (error bodies are scrubbed of it before logging)."""
    try:
        print(f"[groq] {message}", file=sys.stderr, flush=True)
    except Exception:
        pass


def groq_reply(question, history, lang="ar", deadline=None):
    """Free Groq fallback (GROQ_API_KEY), tried after Gemini and before
    OpenAI. Returns the assistant payload or None on any failure so the
    caller falls through to the next provider, never to an error page.
    Tries the configured model first, then the smaller fallback, advancing
    only on 404 (model_not_found) — a retired model must not sink the
    assistant. No single call may run past `deadline` (when given)."""
    key = os.getenv("GROQ_API_KEY")
    if not key:
        return None
    if deadline is not None and deadline - time.monotonic() <= 0:
        return None
    messages = [{"role": "system", "content": assistant_instructions(lang)}]
    for item in (history or []) + [{"role": "user", "content": question}]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        text = (item.get("content") or "").strip()
        if text:
            messages.append({"role": role, "content": text})
    if not any(msg["role"] == "user" for msg in messages):
        return None
    override = (os.getenv("GROQ_MODEL") or "").strip()
    candidates = []
    for cand in [override or GROQ_DEFAULT_MODEL, GROQ_FALLBACK_MODEL]:
        if cand and cand not in candidates:
            candidates.append(cand)
    for model in candidates:
        if deadline is not None and deadline - time.monotonic() <= 0:
            return None
        # No response_format: gpt-oss models fail JSON validation under
        # forced json_object mode ("max completion tokens reached before
        # generating a valid document"). The system prompt already asks
        # for JSON; the parser below accepts JSON or plain text.
        data = {"model": model, "messages": messages,
                "max_tokens": GROQ_MAX_TOKENS}
        if deadline is not None:
            timeout = min(GROQ_ATTEMPT_TIMEOUT, deadline - time.monotonic())
        else:
            timeout = GROQ_ATTEMPT_TIMEOUT
        req = Request(GROQ_URL, data=json.dumps(data).encode(),
                      headers={**AI_HTTP_HEADERS, "Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        raw = b""
        try:
            with urlopen(req, timeout=timeout) as response:
                raw = response.read()
            result = json.loads(raw.decode("utf-8", "replace"))
        except HTTPError as err:
            detail = ""
            try:
                detail = err.read().decode("utf-8", "replace")[:300].replace(key, "[key]")
            except Exception:
                pass
            _groq_log(f"chat completions failed: model={model} status={err.code} detail={detail}")
            if err.code == 404:
                continue
            return None
        except (TimeoutError, URLError) as err:
            _groq_log(f"chat completions failed: model={model} error={type(err).__name__}")
            return None
        except ValueError as err:
            # HTTP 200 with a body that is not JSON at all (truncated/proxied
            # reply): log a short scrubbed preview and fall through, never crash
            # the assistant call.
            preview = raw.decode("utf-8", "replace")[:200].replace(key, "[key]")
            _groq_log(f"chat completions bad payload: model={model} error={type(err).__name__} preview={preview}")
            return None
        try:
            content = (((result.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
            if content.startswith("```"):
                content = content.strip("`").strip()
                if content.lower().startswith("json"):
                    content = content[4:].strip()
            parsed = None
            try:
                parsed = json.loads(content)
            except ValueError:
                start = content.find("{")
                end = content.rfind("}")
                if start >= 0 and end > start:
                    try:
                        parsed = json.loads(content[start:end + 1])
                    except ValueError:
                        parsed = None
            if isinstance(parsed, dict) and isinstance(parsed.get("reply"), str) and parsed["reply"].strip():
                return {"reply": parsed["reply"][:4000], "offer": parsed.get("offer") is True, "mode": "groq", "followUps": []}
            if content:
                # Plain-text reply (no JSON object): use it directly.
                return {"reply": content[:4000], "offer": False, "mode": "groq", "followUps": []}
            _groq_log(f"chat completions bad payload: model={model} (no usable reply)")
        except (ValueError, KeyError, TypeError, AttributeError, IndexError) as err:
            _groq_log(f"chat completions bad payload: model={model} error={type(err).__name__}")
    return None


def assistant(question, history, lang="ar"):
    found = knowledge_reply(question, lang)
    if found:
        reply, mode, offer, follow = found
        return {"reply": reply, "offer": offer, "mode": mode, "followUps": follow}
    deadline = time.monotonic() + ASSISTANT_AI_BUDGET
    gemini = gemini_reply(question, history, lang, deadline)
    if gemini:
        return gemini
    if time.monotonic() < deadline:
        groq = groq_reply(question, history, lang, deadline)
        if groq:
            return groq
    key = os.getenv("OPENAI_API_KEY")
    if key and time.monotonic() < deadline:
        instructions = assistant_instructions(lang)
        data = {"model": os.getenv("OPENAI_MODEL", "gpt-4.1-mini"),
                "store": False, "instructions": instructions,
                "input": history + [{"role": "user", "content": question}],
                "max_output_tokens": 600, "text": {"format": {"type": "json_object"}}}
        req = Request("https://api.openai.com/v1/responses", data=json.dumps(data).encode(),
                      headers={**AI_HTTP_HEADERS, "Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        try:
            with urlopen(req, timeout=min(18, deadline - time.monotonic())) as response:
                result = json.load(response)
            output = "".join(part["text"] for item in result["output"] if item.get("type") == "message"
                             for part in item["content"] if part.get("type") == "output_text")
            parsed = json.loads(output)
            if isinstance(parsed.get("reply"), str) and parsed["reply"].strip():
                return {"reply": parsed["reply"][:4000], "offer": parsed.get("offer") is True, "mode": "ai", "followUps": []}
        except (URLError, TimeoutError, ValueError, KeyError, TypeError, AttributeError):
            pass
    reply, offer = guided_fallback(question, lang)
    # Guided mode used to return no follow-ups, leaving the user with
    # nothing to tap after the first reply — offer fixed next steps.
    follow = (["Bachelor's", "Master's", "Studying in Italy", "Scholarships"] if lang == "en"
              else ["بكالوريوس", "ماجستير", "الدراسة في إيطاليا", "المنح الدراسية"])
    return {"reply": reply, "offer": offer, "mode": "guided", "followUps": follow}

# ---------------------------------------------------------------- HTTP
class Handler(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'sha256-zycOqB7U4gVr9FiUcxXJbOWFLChGdjuZVPR4EknsLrs='; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        self.send_header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        if not self.path.startswith("/api/"):
            try:
                self.log_message('"%s %s" %s %s', self.command, urlsplit(self.path).path, code, size)
            except OSError:
                pass

    def _gzip(self, payload):
        """Gzip-compress a response body when the client accepts it and the
        payload is big enough to be worth it (catalog JSON, site.js/css)."""
        accept = self.headers.get("Accept-Encoding", "") or ""
        if "gzip" in accept and len(payload) > 1024:
            return gzip.compress(payload, 6)
        return None

    def json(self, data, code=200):
        payload = json.dumps(data, ensure_ascii=False).encode()
        gz = self._gzip(payload)
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        cookie = getattr(self, "_pending_cookie", None)
        if cookie:
            self.send_header("Set-Cookie", cookie)
            self._pending_cookie = None
        if gz is not None:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
            payload = gz
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def _cookie_secure(self):
        """Set the Secure flag when the request came over HTTPS: either the
        hosting frontend says so (X-Forwarded-Proto), or the Host is not a
        local address. Local plain-HTTP testing stays workable."""
        if (self.headers.get("X-Forwarded-Proto", "") or "").lower() == "https":
            return True
        host = (self.headers.get("Host", "") or "").split(":")[0].lower()
        return host not in ("", "localhost", "127.0.0.1", "::1")

    def _set_admin_cookie(self, token, max_age=8 * 3600):
        """Stage an HttpOnly team cookie (audit item 15). It is emitted by
        json() as a Set-Cookie header; the token value itself is never
        written to any file or log."""
        value = f"ub-admin={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}"
        if self._cookie_secure():
            value += "; Secure"
        self._pending_cookie = value

    def _clear_admin_cookie(self):
        self._set_admin_cookie("", max_age=0)

    def _set_student_cookie(self, token, max_age=STUDENT_SESSION_SECONDS):
        """Stage an HttpOnly student cookie (ub-student). Separate name and
        table from the team cookie so the two logins never clash."""
        value = f"ub-student={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}"
        if self._cookie_secure():
            value += "; Secure"
        self._pending_cookie = value

    def _clear_student_cookie(self):
        self._set_student_cookie("", max_age=0)

    def _student_cookie_token(self):
        for part in (self.headers.get("Cookie", "") or "").split(";"):
            name, _, value = part.strip().partition("=")
            if name == "ub-student":
                return value.strip()
        return ""

    def student(self):
        """The logged-in student from the ub-student cookie, or None."""
        token = self._student_cookie_token()
        if not token:
            return None
        return db_one("SELECT st.* FROM student_sessions s JOIN students st ON st.id = s.student_id "
                      "WHERE s.token=? AND s.expires>?", (token, time.time()))

    def require_student(self):
        stu = self.student()
        if stu is None:
            self.json({"error": "سجّل دخولك أولًا."}, 401)
        return stu

    def _cookie_token(self):
        for part in (self.headers.get("Cookie", "") or "").split(";"):
            name, _, value = part.strip().partition("=")
            if name == "ub-admin":
                return value.strip()
        return ""

    def _auth_token(self):
        """Session token: Authorization Bearer first (kept for
        compatibility), otherwise the HttpOnly team cookie."""
        return self.headers.get("Authorization", "").removeprefix("Bearer ") or self._cookie_token()

    def catalog(self):
        """Serve /api/catalog from the once-built payload (raw + gzipped)."""
        use_gz = "gzip" in (self.headers.get("Accept-Encoding", "") or "")
        payload = catalog_payloads()["gz" if use_gz else "raw"]
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "public, max-age=300, must-revalidate")
        if use_gz:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def body(self):
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size <= 5_800_000:
            raise Invalid("الطلب غير صالح أو حجم الملف كبير.")
        if self.headers.get_content_type() != "application/json":
            raise Invalid("نوع الطلب غير مدعوم.")
        data = json.loads(self.rfile.read(size))
        if not isinstance(data, dict):
            raise Invalid("الطلب غير صالح.")
        return data

    def member(self):
        token = self._auth_token()
        if not token:
            return None
        row = db_one("SELECT m.* FROM sessions s JOIN team_members m ON m.id = s.member_id "
                     "WHERE s.token=? AND s.expires>? AND m.active=1", (token, time.time()))
        return row

    def require_member(self):
        member = self.member()
        if member is None:
            self.json({"error": "سجّل دخول الفريق أولًا."}, 401)
        return member

    def require_admin(self):
        member = self.require_member()
        if member is not None and member["role"] != "admin":
            self.json({"error": "الصلاحية دي متاحة للمسؤولين فقط."}, 403)
            return None
        return member

    def dispatch(self):
        path = urlsplit(self.path).path
        query = parse_qs(urlsplit(self.path).query)
        method = self.command
        if not path.startswith("/api/"):
            if method != "GET":
                return self.json({"error": "طلب غير مدعوم."}, 405)
            if path == "/team":
                # The team login lives at /admin; /team is an old alias
                # that used to 404 — redirect it instead.
                self.send_response(302)
                self.send_header("Location", "/admin")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            if path.startswith("/s/"):
                # /s/site.js and /s/site.css are the same files as /site.js
                # and /site.css; the /s/ prefix exists so PythonAnywhere can
                # serve them as static files, and the app answers them too
                # as a fallback if that mapping is ever missing.
                path = "/" + path[3:]
            filename = (PUBLIC / path.lstrip("/")).resolve()
            # --- SPA routes (one route per page; order matches the header nav) ---
            # Browse: / (home), /universities, /scholarships, /closing-soon,
            #   /my-space, /news, /services
            # Tools: /assistant, /request, /track
            # Student: /account (+ /requests, /saved)
            # Team: /admin
            SPA_ROUTES = ("/", "/universities", "/scholarships", "/closing-soon",
                          "/my-space", "/news", "/services", "/contest",
                          "/assistant", "/request", "/track", "/admin",
                          "/account", "/account/requests", "/account/saved")
            if path in SPA_ROUTES:
                filename = PUBLIC / "index.html"
                # Count real page views for the team dashboard only — never
                # the team login page, and never a public counter.
                if path != "/admin":
                    _count_visit(self, path)
            if not filename.is_relative_to(PUBLIC) or not filename.is_file():
                return self.json({"error": "الصفحة غير موجودة."}, 404)
            mtime = filename.stat().st_mtime
            last_mod = email.utils.formatdate(mtime, usegmt=True)
            ims = self.headers.get("If-Modified-Since")
            if ims:
                try:
                    if int(email.utils.parsedate_to_datetime(ims).timestamp()) >= int(mtime):
                        self.send_response(304)
                        self.send_header("Cache-Control", "public, max-age=300, must-revalidate")
                        self.send_header("Last-Modified", last_mod)
                        self.end_headers()
                        return
                except (TypeError, ValueError, OverflowError):
                    pass
            data = filename.read_bytes()
            mime = mimetypes.guess_type(filename)[0] or "application/octet-stream"
            self.send_response(200)
            self.send_header("Content-Type", mime + ("; charset=utf-8" if mime.startswith("text/") else ""))
            # Cache tiers: university photos never change under the same
            # slug (a year, immutable); other assets a week (logo/hero can
            # be replaced on redeploy); the app shell + HTML revalidate
            # quickly so updates reach visitors.
            if path.startswith("/assets/unis/"):
                cache = "public, max-age=31536000, immutable"
            elif path.startswith("/assets/"):
                cache = "public, max-age=604800"
            else:
                cache = "public, max-age=300, must-revalidate"
            self.send_header("Cache-Control", cache)
            self.send_header("Last-Modified", last_mod)
            if mime.startswith("text/") or mime in ("application/javascript", "application/json", "image/svg+xml"):
                gz = self._gzip(data)
                if gz is not None:
                    self.send_header("Content-Encoding", "gzip")
                    self.send_header("Vary", "Accept-Encoding")
                    data = gz
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if path == "/api/integrations" and method == "GET":
            return self.json(EXTERNAL_FEATURES)
        if path == "/api/public-visits" and method == "GET":
            # Public DISPLAY figure (marketing number, computed from the
            # calendar) — never the real traffic counts, which live only
            # in /api/admin/visits.
            return self.json({"visits": public_visits()})
        if path == "/api/services" and method == "GET":
            return self.json({"services": db_all("SELECT * FROM services ORDER BY sort, name"),
                              "translationPrices": db_all("SELECT * FROM translation_prices ORDER BY sort, name")})
        if path == "/api/catalog" and method == "GET":
            return self.catalog()
        if path == "/api/news" and method == "GET":
            return self.json({"items": NEWS.get("items", []), "updatedAt": NEWS.get("updatedAt")})
        if path == "/api/scholarships" and method == "GET":
            return self.json({"items": SCHOLARSHIPS.get("items", []), "updatedAt": SCHOLARSHIPS.get("updatedAt")})
        if path == "/api/assistant" and method == "POST":
            body = self.body()
            question = field(body, "question", 800)
            history = body.get("history", [])
            if not isinstance(history, list) or len(history) > 10:
                raise Invalid("المحادثة طويلة أو غير صالحة.")
            history = [{"role": item["role"], "content": field(item, "content", 4000)}
                       for item in history if isinstance(item, dict) and item.get("role") in ("user", "assistant")]
            lang = body.get("lang") if isinstance(body.get("lang"), str) else "ar"
            if lang not in ("ar", "en"):
                lang = "ar"
            return self.json(assistant(question, history, lang))
        if path == "/api/requests" and method == "POST":
            return self.create_request()
        if path == "/api/contest" and method == "POST":
            return self.create_contest_entry()
        tracking = re.fullmatch(r"/api/track/([\w-]{24})(/documents)?", path, re.ASCII)
        if tracking:
            return self.track(tracking)
        if path == "/api/admin/login" and method == "POST":
            return self.login()
        if path.startswith("/api/student/"):
            return self.student_api(path, method)
        if path.startswith("/api/admin/"):
            return self.admin(path, method, query)
        return self.json({"error": "تعذر العثور على الطلب. راجع الرابط أو كود المتابعة."}, 404)

    def _submit_allowed(self, kind, phone):
        """Daily submission cap (audit item 7). Counts the submission and
        returns True, or False when the daily cap is reached (10 requests /
        5 contest entries per client per day)."""
        ip = _client_ip(self)
        key = f"submit:{kind}:{ip}" if ip else f"submit:{kind}:phone:{phone}"
        today = date.today().isoformat()
        limit = SUBMIT_LIMITS[kind]
        with _SUBMIT_LIMITS_LOCK:
            state = _SUBMIT_LIMITS.get(key)
            if not state or state["day"] != today:
                state = {"day": today, "count": 0}
                _SUBMIT_LIMITS[key] = state
            if state["count"] >= limit:
                return False
            state["count"] += 1
            return True

    def create_request(self):
        body = self.body()
        submission_key = field(body, "submission_key", 40, False)
        if submission_key and not re.fullmatch(r"[a-f0-9-]{36}", submission_key):
            raise Invalid("تعذر تأكيد الطلب. ارجع للمراجعة وحاول مرة تانية.")
        if submission_key:
            existing = db_one("SELECT id FROM requests WHERE submission_key=?", (submission_key,))
            if existing:
                return self.json({"code": existing["id"]})
        raw_items = body.get("services")
        if raw_items is None and body.get("service"):
            raw_items = [{"id": body["service"]}]
        items, total, has_quote = price_request_items(raw_items)
        phone = field(body, "phone", 24)
        if not re.fullmatch(r"[+0-9٠-٩ ()-]{7,24}", phone) or sum(c.isdecimal() for c in phone) < 7:
            raise Invalid("اكتب رقم هاتف صحيح.")
        if not self._submit_allowed("request", phone):
            return self.json({"error": "وصلت للحد اليومي من الطلبات (10 طلبات في اليوم). حاول بكرة."}, 429)
        age = body.get("age")
        if age is not None and age != "":
            if type(age) is not int or not 10 <= age <= 90:
                raise Invalid("اكتب سنًا صحيحًا.")
        else:
            age = None
        email = field(body, "email", 120, False)
        if email and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
            raise Invalid("اكتب بريدًا إلكترونيًا صحيحًا أو اتركه فاضيًا.")
        preferred_date = field(body, "date", 10, False)
        preferred_time = field(body, "time", 5, False)
        if preferred_date or preferred_time:
            if (preferred_date and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", preferred_date)) or \
               (preferred_time and not re.fullmatch(r"\d{2}:\d{2}", preferred_time)):
                raise Invalid("راجع تاريخ ووقت الموعد المفضل.")
            try:
                if preferred_date:
                    date.fromisoformat(preferred_date)
                if preferred_time:
                    clock_time.fromisoformat(preferred_time)
            except ValueError as exc:
                raise Invalid("راجع تاريخ ووقت الموعد المفضل.") from exc
        if preferred_date:
            # The server runs on UTC; compare against the Cairo calendar
            # day (UTC+2) so "today" in Egypt is never rejected as past.
            cairo_today = (datetime.now(timezone.utc) + timedelta(hours=2)).date()
            if date.fromisoformat(preferred_date) < cairo_today:
                raise Invalid("تاريخ الموعد المفضل لازم يكون اليوم أو في المستقبل.")
        code = secrets.token_urlsafe(18)
        stu = self.student()
        with closing(connect()) as db:
            db.execute("""INSERT INTO requests (id, items, total, has_quote, name, age, stage, target_stage,
                         major, university, country, phone, email, details, preferred_date, preferred_time,
                         status, submission_key, student_id)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                       (code, json.dumps(items, ensure_ascii=False), total, 1 if has_quote else 0,
                        field(body, "name", 90), age, field(body, "stage", 40, False),
                        field(body, "targetStage", 40, False), field(body, "major", 100, False),
                        field(body, "university", 120, False), field(body, "country", 80, False),
                        phone, email, field(body, "details", 1000, False),
                        preferred_date, preferred_time, STATUSES[0], submission_key or None,
                        stu["id"] if stu else None))
            db.commit()
        names = " + ".join(item["name"] for item in items)
        is_consult = any(item["id"] == "consult" for item in items)
        notify("consult" if is_consult else "request",
               "حجز موعد استشارة جديد" if is_consult else "طلب جديد",
               f"{field(body, 'name', 90)} — {names}", code)
        return self.json({"code": code, "total": total, "hasQuote": has_quote}, 201)

    def create_contest_entry(self):
        body = self.body()
        submission_key = field(body, "submission_key", 40, False)
        if submission_key and not re.fullmatch(r"[a-f0-9-]{36}", submission_key):
            raise Invalid("تعذر تأكيد المشاركة. ارجع وحاول مرة تانية.")
        if submission_key:
            existing = db_one("SELECT id FROM contest_entries WHERE submission_key=?", (submission_key,))
            if existing:
                return self.json({"code": existing["id"]})
        name = field(body, "name", 90)
        phone = field(body, "phone", 24)
        if not re.fullmatch(r"[+0-9٠-٩ ()-]{7,24}", phone) or sum(c.isdecimal() for c in phone) < 7:
            raise Invalid("اكتب رقم هاتف صحيح.")
        country = field(body, "country", 80)
        friends = field(body, "friends", 300, False)
        if not self._submit_allowed("contest", phone):
            return self.json({"error": "وصلت للحد اليومي من مشاركات المسابقة (5 مشاركات في اليوم). حاول بكرة."}, 429)
        code = secrets.token_urlsafe(18)
        with closing(connect()) as db:
            db.execute("""INSERT INTO contest_entries (id, name, phone, country, friends, submission_key)
                         VALUES (?, ?, ?, ?, ?, ?)""",
                       (code, name, phone, country, friends, submission_key or None))
            db.commit()
        notify("contest", "مشاركة جديدة في المسابقة", f"{name} — {country}", code)
        return self.json({"code": code}, 201)

    def track(self, tracking):
        code, upload = tracking.groups()
        row = db_one("""SELECT id, items, total, has_quote, preferred_date, preferred_time, status, note, created, name, phone
                        FROM requests WHERE id=?""", (code,))
        if not row:
            return self.json({"error": "تعذر العثور على الطلب. راجع الرابط أو كود المتابعة."}, 404)
        if self.command == "GET" and not upload:
            files = db_all("SELECT name FROM documents WHERE request_id=? ORDER BY name", (code,))
            items = json.loads(row.pop("items"))
            phone = row.pop("phone", "")
            names = " + ".join(item["name"] for item in items)
            return self.json({**row, "service_name": names, "items": items,
                              "price": row["total"], "price_mode": "fixed",
                              "phone_masked": mask_phone(phone),
                              "documents": [f["name"] for f in files]})
        if self.command == "POST" and upload:
            body = self.body()
            name = field(body, "name", 140)
            try:
                data = base64.b64decode(field(body, "data", 5_600_000), validate=True)
            except binascii.Error as exc:
                raise Invalid("الملف غير صالح.") from exc
            types = [(b"%PDF-", "application/pdf"), (b"\x89PNG\r\n\x1a\n", "image/png"), (b"\xff\xd8\xff", "image/jpeg")]
            mime = next((m for signature, m in types if data.startswith(signature)), None)
            if not mime or len(data) > 4 * 1024 * 1024:
                raise Invalid("ارفع ملف PDF أو صورة JPG أو PNG بحجم 4 ميجابايت أو أقل.")
            count = db_one("SELECT count(*) AS n FROM documents WHERE request_id=?", (code,))["n"]
            if count >= 8:
                raise Invalid("وصلت للحد الأقصى من المستندات لهذا الطلب.")
            db_run("INSERT INTO documents VALUES (?, ?, ?, ?, ?)",
                   (secrets.token_urlsafe(18), code, name, mime, data))
            return self.json({"name": name}, 201)
        return self.json({"error": "طلب غير مدعوم."}, 405)

    # Known student routes and their methods. Checked before authentication
    # so unknown paths return 404 and wrong methods 405 (same pattern as
    # the team admin routes).
    STUDENT_ROUTES = {
        "/api/student/register": {"POST"},
        "/api/student/verify": {"POST"},
        "/api/student/resend-code": {"POST"},
        "/api/student/login": {"POST"},
        "/api/student/logout": {"POST"},
        "/api/student/me": {"GET"},
        "/api/student/profile": {"POST"},
        "/api/student/password": {"POST"},
        "/api/student/reset-request": {"POST"},
        "/api/student/reset": {"POST"},
        "/api/student/requests": {"GET"},
        "/api/student/saved": {"GET", "POST"},
        "/api/student/saved/remove": {"POST"},
        "/api/student/saved/merge": {"POST"},
    }

    def _student_route(self, path, method):
        methods = self.STUDENT_ROUTES.get(path)
        if methods is None:
            return "unknown"
        return "ok" if method in methods else "wrong-method"

    def _save_item_exists(self, kind, item_id):
        """A save may only reference a real catalog item."""
        if kind == "scholarship":
            return any(i.get("id") == item_id for i in SCHOLARSHIPS.get("items", []))
        if kind == "university":
            # Universities have no id field; the photo slug is their unique
            # key (171/171 unique) — the same key the compare feature uses.
            return any(u.get("photo") == item_id for c in COUNTRIES for u in c.get("universities", []))
        return False

    def _new_student_session(self, student_id):
        token = secrets.token_urlsafe(32)
        db_run("INSERT INTO student_sessions (token, student_id, expires) VALUES (?, ?, ?)",
               (token, student_id, time.time() + STUDENT_SESSION_SECONDS))
        self._set_student_cookie(token)
        return token

    def student_api(self, path, method):
        route = self._student_route(path, method)
        if route == "unknown":
            return self.json({"error": "طلب غير معروف."}, 404)
        if route == "wrong-method":
            return self.json({"error": "طلب غير مدعوم."}, 405)
        if path == "/api/student/register" and method == "POST":
            body = self.body()
            name = field(body, "name", 90)
            email = field(body, "email", 120).lower()
            if not EMAIL_RE.fullmatch(email):
                raise Invalid("اكتب بريدًا إلكترونيًا صحيحًا.")
            password = body.get("password", "")
            if not isinstance(password, str) or not 8 <= len(password) <= 200:
                raise Invalid("كلمة السر لازم تكون 8 أحرف على الأقل.")
            phone = field(body, "phone", 24, False)
            if phone and (not re.fullmatch(r"[+0-9٠-٩ ()-]{7,24}", phone) or sum(c.isdecimal() for c in phone) < 7):
                raise Invalid("اكتب رقم هاتف صحيح.")
            if not self._submit_allowed("student_register", email):
                return self.json({"error": "وصلت للحد اليومي من إنشاء الحسابات. حاول بكرة."}, 429)
            if db_one("SELECT id FROM students WHERE email=?", (email,)):
                raise Invalid("البريد ده مسجل بالفعل. سجّل دخولك أو استعد كلمة السر.")
            student_id = secrets.token_urlsafe(12)
            db_run("INSERT INTO students (id, name, email, password_hash, phone) VALUES (?, ?, ?, ?, ?)",
                   (student_id, name, email, hash_password(password), phone))
            sent = False
            try:
                sent = _issue_email_code(email, "register")
            except Invalid:
                pass  # a still-valid code already exists; login proceeds anyway
            self._new_student_session(student_id)
            return self.json({"student": student_public(db_one("SELECT * FROM students WHERE id=?", (student_id,))),
                              "emailSent": sent}, 201)
        if path == "/api/student/verify" and method == "POST":
            body = self.body()
            email = field(body, "email", 120).lower()
            code = field(body, "code", 6)
            if not re.fullmatch(r"\d{6}", code):
                raise Invalid("الكود غير صحيح.")
            _verify_email_code(email, "register", code)
            db_run("UPDATE students SET email_verified=1 WHERE email=?", (email,))
            return self.json({"ok": True})
        if path == "/api/student/resend-code" and method == "POST":
            body = self.body()
            email = field(body, "email", 120).lower()
            stu = db_one("SELECT id, email_verified FROM students WHERE email=?", (email,))
            if stu and not stu["email_verified"]:
                sent = _issue_email_code(email, "register")
                return self.json({"ok": True, "emailSent": sent})
            # Same answer for unknown/already-verified emails: never reveal
            # whether the email exists.
            return self.json({"ok": True, "emailSent": False})
        if path == "/api/student/login" and method == "POST":
            body = self.body()
            email = field(body, "email", 120).lower()
            password = field(body, "password", 200)
            if _login_locked(self, email, "student"):
                time.sleep(0.3)
                return self.json({"error": "بيانات الدخول غير صحيحة."}, 401)
            stu = db_one("SELECT * FROM students WHERE email=?", (email,))
            if not stu or not verify_password(password, stu["password_hash"]):
                _login_record_failure(self, email, "student")
                time.sleep(0.3)
                return self.json({"error": "بيانات الدخول غير صحيحة."}, 401)
            _login_clear_failures(self, email, "student")
            self._new_student_session(stu["id"])
            return self.json({"student": student_public(stu)})
        if path == "/api/student/logout" and method == "POST":
            db_run("DELETE FROM student_sessions WHERE token=?", (self._student_cookie_token(),))
            self._clear_student_cookie()
            return self.json({"ok": True})
        if path == "/api/student/me" and method == "GET":
            stu = self.require_student()
            if stu is None:
                return
            # emailConfigured tells the UI whether a verification code can
            # actually arrive (it reveals no credential, only that SMTP is set).
            return self.json({"student": student_public(stu),
                              "emailConfigured": bool((os.getenv("GMAIL_SMTP_USER") or "").strip()
                                                      and (os.getenv("GMAIL_SMTP_PASS") or "").strip())})
        if path == "/api/student/profile" and method == "POST":
            stu = self.require_student()
            if stu is None:
                return
            body = self.body()
            name = field(body, "name", 90)
            phone = field(body, "phone", 24, False)
            if phone and (not re.fullmatch(r"[+0-9٠-٩ ()-]{7,24}", phone) or sum(c.isdecimal() for c in phone) < 7):
                raise Invalid("اكتب رقم هاتف صحيح.")
            target_country = field(body, "target_country", 40, False)
            target_stage = field(body, "target_stage", 40, False)
            budget = body.get("target_budget")
            if budget is not None and budget != "":
                if type(budget) is not int or not 0 <= budget <= 10_000_000:
                    raise Invalid("اكتب ميزانية صحيحة.")
            else:
                budget = None
            if target_country and not any(c["id"] == target_country for c in COUNTRIES):
                raise Invalid("اختار دولة من القائمة.")
            if target_stage and target_stage not in ("بكالوريوس", "ماجستير", "دكتوراه"):
                raise Invalid("اختار المرحلة الدراسية.")
            db_run("UPDATE students SET name=?, phone=?, target_country=?, target_stage=?, target_budget=? WHERE id=?",
                   (name, phone, target_country, target_stage, budget, stu["id"]))
            return self.json({"student": student_public(db_one("SELECT * FROM students WHERE id=?", (stu["id"],)))})
        if path == "/api/student/password" and method == "POST":
            stu = self.require_student()
            if stu is None:
                return
            body = self.body()
            current = field(body, "current", 200)
            new = body.get("new", "")
            if not verify_password(current, stu["password_hash"]):
                return self.json({"error": "كلمة السر الحالية غير صحيحة."}, 400)
            if not isinstance(new, str) or not 8 <= len(new) <= 200:
                raise Invalid("كلمة السر الجديدة لازم تكون 8 أحرف على الأقل.")
            db_run("UPDATE students SET password_hash=? WHERE id=?", (hash_password(new), stu["id"]))
            # Like team password changes: end every session, including this one.
            db_run("DELETE FROM student_sessions WHERE student_id=?", (stu["id"],))
            self._clear_student_cookie()
            return self.json({"ok": True})
        if path == "/api/student/reset-request" and method == "POST":
            body = self.body()
            email = field(body, "email", 120).lower()
            # Always the same answer: never reveal whether the email exists.
            if db_one("SELECT id FROM students WHERE email=?", (email,)):
                try:
                    _issue_email_code(email, "reset")
                except Invalid:
                    pass  # cooldown: a valid code already exists
            return self.json({"ok": True})
        if path == "/api/student/reset" and method == "POST":
            body = self.body()
            email = field(body, "email", 120).lower()
            code = field(body, "code", 6)
            new = body.get("new_password", "")
            if not re.fullmatch(r"\d{6}", code):
                raise Invalid("الكود غير صحيح.")
            if not isinstance(new, str) or not 8 <= len(new) <= 200:
                raise Invalid("كلمة السر الجديدة لازم تكون 8 أحرف على الأقل.")
            _verify_email_code(email, "reset", code)
            stu = db_one("SELECT id FROM students WHERE email=?", (email,))
            if not stu:
                raise Invalid("الكود غير صحيح أو منتهي الصلاحية.")
            db_run("UPDATE students SET password_hash=? WHERE id=?", (hash_password(new), stu["id"]))
            db_run("DELETE FROM student_sessions WHERE student_id=?", (stu["id"],))
            return self.json({"ok": True})
        if path == "/api/student/requests" and method == "GET":
            stu = self.require_student()
            if stu is None:
                return
            rows = db_all("SELECT id, items, total, has_quote, status, created, preferred_date FROM requests "
                          "WHERE student_id=? ORDER BY created DESC, id DESC", (stu["id"],))
            for row in rows:
                row["items"] = json.loads(row["items"])
            return self.json({"requests": rows})
        if path == "/api/student/saved" and method == "GET":
            stu = self.require_student()
            if stu is None:
                return
            rows = db_all("SELECT kind, item_id, status, note, saved_at FROM student_saves "
                          "WHERE student_id=? ORDER BY saved_at DESC, kind, item_id", (stu["id"],))
            return self.json({"items": rows})
        if path == "/api/student/saved" and method == "POST":
            stu = self.require_student()
            if stu is None:
                return
            body = self.body()
            kind = field(body, "kind", 20)
            item_id = field(body, "item_id", 60)
            status = field(body, "status", 20, False) or "saved"
            note = field(body, "note", 500, False)
            if kind not in SAVE_KINDS:
                raise Invalid("نوع الحفظ غير صحيح.")
            if status not in SAVE_STATUSES:
                raise Invalid("اختار حالة صحيحة.")
            if not self._save_item_exists(kind, item_id):
                return self.json({"error": "العنصر غير موجود."}, 404)
            db_run("INSERT INTO student_saves (student_id, kind, item_id, status, note) VALUES (?, ?, ?, ?, ?) "
                   "ON CONFLICT(student_id, kind, item_id) DO UPDATE SET status=excluded.status, note=excluded.note",
                   (stu["id"], kind, item_id, status, note))
            return self.json({"ok": True})
        if path == "/api/student/saved/remove" and method == "POST":
            stu = self.require_student()
            if stu is None:
                return
            body = self.body()
            db_run("DELETE FROM student_saves WHERE student_id=? AND kind=? AND item_id=?",
                   (stu["id"], field(body, "kind", 20), field(body, "item_id", 60)))
            return self.json({"ok": True})
        if path == "/api/student/saved/merge" and method == "POST":
            stu = self.require_student()
            if stu is None:
                return
            body = self.body()
            items = body.get("items")
            if not isinstance(items, list) or len(items) > 200:
                raise Invalid("قائمة المحفوظات غير صالحة.")
            merged = 0
            with closing(connect()) as db:
                for raw in items:
                    if not isinstance(raw, dict):
                        continue
                    kind, item_id = raw.get("kind"), raw.get("item_id")
                    if kind not in SAVE_KINDS or not isinstance(item_id, str) or not item_id:
                        continue
                    if not self._save_item_exists(kind, item_id):
                        continue
                    status = raw.get("status") if raw.get("status") in SAVE_STATUSES else "saved"
                    note = raw.get("note") if isinstance(raw.get("note"), str) else ""
                    saved_at = raw.get("saved_at") if isinstance(raw.get("saved_at"), str) else None
                    # INSERT ... DO NOTHING: the server copy wins on conflict.
                    cur = db.execute("INSERT INTO student_saves (student_id, kind, item_id, status, note, saved_at) "
                                     "VALUES (?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP)) "
                                     "ON CONFLICT(student_id, kind, item_id) DO NOTHING",
                                     (stu["id"], kind, item_id, status, note[:500], saved_at))
                    merged += cur.rowcount
                db.commit()
            return self.json({"merged": merged})
        return self.json({"error": "طلب غير معروف."}, 404)

    def login(self):
        body = self.body()
        password = field(body, "password", 200)
        email = field(body, "email", 120, False).lower()
        if _login_locked(self, email):
            # Same generic message and delay as a wrong password: a lockout
            # must not reveal whether the account exists or is locked.
            print(f"[login] blocked locked attempt email={email or 'password-only'}",
                  file=sys.stderr, flush=True)
            time.sleep(0.3)
            return self.json({"error": "بيانات الدخول غير صحيحة."}, 401)
        member = None
        if email:
            candidate = db_one("SELECT * FROM team_members WHERE email=? AND active=1", (email,))
            if candidate and verify_password(password, candidate["password_hash"]):
                member = candidate
        else:
            # Password-only login: the owner is the earliest active admin,
            # not a fixed email — changing the owner's email in /api/admin/
            # profile must not break this login path (item 16). The seed
            # password is NOT accepted here anymore (item 1): only the
            # stored password hash counts.
            owner = db_one("SELECT * FROM team_members WHERE role='admin' AND active=1 ORDER BY created, id LIMIT 1")
            if owner and verify_password(password, owner["password_hash"]):
                member = owner
        if member is None:
            print(f"[login] failed attempt email={email or 'password-only'}",
                  file=sys.stderr, flush=True)
            _login_record_failure(self, email)
            time.sleep(0.3)
            return self.json({"error": "بيانات الدخول غير صحيحة."}, 401)
        _login_clear_failures(self, email)
        token = secrets.token_urlsafe(32)
        db_run("INSERT INTO sessions (token, member_id, expires) VALUES (?, ?, ?)",
               (token, member["id"], time.time() + 8 * 3600))
        self._set_admin_cookie(token)
        return self.json({"token": token, "member": {"name": member["name"], "email": member["email"], "role": member["role"]}})

    # Known team-admin routes and their methods (item 17). Checked before
    # authentication so unknown paths return 404 and wrong methods 405.
    ADMIN_ROUTES = {
        "/api/admin/logout": {"POST"},
        "/api/admin/me": {"GET"},
        "/api/admin/catalog-status": {"GET"},
        "/api/admin/requests": {"GET"},
        "/api/admin/contest": {"GET"},
        "/api/admin/request": {"POST"},
        "/api/admin/request/delete": {"POST"},
        "/api/admin/notifications": {"GET"},
        "/api/admin/notifications/seen": {"POST"},
        "/api/admin/services": {"POST"},
        "/api/admin/translation": {"POST"},
        "/api/admin/price-changes": {"GET"},
        "/api/admin/members": {"GET", "POST"},
        "/api/admin/members/delete": {"POST"},
        "/api/admin/profile": {"POST"},
        "/api/admin/password": {"POST"},
        "/api/admin/visits": {"GET"},
    }

    def _admin_route(self, path, method):
        if re.fullmatch(r"/api/admin/documents/[\w-]{24}", path, re.ASCII):
            return "ok" if method == "GET" else "wrong-method"
        methods = self.ADMIN_ROUTES.get(path)
        if methods is None:
            return "unknown"
        return "ok" if method in methods else "wrong-method"

    def _page_params(self, query):
        """limit/offset for team lists (audit item 7): default 50, max 100."""
        try:
            limit = int((query or {}).get("limit", ["50"])[0])
        except (ValueError, TypeError):
            limit = 50
        try:
            offset = int((query or {}).get("offset", ["0"])[0])
        except (ValueError, TypeError):
            offset = 0
        return max(1, min(limit, 100)), max(0, offset)

    def admin(self, path, method, query=None):
        # Route and method are checked BEFORE authentication (item 17):
        # an unknown admin path is a 404 and a wrong method on a known
        # path is a 405, not a misleading 401.
        route = self._admin_route(path, method)
        if route == "unknown":
            return self.json({"error": "طلب غير معروف."}, 404)
        if route == "wrong-method":
            return self.json({"error": "طلب غير مدعوم."}, 405)
        member = self.require_member()
        if member is None:
            return
        if path == "/api/admin/logout" and method == "POST":
            db_run("DELETE FROM sessions WHERE token=?", (self._auth_token(),))
            self._clear_admin_cookie()
            return self.json({"ok": True})
        if path == "/api/admin/me" and method == "GET":
            return self.json({"name": member["name"], "email": member["email"], "role": member["role"]})
        if path == "/api/admin/catalog-status" and method == "GET":
            return self.json({"dataUpdatedAt": CATALOG.get("dataUpdatedAt"),
                              "countries": len(COUNTRIES),
                              "universities": sum(len(c.get("universities", [])) for c in COUNTRIES),
                              "worldCountries": len(WORLD)})
        if path == "/api/admin/visits" and method == "GET":
            # Real traffic only — the public display figure is computed
            # separately (public_visits) and is never mixed into these
            # numbers. Retention: unique-visitor hashes 90 days, daily
            # aggregates 180 days (pruned on read).
            today = date.today()
            db_run("DELETE FROM visit_hashes WHERE day < ?", ((today - timedelta(days=90)).isoformat(),))
            db_run("DELETE FROM visits WHERE day < ?", ((today - timedelta(days=180)).isoformat(),))
            total = db_one("SELECT COALESCE(SUM(visits), 0) AS n FROM visits")["n"]
            today_n = db_one("SELECT COALESCE(SUM(visits), 0) AS n FROM visits WHERE day=?",
                             (today.isoformat(),))["n"]
            today_u = db_one("SELECT COALESCE(SUM(uniques), 0) AS n FROM visits WHERE day=?",
                             (today.isoformat(),))["n"]
            week_n = db_one("SELECT COALESCE(SUM(visits), 0) AS n FROM visits WHERE day>=?",
                            ((today - timedelta(days=6)).isoformat(),))["n"]
            top = db_all("SELECT path, SUM(visits) AS visits, SUM(uniques) AS uniques FROM visits "
                         "GROUP BY path ORDER BY visits DESC, path LIMIT 10")
            return self.json({"total": total, "today": today_n, "todayUniques": today_u, "week": week_n,
                              "topPages": top, "displayVisits": public_visits()})
        if path == "/api/admin/requests" and method == "GET":
            limit, offset = self._page_params(query)
            total = db_one("SELECT count(*) AS n FROM requests")["n"]
            requests = db_all("SELECT * FROM requests ORDER BY created DESC, id DESC LIMIT ? OFFSET ?",
                              (limit, offset))
            # One grouped documents query instead of one query per request.
            docs = db_all("SELECT request_id, id, name FROM documents ORDER BY request_id, name")
            by_request = {}
            for doc in docs:
                by_request.setdefault(doc["request_id"], []).append({"id": doc["id"], "name": doc["name"]})
            for row in requests:
                row.pop("submission_key", None)
                row["items"] = json.loads(row["items"])
                row["documents"] = by_request.get(row["id"], [])
            return self.json({"requests": requests, "statuses": STATUSES, "total": total})
        if path == "/api/admin/contest" and method == "GET":
            limit, offset = self._page_params(query)
            total = db_one("SELECT count(*) AS n FROM contest_entries")["n"]
            entries = db_all("SELECT * FROM contest_entries ORDER BY created DESC, id DESC LIMIT ? OFFSET ?",
                             (limit, offset))
            for row in entries:
                row.pop("submission_key", None)
            return self.json({"entries": entries, "total": total})
        document = re.fullmatch(r"/api/admin/documents/([\w-]{24})", path, re.ASCII)
        if document and method == "GET":
            file = db_one("SELECT mime, data, name FROM documents WHERE id=?", (document[1],))
            if file:
                data = bytes(file["data"])
                safe = re.sub(r"[^\w.\- ]+", "_", file["name"] or "document").strip() or "document"
                self.send_response(200)
                self.send_header("Content-Type", file["mime"])
                self.send_header("Content-Disposition", f'attachment; filename="{safe}"')
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            return self.json({"error": "الملف غير موجود."}, 404)
        if path == "/api/admin/request" and method == "POST":
            # Status changes are staff work: any team member may move a
            # request through the pipeline. Deleting a request is
            # destructive and stays admin-only (see /request/delete).
            body = self.body()
            status = field(body, "status", 40)
            if status not in STATUSES:
                raise Invalid("اختار حالة طلب صحيحة.")
            updated = db_run("UPDATE requests SET status=?, note=? WHERE id=?",
                             (status, field(body, "note", 350, False), field(body, "code", 40)))
            if updated:
                return self.json({"status": status})
            return self.json({"error": "الطلب غير موجود."}, 404)
        if path == "/api/admin/request/delete" and method == "POST":
            if self.require_admin() is None:
                return
            body = self.body()
            code = field(body, "code", 40)
            with closing(connect()) as db:
                db.execute("DELETE FROM documents WHERE request_id=?", (code,))
                db.execute("DELETE FROM notifications WHERE request_id=?", (code,))
                deleted = db.execute("DELETE FROM requests WHERE id=?", (code,)).rowcount
                db.commit()
            if deleted:
                return self.json({"ok": True})
            return self.json({"error": "الطلب غير موجود."}, 404)
        if path == "/api/admin/notifications" and method == "GET":
            rows = db_all("SELECT * FROM notifications ORDER BY created DESC, id DESC")
            seen = {row["notification_id"] for row in
                    db_all("SELECT notification_id FROM notification_seen WHERE member_id=?", (member["id"],))}
            for row in rows:
                row["seen"] = row["id"] in seen
            return self.json({"notifications": rows, "unread": sum(1 for row in rows if not row["seen"])})
        if path == "/api/admin/notifications/seen" and method == "POST":
            rows = db_all("SELECT id FROM notifications ORDER BY created DESC, id DESC")
            with closing(connect()) as db:
                for row in rows:
                    if not db.execute("SELECT notification_id FROM notification_seen WHERE member_id=? AND notification_id=?",
                                      (member["id"], row["id"])).fetchone():
                        db.execute("INSERT INTO notification_seen VALUES (?, ?)", (member["id"], row["id"]))
                db.commit()
            return self.json({"ok": True})
        if path == "/api/admin/services" and method == "POST":
            if self.require_admin() is None:
                return
            body = self.body()
            identity = field(body, "id", 60, False)
            mode = field(body, "mode", 8)
            price = body.get("price")
            if mode not in ("fixed", "from", "quote") or (mode != "quote" and (type(price) is not int or not 0 <= price <= 999999)):
                raise Invalid("راجع نوع السعر والمبلغ.")
            values = (field(body, "name", 90), price if mode != "quote" else None, field(body, "duration", 90), mode)
            if identity:
                old = db_one("SELECT * FROM services WHERE id=?", (identity,))
                if not old:
                    return self.json({"error": "الخدمة غير موجودة."}, 404)
                db_run("UPDATE services SET name=?, price=?, duration=?, mode=? WHERE id=?", (*values, identity))
                log_price_change(member, "service", identity, old["name"], old["price"], values[1])
            else:
                identity = secrets.token_urlsafe(10)
                top = db_one("SELECT COALESCE(MAX(sort), 0) AS m FROM services")["m"]
                db_run("INSERT INTO services (id, name, price, duration, mode, sort) VALUES (?, ?, ?, ?, ?, ?)", (identity, *values, top + 1))
            return self.json({"id": identity})
        if path == "/api/admin/translation" and method == "POST":
            if self.require_admin() is None:
                return
            body = self.body()
            identity = field(body, "id", 10)
            price = body.get("price")
            if type(price) is not int or not 0 <= price <= 99999:
                raise Invalid("راجع سعر الصفحة.")
            old = db_one("SELECT * FROM translation_prices WHERE id=?", (identity,))
            if not old:
                return self.json({"error": "اللغة غير موجودة."}, 404)
            db_run("UPDATE translation_prices SET price_per_page=? WHERE id=?", (price, identity))
            log_price_change(member, "translation", identity, "ترجمة " + old["name"], old["price_per_page"], price)
            return self.json({"id": identity, "price": price})
        if path == "/api/admin/price-changes" and method == "GET":
            if self.require_admin() is None:
                return
            return self.json({"changes": db_all("SELECT * FROM price_changes ORDER BY created DESC, id DESC LIMIT 100")})
        if path == "/api/admin/members" and method == "GET":
            if self.require_admin() is None:
                return
            return self.json({"members": db_all("SELECT id, name, email, role, active, created FROM team_members ORDER BY created, name")})
        if path == "/api/admin/members" and method == "POST":
            if self.require_admin() is None:
                return
            body = self.body()
            identity = field(body, "id", 40, False)
            name = field(body, "name", 90)
            email = field(body, "email", 120).lower()
            role = field(body, "role", 10)
            if role not in ("admin", "staff") or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
                raise Invalid("راجع الاسم والبريد والدور.")
            active = 1 if body.get("active", True) else 0
            password = body.get("password", "")
            if password and (not isinstance(password, str) or not 6 <= len(password) <= 200):
                raise Invalid("كلمة السر لازم تكون 6 أحرف على الأقل.")
            clash = db_one("SELECT id FROM team_members WHERE email=?", (email,))
            if clash and clash["id"] != identity:
                raise Invalid("البريد ده مستخدم في حساب تاني.")
            if identity:
                old = db_one("SELECT * FROM team_members WHERE id=?", (identity,))
                if not old:
                    return self.json({"error": "العضو غير موجود."}, 404)
                if old["role"] == "admin" and (role != "admin" or not active):
                    admins = db_one("SELECT count(*) AS n FROM team_members WHERE role='admin' AND active=1")["n"]
                    if admins <= 1:
                        raise Invalid("لازم يفضل مسؤول نشط واحد على الأقل.")
                db_run("UPDATE team_members SET name=?, email=?, role=?, active=? WHERE id=?",
                       (name, email, role, active, identity))
                if password:
                    db_run("UPDATE team_members SET password_hash=? WHERE id=?", (hash_password(password), identity))
                    db_run("DELETE FROM sessions WHERE member_id=?", (identity,))
            else:
                if not password:
                    raise Invalid("اكتب كلمة سر للحساب الجديد.")
                identity = secrets.token_urlsafe(12)
                db_run("INSERT INTO team_members (id, name, email, password_hash, role, active) VALUES (?, ?, ?, ?, ?, ?)",
                       (identity, name, email, hash_password(password), role, active))
            return self.json({"id": identity})
        if path == "/api/admin/members/delete" and method == "POST":
            if self.require_admin() is None:
                return
            body = self.body()
            identity = field(body, "id", 40)
            if identity == member["id"]:
                raise Invalid("مش هتقدر تحذف حسابك وانت داخل بيه.")
            target = db_one("SELECT * FROM team_members WHERE id=?", (identity,))
            if not target:
                return self.json({"error": "العضو غير موجود."}, 404)
            if target["role"] == "admin" and target["active"]:
                admins = db_one("SELECT count(*) AS n FROM team_members WHERE role='admin' AND active=1")["n"]
                if admins <= 1:
                    raise Invalid("لازم يفضل مسؤول نشط واحد على الأقل.")
            with closing(connect()) as db:
                db.execute("DELETE FROM sessions WHERE member_id=?", (identity,))
                db.execute("DELETE FROM notification_seen WHERE member_id=?", (identity,))
                db.execute("DELETE FROM team_members WHERE id=?", (identity,))
                db.commit()
            return self.json({"ok": True})
        if path == "/api/admin/profile" and method == "POST":
            body = self.body()
            name = field(body, "name", 90)
            email = field(body, "email", 120).lower()
            if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
                raise Invalid("اكتب بريدًا صحيحًا.")
            clash = db_one("SELECT id FROM team_members WHERE email=?", (email,))
            if clash and clash["id"] != member["id"]:
                raise Invalid("البريد ده مستخدم في حساب تاني.")
            db_run("UPDATE team_members SET name=?, email=? WHERE id=?", (name, email, member["id"]))
            return self.json({"name": name, "email": email})
        if path == "/api/admin/password" and method == "POST":
            body = self.body()
            current = field(body, "current", 200)
            new = body.get("new", "")
            if not verify_password(current, member["password_hash"]):
                return self.json({"error": "كلمة السر الحالية غير صحيحة."}, 400)
            if not isinstance(new, str) or not 6 <= len(new) <= 200:
                raise Invalid("كلمة السر الجديدة لازم تكون 6 أحرف على الأقل.")
            db_run("UPDATE team_members SET password_hash=? WHERE id=?", (hash_password(new), member["id"]))
            # A password change must end every existing session (item 3) —
            # including this one, so the member signs in again — and retire
            # the seed password file (item 1) so the old bootstrap secret
            # can never be used again. (The seed is already inert for
            # login; deleting the file is defence in depth.)
            db_run("DELETE FROM sessions WHERE member_id=?", (member["id"],))
            try:
                PASSWORD_PATH.unlink(missing_ok=True)
            except OSError:
                pass
            return self.json({"ok": True})
        return self.json({"error": "طلب غير معروف."}, 404)

    def do_GET(self):
        self.handle_api()

    def do_POST(self):
        self.handle_api()

    def handle_api(self):
        try:
            self.dispatch()
        except Invalid as exc:
            self.json({"error": str(exc)}, 400)
        except (ValueError, UnicodeError):
            self.json({"error": "الطلب غير صالح."}, 400)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except sqlite3.Error:
            self.json({"error": "تعذر حفظ البيانات. حاول مرة تانية."}, 503)
        except Exception:
            # Always answer JSON 503 (audit item 4): in SQLite mode this
            # used to re-raise and drop the connection with no JSON or
            # status code. The full traceback goes to the server log only.
            traceback.print_exc()
            try:
                self.json({"error": "تعذر حفظ البيانات. حاول مرة تانية."}, 503)
            except (BrokenPipeError, ConnectionResetError):
                pass

if __name__ == "__main__":
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "3000"))
    with ThreadingHTTPServer((host, port), Handler) as server:
        print(f"UniBridge: http://{host}:{port} (db: {'postgres' if USE_PG else 'sqlite'})", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
