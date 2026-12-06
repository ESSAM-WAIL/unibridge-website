#!/usr/bin/env python3
"""Initialize the UniBridge Postgres schema and optionally copy local SQLite data.

Usage:
  DATABASE_URL=postgres://... UNIBRIDGE_ADMIN_PASSWORD=... \
      python3 migrate_to_postgres.py --init-only
  DATABASE_URL=postgres://... python3 migrate_to_postgres.py \
      --from-sqlite data/unibridge.sqlite3

Importing server.py runs its idempotent schema init + seeding against
DATABASE_URL, so --init-only only verifies the target is reachable and ready.
The copy step transfers rows from a NEW-schema SQLite database (services,
translation prices, requests with the multi-service `items` column, documents,
notifications, price changes). A legacy single-service SQLite database (old
`requests` table without `items`) is reported and its requests are skipped —
the old production database contained no real requests.
No credentials are read from files or printed; DATABASE_URL and the admin
password come from the environment only.
"""
import argparse
import json
import os
import sqlite3
import sys
from contextlib import closing

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--init-only", action="store_true", help="Only create schema + seeds on the Postgres target.")
    parser.add_argument("--from-sqlite", metavar="PATH", help="SQLite file to copy data from.")
    args = parser.parse_args()
    if not os.getenv("DATABASE_URL"):
        print("DATABASE_URL is not set; nothing to do.", file=sys.stderr)
        return 2
    import server  # runs init_db() against DATABASE_URL
    if server.USE_PG is not True:
        print("server.py did not pick up DATABASE_URL.", file=sys.stderr)
        return 2
    print("Postgres schema initialized and seeded.")
    if args.init_only or not args.from_sqlite:
        return 0

    source = sqlite3.connect(args.from_sqlite)
    source.row_factory = sqlite3.Row
    copied = {}

    def rows(table):
        try:
            return [dict(row) for row in source.execute(f"SELECT * FROM {table}")]
        except sqlite3.Error:
            return []

    def insert(table, row, columns):
        placeholders = ", ".join("?" for _ in columns)
        sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})"
        with closing(server.connect()) as db:
            if db.execute(f"SELECT id FROM {table} WHERE id=?", (row["id"],)).fetchone():
                return False
            try:
                db.execute(sql, tuple(row.get(column) for column in columns))
                db.commit()
            except Exception:
                # Unique-key or FK conflict (e.g. same submission_key already
                # migrated): skip the row instead of aborting the whole copy.
                db.rollback()
                return False
        return True

    for row in rows("services"):
        copied["services"] = copied.get("services", 0) + insert(
            "services", row, ["id", "name", "price", "duration", "mode", "sort"])
    for row in rows("translation_prices"):
        copied["translation_prices"] = copied.get("translation_prices", 0) + insert(
            "translation_prices", row, ["id", "name", "price_per_page", "sort"])
    request_rows = rows("requests")
    if request_rows and "items" not in request_rows[0]:
        print("Source requests table is the legacy single-service schema; "
              "its requests were skipped (no real requests existed in production).")
        request_rows = []
    for row in request_rows:
        copied["requests"] = copied.get("requests", 0) + insert(
            "requests", row, ["id", "items", "total", "has_quote", "name", "age", "stage",
                              "target_stage", "major", "university", "country", "phone", "email",
                              "details", "preferred_date", "preferred_time", "status", "note",
                              "submission_key", "created"])
    for row in rows("documents"):
        copied["documents"] = copied.get("documents", 0) + insert(
            "documents", row, ["id", "request_id", "name", "mime", "data"])
    for row in rows("notifications"):
        copied["notifications"] = copied.get("notifications", 0) + insert(
            "notifications", row, ["id", "kind", "title", "body", "request_id", "created"])
    for row in rows("price_changes"):
        copied["price_changes"] = copied.get("price_changes", 0) + insert(
            "price_changes", row, ["id", "item_type", "item_id", "item_label",
                                   "old_price", "new_price", "changed_by", "created"])
    print("Copied rows:", json.dumps(copied, ensure_ascii=False))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
