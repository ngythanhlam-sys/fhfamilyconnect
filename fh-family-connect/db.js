/**
 * Database access layer.
 *
 * Uses Node's built-in SQLite driver (node:sqlite, Node >= 22.5) with an
 * automatic fallback to the `better-sqlite3` npm package if it happens to be
 * installed. Either way the rest of the app talks to one small interface:
 *
 *   db.run(sql, ...params)  -> { changes, lastInsertRowid }
 *   db.get(sql, ...params)  -> row | undefined
 *   db.all(sql, ...params)  -> row[]
 *   db.exec(sql)            -> void
 *   db.tx(fn)               -> runs fn inside a transaction
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Project root. Normally this file lives in src/, but some upload routes
 * flatten the tree — detect which by looking for package.json alongside.
 */
const ROOT = fs.existsSync(path.join(__dirname, 'package.json'))
  ? __dirname
  : path.resolve(__dirname, '..');

let Driver = null;
let driverName = '';

try {
  const { DatabaseSync } = await import('node:sqlite');
  Driver = DatabaseSync;
  driverName = 'node:sqlite';
} catch {
  try {
    const mod = await import('better-sqlite3');
    Driver = mod.default;
    driverName = 'better-sqlite3';
  } catch {
    console.error(
      '\n[FATAL] No SQLite driver available.\n' +
        'Use Node.js 22.5+ (built-in node:sqlite) or run: npm install better-sqlite3\n'
    );
    process.exit(1);
  }
}

/** Rows from node:sqlite have a null prototype; normalise to plain objects. */
const plain = (row) => (row === undefined || row === null ? undefined : { ...row });

/**
 * node:sqlite only binds null/number/bigint/string/Uint8Array, so normalise
 * the things JavaScript hands us naturally (undefined, booleans, Dates).
 */
const bind = (params) =>
  params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString().slice(0, 19).replace('T', ' ');
    return p;
  });

export function openDatabase(file = process.env.FH_DB || path.join(ROOT, 'data', 'fh.db')) {
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const raw = new Driver(file);
  raw.exec('PRAGMA foreign_keys = ON');
  // WAL is faster, but unsupported on some network/virtual filesystems.
  // Either PRAGMA failing is harmless — SQLite keeps its current journal mode.
  try { raw.exec('PRAGMA journal_mode = WAL'); }
  catch { try { raw.exec('PRAGMA journal_mode = DELETE'); } catch { /* keep default */ } }

  const api = {
    driver: driverName,
    file,
    raw,

    exec(sql) {
      raw.exec(sql);
    },

    run(sql, ...params) {
      const r = raw.prepare(sql).run(...bind(params));
      return {
        changes: Number(r.changes ?? 0),
        lastInsertRowid: Number(r.lastInsertRowid ?? 0),
      };
    },

    get(sql, ...params) {
      return plain(raw.prepare(sql).get(...bind(params)));
    },

    all(sql, ...params) {
      return raw.prepare(sql).all(...bind(params)).map(plain);
    },

    /** Scalar helper: SELECT count(*) ... -> number */
    val(sql, ...params) {
      const row = api.get(sql, ...params);
      if (!row) return null;
      return Object.values(row)[0];
    },

    tx(fn) {
      raw.exec('BEGIN');
      try {
        const out = fn();
        raw.exec('COMMIT');
        return out;
      } catch (err) {
        try {
          raw.exec('ROLLBACK');
        } catch {
          /* already rolled back */
        }
        throw err;
      }
    },

    close() {
      raw.close();
    },
  };

  return api;
}

/**
 * Columns added after the first release. SQLite has no ADD COLUMN IF NOT EXISTS,
 * so compare against PRAGMA table_info and add whatever is missing. This keeps
 * an existing database working rather than requiring a reset.
 */
const MIGRATIONS = [
  ['clinics', 'short_name', 'TEXT'],
  ['clinics', 'postal_code', 'TEXT'],
  ['clinics', 'latitude', 'REAL'],
  ['clinics', 'longitude', 'REAL'],
  ['clinics', 'website', 'TEXT'],
  ['clinics', 'phone', 'TEXT'],
  ['clinics', 'opening_hours', 'TEXT'],
  ['users', 'deleted_at', 'TEXT'],
];

export function applySchema(db) {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(sql);

  for (const [table, column, type] of MIGRATIONS) {
    const exists = db.all(`PRAGMA table_info("${table}")`).some((c) => c.name === column);
    if (!exists) {
      try { db.exec(`ALTER TABLE "${table}" ADD COLUMN "${column}" ${type}`); }
      catch { /* already added concurrently */ }
    }
  }
}

export function isEmpty(db) {
  const n = db.val("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='users'");
  if (!n) return true;
  return db.val('SELECT COUNT(*) AS n FROM users') === 0;
}

export { ROOT };
