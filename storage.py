"""Lightweight SQLite-backed shared cache and rate limiter for multi-worker WSGI runs."""
from __future__ import annotations

import json
import sqlite3
import time
from pathlib import Path
from threading import Lock


class SharedStore:
    """Thread- and process-safe SQLite store for rate limits and geocoding cache."""

    def __init__(self, db_path: str | Path | None = ':memory:'):
        self.db_path = str(db_path) if db_path is not None else ':memory:'
        self.lock = Lock()
        self._conn = None
        if self.db_path != ':memory:':
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        if self.db_path == ':memory:':
            if self._conn is None:
                self._conn = sqlite3.connect(':memory:', check_same_thread=False)
            return self._conn
        conn = sqlite3.connect(self.db_path, timeout=5.0, isolation_level=None)
        conn.execute('PRAGMA journal_mode=WAL')
        conn.execute('PRAGMA busy_timeout=5000')
        return conn

    def _init_schema(self):
        with self.lock:
            conn = self._connect()
            try:
                conn.execute(
                    'CREATE TABLE IF NOT EXISTS chat_hits (client TEXT NOT NULL, ts REAL NOT NULL)'
                )
                conn.execute('CREATE INDEX IF NOT EXISTS idx_chat_hits_client ON chat_hits(client, ts)')
                conn.execute(
                    'CREATE TABLE IF NOT EXISTS throttle (name TEXT PRIMARY KEY, last_ts REAL NOT NULL)'
                )
                conn.execute(
                    'CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, updated_at REAL NOT NULL, payload TEXT NOT NULL)'
                )
            finally:
                if self.db_path != ':memory:':
                    conn.close()

    def allow_chat(self, client: str, limit: int = 15, window_seconds: float = 60.0) -> bool:
        now = time.time()
        cutoff = now - window_seconds
        with self.lock:
            conn = self._connect()
            try:
                conn.execute('BEGIN IMMEDIATE')
                conn.execute('DELETE FROM chat_hits WHERE ts <= ?', (cutoff,))
                count = conn.execute('SELECT COUNT(*) FROM chat_hits WHERE client = ?', (client,)).fetchone()[0]
                if count >= limit:
                    conn.execute('COMMIT')
                    return False
                conn.execute('INSERT INTO chat_hits (client, ts) VALUES (?, ?)', (client, now))
                conn.execute('COMMIT')
                return True
            except sqlite3.Error:
                conn.execute('ROLLBACK')
                return True
            finally:
                if self.db_path != ':memory:':
                    conn.close()

    def acquire_slot(self, name: str, min_interval: float = 1.1) -> bool:
        now = time.time()
        with self.lock:
            conn = self._connect()
            try:
                conn.execute('BEGIN IMMEDIATE')
                row = conn.execute('SELECT last_ts FROM throttle WHERE name = ?', (name,)).fetchone()
                if row and now - row[0] < min_interval:
                    conn.execute('COMMIT')
                    return False
                conn.execute(
                    'INSERT INTO throttle (name, last_ts) VALUES (?, ?) '
                    'ON CONFLICT(name) DO UPDATE SET last_ts = excluded.last_ts',
                    (name, now),
                )
                conn.execute('COMMIT')
                return True
            except sqlite3.Error:
                conn.execute('ROLLBACK')
                return True
            finally:
                if self.db_path != ':memory:':
                    conn.close()

    def get_cache(self, key: str, ttl_seconds: float = 21600.0):
        now = time.time()
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute('SELECT updated_at, payload FROM cache WHERE key = ?', (key,)).fetchone()
                if not row:
                    return None
                if now - row[0] >= ttl_seconds:
                    conn.execute('DELETE FROM cache WHERE key = ?', (key,))
                    return None
                return json.loads(row[1])
            except (sqlite3.Error, ValueError):
                return None
            finally:
                if self.db_path != ':memory:':
                    conn.close()

    def set_cache(self, key: str, payload, max_entries: int = 256):
        now = time.time()
        encoded = json.dumps(payload, ensure_ascii=False)
        with self.lock:
            conn = self._connect()
            try:
                conn.execute('BEGIN IMMEDIATE')
                conn.execute(
                    'INSERT INTO cache (key, updated_at, payload) VALUES (?, ?, ?) '
                    'ON CONFLICT(key) DO UPDATE SET updated_at = excluded.updated_at, payload = excluded.payload',
                    (key, now, encoded),
                )
                conn.execute(
                    'DELETE FROM cache WHERE key NOT IN (SELECT key FROM cache ORDER BY updated_at DESC LIMIT ?)',
                    (max_entries,),
                )
                conn.execute('COMMIT')
            except sqlite3.Error:
                conn.execute('ROLLBACK')
            finally:
                if self.db_path != ':memory:':
                    conn.close()
