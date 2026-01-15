<template>
  <div class="fixed inset-0 bg-black/40 flex items-center justify-center p-4" @click.self="$emit('close')">
    <div class="w-full max-w-lg bg-white rounded-2xl shadow p-6">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-xl font-semibold">{{ headerText }}</h2>
        <button class="text-gray-500 hover:text-gray-800" @click="$emit('close')">✕</button>
      </div>

      <div class="space-y-4">
        <div>
          <label class="text-sm text-gray-600">タイトル</label>
          <input v-model="title" class="mt-1 w-full border rounded-xl p-3" placeholder="タイトル" />
        </div>

        <div>
          <label class="text-sm text-gray-600">詳細</label>
          <textarea v-model="detail" class="mt-1 w-full border rounded-xl p-3 min-h-28" placeholder="詳細内容"></textarea>
        </div>

        <div>
          <div class="flex items-center justify-between">
            <label class="text-sm text-gray-600">担当者</label>
            <button
              type="button"
              class="text-sm text-gray-600 underline hover:text-black"
              @click="$emit('openAssigneeManager')"
            >
              管理
            </button>
          </div>

          <select v-model="assignee" class="mt-1 w-full border rounded-xl p-3">
            <option value="" disabled>選択してください</option>
            <option value="未設定">未設定</option>
            <option v-for="a in assigneesForSelect" :key="a" :value="a">{{ a }}</option>
          </select>
        </div>

        <p v-if="props.error || localError" class="text-sm text-red-600 whitespace-pre-line">
          {{ props.error || localError }}
        </p>

        <div class="flex justify-end gap-2 pt-2">
          <button class="px-4 py-2 rounded-xl border" @click="$emit('close')">キャンセル</button>
          <button class="px-4 py-2 rounded-xl bg-black text-white" @click="submit">
            {{ submitText }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";

const props = defineProps({
  mode: { type: String, default: "create" },
  task: { type: Object, default: null },
  assignees: { type: Array, default: () => [] },
  error: { type: String, default: "" },
});
const emit = defineEmits(["close", "submit", "openAssigneeManager"]);

const title = ref("");
const detail = ref("");
const assignee = ref("");
const localError = ref("");

const headerText = computed(() => (props.mode === "edit" ? "タスク編集" : "タスク作成"));
const submitText = computed(() => (props.mode === "edit" ? "保存" : "作成"));

const assigneesForSelect = computed(() => {
  const cleaned = (props.assignees || []).filter((a) => a && a !== "未設定");
  return Array.from(new Set(cleaned));
});

watch(
  () => [props.mode, props.task],
  ([mode, t]) => {
    if (mode === "edit" && t) {
      title.value = String(t.title ?? "");
      detail.value = String(t.detail ?? "");
      assignee.value = String(t.assignee ?? "");
    } else {
      title.value = "";
      detail.value = "";
      assignee.value = "";
    }
    localError.value = "";
  },
  { immediate: true }
);

function submit() {
  localError.value = "";
  if (!title.value || !detail.value || !assignee.value) {
    localError.value = "全項目を入力してください。";
    return;
  }
  emit("submit", { title: title.value, detail: detail.value, assignee: assignee.value });
}
</script>
