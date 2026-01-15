const express = require("express");
const cors = require("cors");
const { nanoid } = require("nanoid");
const { initDB } = require("./db");

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("Surrogate-Control", "no-store");
  next();
});

app.use(async (req, res, next) => {
  try {
    req.db = await initDB();
    next();
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "DBの初期化に失敗しました。" });
  }
});

function normalizeString(v) {
  return String(v ?? "").trim();
}

function isUnassignedName(name) {
  return !name || name === "未設定";
}

async function cleanupOldDoneTasks(db) {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  await db.run(
    `DELETE FROM tasks
     WHERE status = 'DONE'
       AND doneAt IS NOT NULL
       AND doneAt <= ?`,
    [cutoff]
  );
}

async function upsertAssigneeIfNeeded(db, name) {
  const safeName = normalizeString(name);
  if (isUnassignedName(safeName)) return;

  await db.run(
    `INSERT INTO assignees (name, createdAt, active)
     VALUES (?, ?, 1)
     ON CONFLICT(name) DO UPDATE SET active = 1`,
    [safeName, Date.now()]
  );
}

async function withCleanup(req, res, next) {
  try {
    await cleanupOldDoneTasks(req.db);
    next();
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "データの整理に失敗しました。" });
  }
}

app.use(withCleanup);

async function getTasks(db, assignee) {
  if (assignee) {
    return db.all(
      `SELECT * FROM tasks WHERE assignee = ? ORDER BY status ASC, sortOrder ASC, createdAt ASC`,
      [assignee]
    );
  }
  return db.all(`SELECT * FROM tasks ORDER BY status ASC, sortOrder ASC, createdAt ASC`);
}

async function reindexStatus(db, status) {
  const rows = await db.all(
    `SELECT id FROM tasks WHERE status = ? ORDER BY sortOrder ASC, createdAt ASC`,
    [status]
  );
  for (let i = 0; i < rows.length; i++) {
    await db.run(`UPDATE tasks SET sortOrder = ? WHERE id = ?`, [i, rows[i].id]);
  }
}

app.get("/tasks", async (req, res) => {
  try {
    const { assignee } = req.query;
    const rows = await getTasks(req.db, assignee);
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "タスクの取得に失敗しました。" });
  }
});

app.post("/tasks", async (req, res) => {
  try {
    const safeTitle = normalizeString(req.body?.title);
    const safeDetail = String(req.body?.detail ?? "");
    const safeAssignee = normalizeString(req.body?.assignee);

    if (!safeTitle || !safeDetail || !safeAssignee) {
      return res.status(400).json({ message: "タイトル、詳細、担当者は必須です。" });
    }

    const id = nanoid();
    const createdAt = Date.now();

    const maxRow = await req.db.get(
      `SELECT COALESCE(MAX(sortOrder), -1) as m FROM tasks WHERE status = 'TODO'`
    );
    const nextOrder = (maxRow?.m ?? -1) + 1;

    await req.db.run(
      `INSERT INTO tasks (id, title, detail, assignee, status, createdAt, doneAt, sortOrder)
       VALUES (?, ?, ?, ?, 'TODO', ?, NULL, ?)`,
      [id, safeTitle, safeDetail, safeAssignee, createdAt, nextOrder]
    );

    await upsertAssigneeIfNeeded(req.db, safeAssignee);

    const task = await req.db.get(`SELECT * FROM tasks WHERE id = ?`, [id]);
    res.status(201).json(task);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "タスク作成に失敗しました。" });
  }
});

app.put("/tasks/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await req.db.get(`SELECT * FROM tasks WHERE id = ?`, [id]);
    if (!existing) return res.status(404).json({ message: "タスクが見つかりません。" });

    const nextTitle =
      req.body?.title !== undefined ? normalizeString(req.body.title) : existing.title;
    const nextDetail =
      req.body?.detail !== undefined ? String(req.body.detail ?? "") : existing.detail;
    const nextAssignee =
      req.body?.assignee !== undefined ? normalizeString(req.body.assignee) : existing.assignee;

    if (!nextTitle || !nextDetail || !nextAssignee) {
      return res.status(400).json({ message: "タイトル、詳細、担当者は必須です。" });
    }

    await req.db.run(`UPDATE tasks SET title=?, detail=?, assignee=? WHERE id=?`, [
      nextTitle,
      nextDetail,
      nextAssignee,
      id,
    ]);

    await upsertAssigneeIfNeeded(req.db, nextAssignee);

    const updated = await req.db.get(`SELECT * FROM tasks WHERE id = ?`, [id]);
    res.json(updated);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "タスク更新に失敗しました。" });
  }
});

