import { defineStore } from "pinia";
import { api } from "../Lib/api";

function normalizeIndex(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export const useTaskStore = defineStore("tasks", {
  state: () => ({
    tasks: [],
    assignees: [],
    assigneeFilter: "",
    loading: false,
    error: "",
    _refetchTimer: null,
  }),

  getters: {
    todo() {
      return this.tasks
        .filter((t) => t.status === "TODO")
        .slice()
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    },
    doing() {
      return this.tasks
        .filter((t) => t.status === "DOING")
        .slice()
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    },
    done() {
      return this.tasks
        .filter((t) => t.status === "DONE")
        .slice()
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    },
    activeAssigneeNames() {
      return this.assignees.filter((a) => a && a.active).map((a) => a.name);
    },
    allAssignees() {
      return this.assignees;
    },
  },

  actions: {
    _scheduleRefetch(delayMs = 220) {
      if (this._refetchTimer) clearTimeout(this._refetchTimer);
      this._refetchTimer = setTimeout(() => {
        this._refetchTimer = null;
        this.fetchAll();
      }, delayMs);
    },

    _matchesFilter(task) {
      const f = String(this.assigneeFilter || "");
      if (!f) return true;
      if (f === "未設定") return !task?.assignee || task.assignee === "未設定";
      return task?.assignee === f;
    },

    _filterTasksForCurrentFilter(tasks) {
      if (!Array.isArray(tasks)) return [];
      if (!this.assigneeFilter) return tasks;
      return tasks.filter((t) => this._matchesFilter(t));
    },

    mergeTasks(nextTasks) {
      if (!Array.isArray(nextTasks)) return;

      const byId = new Map(this.tasks.map((t) => [t.id, t]));
      const merged = [];

      for (const n of nextTasks) {
        if (!n?.id) continue;
        const cur = byId.get(n.id);
        if (cur) Object.assign(cur, n);
        else byId.set(n.id, { ...n });
        merged.push(byId.get(n.id));
      }

      this.tasks = merged;
    },

    _applyReorderLocal(status, orderedIds) {
      if (!status || !Array.isArray(orderedIds)) return;

      const orderMap = new Map();
      orderedIds.forEach((id, i) => {
        if (id) orderMap.set(id, i);
      });

      for (const t of this.tasks) {
        if (t?.status !== status) continue;
        if (!orderMap.has(t.id)) continue;
        t.sortOrder = orderMap.get(t.id);
      }
    },

    async fetchAll() {
      this.loading = true;
      this.error = "";
      try {
        const params = this.assigneeFilter ? { assignee: this.assigneeFilter } : {};
        const [tasksRes, assRes] = await Promise.all([
          api.get("/tasks", { params }),
          api.get("/assignees", { params: { all: 1 } }),
        ]);

        const tasks = tasksRes.data;
        if (Array.isArray(this.tasks) && this.tasks.length > 0) this.mergeTasks(tasks);
        else this.tasks = Array.isArray(tasks) ? tasks : [];

        this.assignees = assRes.data;
      } catch (e) {
        this.error = "データを取得できませんでした。";
      } finally {
        this.loading = false;
      }
    },

    async refreshAssignees() {
      try {
        const res = await api.get("/assignees", { params: { all: 1 } });
        this.assignees = res.data;
      } catch (e) {
        this.error = "担当者リストを取得できませんでした。";
      }
    },

    async createTask(payload) {
      this.error = "";
      try {
        const res = await api.post("/tasks", payload);
        const created = res.data;

        if (this.assigneeFilter && !this._matchesFilter(created)) {
          this.tasks = this.tasks.filter((t) => t.id !== created.id);
          await this.refreshAssignees();
          return created;
        }

        const idx = this.tasks.findIndex((t) => t.id === created.id);
        if (idx >= 0) Object.assign(this.tasks[idx], created);
        else this.tasks.push(created);

        await this.refreshAssignees();
        return created;
      } catch (e) {
        this.error = e?.response?.data?.message || "タスク作成に失敗しました。";
        throw e;
      }
    },

    async updateTask(id, payload) {
      this.error = "";
      try {
        const res = await api.put(`/tasks/${id}`, payload);
        const updated = res.data;

        if (this.assigneeFilter && !this._matchesFilter(updated)) {
          this.tasks = this.tasks.filter((t) => t.id !== updated.id);
          await this.refreshAssignees();
          return updated;
        }

        const idx = this.tasks.findIndex((t) => t.id === updated.id);
        if (idx >= 0) Object.assign(this.tasks[idx], updated);
        else this.tasks.push(updated);

        await this.refreshAssignees();
        return updated;
      } catch (e) {
        this.error = e?.response?.data?.message || "タスク更新に失敗しました。";
        throw e;
      }
    },

    async deleteTask(id) {
      this.error = "";
      try {
        await api.delete(`/tasks/${id}`);
        this.tasks = this.tasks.filter((t) => t.id !== id);
      } catch (e) {
        this.error = "削除に失敗しました。";
        throw e;
      }
    },

    async moveTaskAcross(id, toStatus, toIndex) {
      this.error = "";

      const nextStatus = String(toStatus || "").trim();
      if (!id || !["TODO", "DOING", "DONE"].includes(nextStatus)) return;

      const idx = this.tasks.findIndex((t) => t.id === id);
      const prev = idx >= 0 ? { ...this.tasks[idx] } : null;

      try {
        if (idx >= 0) {
          this.tasks[idx].status = nextStatus;
          this.tasks[idx].sortOrder = normalizeIndex(toIndex);
          this.tasks[idx].doneAt = nextStatus === "DONE" ? Date.now() : null;
        }

        const res = await api.post("/tasks/move", {
          id,
          toStatus: nextStatus,
          toIndex: normalizeIndex(toIndex),
        });

        const nextTasks = this._filterTasksForCurrentFilter(res.data?.tasks);
        if (Array.isArray(nextTasks) && nextTasks.length > 0) {
          this.mergeTasks(nextTasks);
        }
      } catch (e) {
        if (idx >= 0 && prev) Object.assign(this.tasks[idx], prev);
        this.error = e?.response?.data?.message || "移動に失敗しました。";
        throw e;
      }
    },

    async reorderTasks(status, orderedIds) {
      this.error = "";

      const s = String(status || "").trim();
      if (!["TODO", "DOING", "DONE"].includes(s)) return;
      if (!Array.isArray(orderedIds) || orderedIds.length === 0) return;

      const snapshot = this.tasks.map((t) => ({ id: t.id, sortOrder: t.sortOrder, status: t.status }));

      try {
        this._applyReorderLocal(s, orderedIds);

        const res = await api.post("/tasks/reorder", { status: s, orderedIds });

        const nextTasks = this._filterTasksForCurrentFilter(res.data?.tasks);
        if (Array.isArray(nextTasks) && nextTasks.length > 0) {
          this.mergeTasks(nextTasks);
        }
      } catch (e) {
        const map = new Map(snapshot.map((x) => [x.id, x]));
        for (const t of this.tasks) {
          const b = map.get(t.id);
          if (!b) continue;
          t.sortOrder = b.sortOrder;
          t.status = b.status;
        }
        this.error = e?.response?.data?.message || "並び順の更新に失敗しました。";
        throw e;
      }
    },

    setAssigneeFilter(name) {
      this.assigneeFilter = name;
      this.fetchAll();
    },

    async addAssignee(name) {
      this.error = "";
      try {
        const trimmed = String(name || "").trim();
        if (!trimmed || trimmed === "未設定") throw new Error("invalid");
        await api.post("/assignees", { name: trimmed });
        await this.refreshAssignees();
      } catch (e) {
        this.error = e?.response?.data?.message || "担当者の追加に失敗しました。";
        throw e;
      }
    },

    async deleteAssignee(name, forceUnassign = false) {
      this.error = "";
      try {
        await api.delete(`/assignees/${encodeURIComponent(name)}`, {
          data: { forceUnassign },
        });
        await this.fetchAll();
      } catch (e) {
        this.error = e?.response?.data?.message || "担当者の削除に失敗しました。";
        throw e;
      }
    },
  },
});
