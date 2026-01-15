<template>
  <div class="bg-white rounded-2xl shadow p-4 border w-full overflow-hidden">
    <div class="flex justify-between items-center gap-2 relative min-w-0" ref="cardEl">
      <div class="font-semibold leading-snug min-w-0 break-words whitespace-pre-wrap">
        {{ task.title }}
      </div>

      <button
        class="text-gray-400 hover:text-gray-700 px-1.5 py-0.5 rounded-md flex-shrink-0"
        type="button"
        aria-label="メニュー"
        title="メニュー"
        @click.stop="toggleMenu"
        @mousedown.stop
      >
        ︙
      </button>

      <div
        v-if="menuOpen"
        class="absolute right-0 top-full mt-1 z-10 bg-white border rounded-xl shadow-md overflow-hidden"
        @click.stop
      >
        <button
          class="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
          type="button"
          @click="onEdit"
        >
          編集
        </button>
        <button
          class="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
          type="button"
          @click="onDelete"
        >
          削除
        </button>
      </div>
    </div>

    <div class="text-sm text-gray-600 mt-2 whitespace-pre-wrap break-words">
      {{ task.detail }}
    </div>

    <div class="text-xs text-gray-500 mt-3">
      担当者:
      <span class="font-medium">
        {{ task.assignee || "未設定" }}
      </span>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";

const props = defineProps({ task: Object });
const emit = defineEmits(["delete", "edit"]);

const menuOpen = ref(false);
const cardEl = ref(null);

function toggleMenu() {
  menuOpen.value = !menuOpen.value;
}

function onEdit() {
  menuOpen.value = false;
  emit("edit", props.task);
}

function onDelete() {
  menuOpen.value = false;
  emit("delete", props.task.id);
}

function handleDocClick(e) {
  if (!cardEl.value) return;
  if (!cardEl.value.contains(e.target)) {
    menuOpen.value = false;
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocClick);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleDocClick);
});
</script>
