<template>
  <div class="bg-gray-100 rounded-2xl p-4 w-full min-w-0 h-full flex flex-col">
    <div class="flex items-center justify-between mb-3 min-w-0 flex-shrink-0">
      <h3 class="font-semibold min-w-0 break-words">{{ title }}</h3>
      <span class="text-xs text-gray-500 flex-shrink-0">{{ localItems.length }}</span>
    </div>

    <draggable
      v-model="localItems"
      item-key="id"
      :group="{ name: 'tasks', pull: true, put: true }"
      class="space-y-3 w-full min-w-0 flex-1 pb-2 kanban-scroll"
      :animation="150"
      :fallback-tolerance="5"
      :scroll="false"
      @start="onStart"
      @end="onEnd"
      @change="onChange"
    >
      <template #item="{ element }">
        <div class="cursor-grab active:cursor-grabbing">
          <TaskCard
            :task="element"
            @delete="$emit('delete', $event)"
            @edit="$emit('edit', $event)"
          />
        </div>
      </template>
    </draggable>
  </div>
</template>

<script setup>
import { ref, watch } from "vue";
import draggable from "vuedraggable";
import TaskCard from "./TaskCard.vue";
import { useTaskStore } from "../stores/taskStore";

const props = defineProps({
  title: String,
  status: String,
  items: Array,
});

defineEmits(["delete", "edit"]);

const store = useTaskStore();

const localItems = ref([]);
const dragging = ref(false);
const syncing = ref(false);

function sameIdSet(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  const s = new Set(a.map((x) => x?.id));
  for (const x of b) if (!s.has(x?.id)) return false;
  return true;
}

watch(
  () => props.items,
  (v) => {
    if (dragging.value || syncing.value) return;

    const next = Array.isArray(v) ? [...v] : [];

    if (localItems.value.length === 0) {
      localItems.value = next;
      return;
    }

    if (!sameIdSet(localItems.value, next)) {
      localItems.value = next;
      return;
    }

    const map = new Map(next.map((t) => [t.id, t]));
    localItems.value = localItems.value.map((t) => map.get(t.id) || t);
  },
  { immediate: true }
);

function onStart() {
  dragging.value = true;
}

function onEnd() {
  dragging.value = false;
}

async function onChange(evt) {
  if (!evt) return;

  try {
    syncing.value = true;

    if (evt.added?.element?.id) {
      const id = evt.added.element.id;
      const toIndex = Number.isFinite(Number(evt.added.newIndex)) ? Number(evt.added.newIndex) : 0;
      await store.moveTaskAcross(id, props.status, toIndex);
      return;
    }

    if (evt.moved) {
      const orderedIds = localItems.value.map((t) => t.id).filter(Boolean);
      await store.reorderTasks(props.status, orderedIds);
      return;
    }
  } finally {
    syncing.value = false;
  }
}
</script>