app.post("/tasks/move", async (req, res) => {
  try {
    const id = normalizeString(req.body?.id);
    const toStatus = normalizeString(req.body?.toStatus);
    const toIndexRaw = req.body?.toIndex;

    if (!id || !toStatus || !["TODO", "DOING", "DONE"].includes(toStatus)) {
      return res.status(400).json({ message: "不正なリクエストです。" });
    }

    const toIndex = Number.isFinite(Number(toIndexRaw)) ? Number(toIndexRaw) : 0;

    const task = await req.db.get(`SELECT * FROM tasks WHERE id = ?`, [id]);
    if (!task) return res.status(404).json({ message: "タスクが見つかりません。" });

    const fromStatus = task.status;

    await req.db.exec("BEGIN");

    await req.db.run(`UPDATE tasks SET status = ?, doneAt = ? WHERE id = ?`, [
      toStatus,
      toStatus === "DONE" ? Date.now() : null,
      id,
    ]);

    const toRows = await req.db.all(
      `SELECT id FROM tasks WHERE status = ? ORDER BY sortOrder ASC, createdAt ASC`,
      [toStatus]
    );
    const ids = toRows.map((r) => r.id).filter((x) => x !== id);

    const clamped = Math.max(0, Math.min(toIndex, ids.length));
    ids.splice(clamped, 0, id);

    for (let i = 0; i < ids.length; i++) {
      await req.db.run(`UPDATE tasks SET sortOrder = ? WHERE id = ?`, [i, ids[i]]);
    }

    if (fromStatus !== toStatus) {
      await reindexStatus(req.db, fromStatus);
    }

    await req.db.exec("COMMIT");

    const tasks = await getTasks(req.db);
    res.json({ tasks });
  } catch (e) {
    try {
      await req.db.exec("ROLLBACK");
    } catch { }
    console.error(e);
    res.status(500).json({ message: "移動に失敗しました。" });
  }
});

app.post("/tasks/reorder", async (req, res) => {
  try {
    const status = normalizeString(req.body?.status);
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];

    if (!status || !["TODO", "DOING", "DONE"].includes(status)) {
      return res.status(400).json({ message: "不正なリクエストです。" });
    }
    if (orderedIds.length === 0) {
      const tasks = await getTasks(req.db);
      return res.json({ tasks });
    }

    const rows = await req.db.all(
      `SELECT id FROM tasks WHERE status = ? ORDER BY sortOrder ASC, createdAt ASC`,
      [status]
    );
    const existing = new Set(rows.map((r) => r.id));
    const filtered = orderedIds.filter((x) => existing.has(x));

    await req.db.exec("BEGIN");
    for (let i = 0; i < filtered.length; i++) {
      await req.db.run(`UPDATE tasks SET sortOrder = ? WHERE id = ?`, [i, filtered[i]]);
    }
    await reindexStatus(req.db, status);
    await req.db.exec("COMMIT");

    const tasks = await getTasks(req.db);
    res.json({ tasks });
  } catch (e) {
    try {
      await req.db.exec("ROLLBACK");
    } catch { }
    console.error(e);
    res.status(500).json({ message: "並び順の更新に失敗しました。" });
  }
});

app.delete("/tasks/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await req.db.run(`DELETE FROM tasks WHERE id = ?`, [id]);
    res.status(204).send();
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "タスク削除に失敗しました。" });
  }
});

app.get("/assignees", async (req, res) => {
  try {
    const { all } = req.query;

    const rows =
      all === "1"
        ? await req.db.all(`SELECT name, active FROM assignees ORDER BY createdAt ASC`)
        : await req.db.all(`SELECT name, active FROM assignees WHERE active = 1 ORDER BY createdAt ASC`);

    res.json(
      rows
        .map((r) => ({ name: r.name, active: !!r.active }))
        .filter((r) => r.name && r.name !== "未設定")
    );
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "担当者リストの取得に失敗しました。" });
  }
});

app.post("/assignees", async (req, res) => {
  try {
    const safeName = normalizeString(req.body?.name);

    if (!safeName || safeName === "未設定") {
      return res.status(400).json({ message: "担当者名を入力してください。" });
    }

    await req.db.run(
      `INSERT INTO assignees (name, createdAt, active)
       VALUES (?, ?, 1)
       ON CONFLICT(name) DO UPDATE SET active = 1`,
      [safeName, Date.now()]
    );

    res.status(201).json({ name: safeName, active: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "担当者の追加に失敗しました。" });
  }
});

app.delete("/assignees/:name", async (req, res) => {
  try {
    const name = normalizeString(req.params.name);
    if (!name || name === "未設定") {
      return res.status(400).json({ message: "不正な担当者名です。" });
    }

    const forceUnassign = !!req.body?.forceUnassign;

    const row = await req.db.get(`SELECT COUNT(*) as cnt FROM tasks WHERE assignee = ?`, [name]);
    const hasTasks = (row?.cnt ?? 0) > 0;

    if (hasTasks && !forceUnassign) {
      return res.status(409).json({
        message: "この担当者に紐づくタスクがあるため、そのまま削除できません。",
        hasTasks: true,
      });
    }

    if (hasTasks && forceUnassign) {
      await req.db.run(`UPDATE tasks SET assignee = '未設定' WHERE assignee = ?`, [name]);
    }

    await req.db.run(`DELETE FROM assignees WHERE name = ?`, [name]);
    res.status(204).send();
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "担当者の削除に失敗しました。" });
  }
});

app.listen(port, () => {
  console.log(`API server running on http://localhost:${port}`);
});
