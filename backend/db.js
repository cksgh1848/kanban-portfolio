const path = require("path");
const sqlite3 = require("sqlite3");
const { open } = require("sqlite");

let db;

async function initDB() {
  if (db) return db;

  db = await open({
    filename: path.join(__dirname, "database.sqlite"),
    driver: sqlite3.Database,
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      assignee TEXT NOT NULL,
      status TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      doneAt INTEGER,
      sortOrder INTEGER NOT NULL DEFAULT 0
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS assignees (
      name TEXT PRIMARY KEY,
      createdAt INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );
  `);

  const taskCols = await db.all(`PRAGMA table_info(tasks);`);
  const hasSortOrder = taskCols.some((c) => c.name === "sortOrder");
  if (!hasSortOrder) {
    await db.exec(`ALTER TABLE tasks ADD COLUMN sortOrder INTEGER NOT NULL DEFAULT 0;`);
  }

  const hasPosition = taskCols.some((c) => c.name === "position");
  if (hasPosition) {
    try {
      await db.exec(`UPDATE tasks SET sortOrder = position WHERE sortOrder = 0;`);
    } catch { }
  }

  const assCols = await db.all(`PRAGMA table_info(assignees);`);
  const hasActive = assCols.some((c) => c.name === "active");
  if (!hasActive) {
    await db.exec(`ALTER TABLE assignees ADD COLUMN active INTEGER NOT NULL DEFAULT 1;`);
  }

  return db;
}

module.exports = { initDB };
