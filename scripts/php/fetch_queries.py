"""Execute queries logged by scripts/php/render.php --log.

Reads data/php-queries.json, executes every query against aasadb through
psycopg2, and writes data/php-cache.json keyed by the same hash PHP uses.
"""
import json
import os
import re
import sys
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

import psycopg2

ROOT = Path(__file__).resolve().parents[2]
QUERIES = ROOT / "data" / "php-queries.json"
CACHE = ROOT / "data" / "php-cache.json"

# Muat .env sederhana bila ada (tanpa dependensi tambahan).
env_file = ROOT / ".env"
if env_file.exists():
    for line in env_file.read_text(encoding="utf8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))

DSN = dict(
    host=os.getenv("PGHOST", "localhost"),
    port=int(os.getenv("PGPORT", "5432")),
    dbname=os.getenv("PGDATABASE", "aasadb"),
    user=os.getenv("PGUSER", "developer"),
    password=os.getenv("PGPASSWORD", ""),
    connect_timeout=15,
)

if not DSN["password"]:
    print("PGPASSWORD belum diset. Isi .env (lihat .env.example).", file=sys.stderr)
    sys.exit(1)

NAMED = re.compile(r"(?<!:):([A-Za-z_][A-Za-z0-9_]*)")


def to_jsonable(value):
    if isinstance(value, Decimal):
        f = float(value)
        return int(f) if f.is_integer() else f
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, memoryview):
        return bytes(value).hex()
    return value


def convert_sql(sql):
    return NAMED.sub(r"%(\1)s", sql)


def main():
    queries = json.loads(QUERIES.read_text(encoding="utf8"))
    print(f"{len(queries)} query unik")
    conn = psycopg2.connect(**DSN)
    conn.autocommit = True
    cur = conn.cursor()
    cache = {}
    errors = 0
    for key, item in queries.items():
        sql = convert_sql(item["sql"])
        params = item.get("params") or {}
        try:
            cur.execute(sql, params)
            cols = [d[0] for d in cur.description] if cur.description else []
            rows = [dict(zip(cols, (to_jsonable(v) for v in row))) for row in cur.fetchall()]
            cache[key] = {"rows": rows}
        except Exception as exc:  # one failing table must not stop the book
            conn.rollback()
            cache[key] = {"rows": [], "error": str(exc).strip()}
            errors += 1
            print(f"  ERROR {str(exc).strip()[:140]}")
    CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf8")
    print(f"cache: {CACHE} ({len(cache)} query, {errors} error)")


if __name__ == "__main__":
    sys.exit(main())
