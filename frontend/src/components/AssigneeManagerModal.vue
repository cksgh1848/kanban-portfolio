<template>
  <div class="fixed inset-0 bg-black/40 flex items-center justify-center p-4" @click.self="$emit('close')">
    <div class="w-full max-w-lg bg-white rounded-2xl shadow p-6">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-xl font-semibold">担当者管理</h2>
        <button class="text-gray-500 hover:text-gray-800" @click="$emit('close')">✕</button>
      </div>

      <div class="flex gap-2 mb-4">
        <input
          v-model="newName"
          class="border rounded-xl p-3 flex-1"
          placeholder="担当者名を追加（例：田中）"
          @keydown.enter="add"
        />
        <button class="px-4 py-2 rounded-xl bg-black text-white" @click="add">
          追加
        </button>
      </div>

      <p v-if="error" class="text-sm text-red-600 mb-3">{{ error }}</p>

      <div>
        <h3 class="text-sm font-semibold text-gray-700 mb-2">担当者一覧</h3>

        <div v-if="list.length === 0" class="text-sm text-gray-500">（なし）</div>

        <ul class="space-y-2">
          <li
            v-for="a in list"
            :key="a.name"
            class="flex items-center justify-between border rounded-xl px-3 py-2 bg-white"
          >
            <div class="min-w-0">
              <div class="text-sm truncate">{{ a.name }}</div>
              <div v-if="!a.active" class="text-xs text-gray-400">（無効）</div>
            </div>

            <button
              class="px-3 py-1 rounded-xl border hover:bg-gray-100 text-sm"
              type="button"
              title="削除"
              @click="remove(a.name)"
            >
              削除
            </button>
          </li>
        </ul>
      </div>

      <div class="flex justify-end gap-2 pt-5">
        <button class="px-4 py-2 rounded-xl border" @click="$emit('close')">
          閉じる
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { useTaskStore } from "../stores/taskStore";

const store = useTaskStore();
const newName = ref("");
const error = ref("");

const list = computed(() => store.allAssignees.filter((x) => x?.name && x.name !== "未設定"));

async function add() {
  error.value = "";
  const name = String(newName.value || "").trim();

  if (!name) {
    error.value = "担当者名を入力してください。";
    return;
  }
  if (name === "未設定") {
    error.value = "「未設定」は担当者として追加できません。";
    return;
  }

  try {
    await store.addAssignee(name);
    newName.value = "";
  } catch (e) {
    error.value = store.error || "担当者の追加に失敗しました。";
  }
}

async function remove(name) {
  error.value = "";

  const ok = window.confirm("この担当者を削除しますか？");
  if (!ok) return;

  try {
    await store.deleteAssignee(name, false);
  } catch (e) {
    const status = e?.response?.status;
    const hasTasks = e?.response?.data?.hasTasks;

    if (status === 409 && hasTasks) {
      const ok2 = window.confirm(
        "この担当者に紐づくタスクがあります。\n削除すると、関連タスクの担当者を『未設定』に変更しますか？"
      );
      if (!ok2) return;

      try {
        await store.deleteAssignee(name, true);
      } catch (e2) {
        error.value = store.error || "担当者の削除に失敗しました。";
      }
      return;
    }

    error.value = store.error || "担当者の削除に失敗しました。";
  }
}
</script>
