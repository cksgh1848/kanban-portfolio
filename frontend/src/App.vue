<template>
  <div class="min-h-screen bg-gray-50 overflow-x-hidden">
    <div class="w-full px-6 py-6 flex flex-col min-w-0 min-h-screen">
      <div class="flex items-center justify-between gap-4 min-w-0">
        <h1 class="text-2xl font-bold">Kanban Board</h1>

        <div class="flex items-center gap-3">
          <AssigneeFilter :assignees="activeAssignees" v-model="assigneeFilter" />
          <button class="px-4 py-2 rounded-xl bg-black text-white" @click="openCreate">
            + タスク作成
          </button>
        </div>
      </div>

      <p v-if="store.error" class="mt-3 text-sm text-red-600">{{ store.error }}</p>
      <p v-if="store.loading" class="mt-3 text-sm text-gray-600">読み込み中...</p>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6 w-full min-w-0 items-stretch flex-1">
        <BoardColumn
          title="TO DO"
          status="TODO"
          :items="todoList"
          @dropped="onDropped"
          @delete="confirmDelete"
          @edit="openEdit"
        />
        <BoardColumn
          title="DOING"
          status="DOING"
          :items="doingList"
          @dropped="onDropped"
          @delete="confirmDelete"
          @edit="openEdit"
        />
        <BoardColumn
          title="DONE"
          status="DONE"
          :items="doneList"
          @dropped="onDropped"
          @delete="confirmDelete"
          @edit="openEdit"
        />
      </div>
    </div>

    <TaskModal
      v-if="modalOpen"
      :mode="modalMode"
      :task="editingTask"
      :assignees="activeAssignees"
      :error="modalError"
      @close="closeModal"
      @submit="submitModal"
      @openAssigneeManager="manageOpen = true"
    />

    <AssigneeManagerModal v-if="manageOpen" @close="manageOpen = false" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useTaskStore } from "./stores/taskStore";
import BoardColumn from "./components/BoardColumn.vue";
import TaskModal from "./components/TaskModal.vue";
import AssigneeFilter from "./components/AssigneeFilter.vue";
import AssigneeManagerModal from "./components/AssigneeManagerModal.vue";

const store = useTaskStore();

const manageOpen = ref(false);

const FILTER_KEY = "kanban_assignee_filter";
const assigneeFilter = ref(localStorage.getItem(FILTER_KEY) || "");

const modalOpen = ref(false);
const modalMode = ref("create");
const editingTask = ref(null);
const modalError = ref("");

onMounted(() => {
  store.setAssigneeFilter(assigneeFilter.value);
});

watch(assigneeFilter, (v) => {
  localStorage.setItem(FILTER_KEY, v || "");
  store.setAssigneeFilter(v || "");
});

const todoList = computed(() => store.todo);
const doingList = computed(() => store.doing);
const doneList = computed(() => store.done);
const activeAssignees = computed(() => store.activeAssigneeNames);

function openCreate() {
  modalMode.value = "create";
  editingTask.value = null;
  modalError.value = "";
  modalOpen.value = true;
}

function openEdit(task) {
  modalMode.value = "edit";
  editingTask.value = task;
  modalError.value = "";
  modalOpen.value = true;
}

function closeModal() {
  modalOpen.value = false;
  editingTask.value = null;
  modalError.value = "";
}

async function submitModal(payload) {
  modalError.value = "";
  try {
    if (modalMode.value === "edit" && editingTask.value?.id) {
      await store.updateTask(editingTask.value.id, payload);
    } else {
      await store.createTask(payload);
    }
    closeModal();
  } catch (e) {
    modalError.value =
      store.error ||
      e?.response?.data?.message ||
      "処理に失敗しました。入力内容をご確認ください。";
  }
}

async function confirmDelete(id) {
  const ok = window.confirm("このタスクを削除しますか？");
  if (!ok) return;
  await store.deleteTask(id);
}

let queue = Promise.resolve();

function onDropped(payload) {
  queue = queue
    .then(async () => {
      if (payload?.type === "across") {
        await store.moveTaskAcross(payload.id, payload.toStatus, payload.toIndex);
        return;
      }
      if (payload?.type === "reorder") {
        await store.reorderTasks(payload.status, payload.orderedIds);
      }
    })
    .catch(() => {});
}
</script>
