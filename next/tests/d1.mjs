// Local-only D1 subset for tests and the development server. Node 24+.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function makeDB(path = ':memory:') {
  const sql = new DatabaseSync(path);
  sql.exec('PRAGMA foreign_keys = ON');
  sql.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  function prepare(query, params = []) {
    const execute = () => {
      const stmt = sql.prepare(query);
      if (stmt.columns().length) {
        return { success: true, results: stmt.all(...params).map(r => ({ ...r })), meta: { changes: 0 } };
      }
      const { changes } = stmt.run(...params);
      return { success: true, results: [], meta: { changes } };
    };
    return {
      bind: (...args) => prepare(query, args),
      async first() { return execute().results[0] ?? null; },
      async all() { return execute(); },
      async run() { return execute(); },
      execute
    };
  }
  return {
    prepare,
    async batch(statements) {
      sql.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(s => s.execute());
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
    close() { sql.close(); }
  };
}
