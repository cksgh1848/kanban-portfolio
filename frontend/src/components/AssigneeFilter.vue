<template>
  <div class="flex items-center gap-2">
    <select
      class="border rounded-xl px-3 py-2"
      :value="modelValue"
      @change="$emit('update:modelValue', $event.target.value)"
    >
      <option value="">全員</option>
      <option value="未設定">未設定</option>

      <option
        v-if="
          modelValue &&
          modelValue !== '未設定' &&
          !assignees.includes(modelValue)
        "
        :value="modelValue"
      >
        {{ modelValue }}
      </option>

      <option v-for="a in assignees" :key="a" :value="a">
        {{ a }}
      </option>
    </select>
  </div>
</template>

<script setup>
defineProps({
  assignees: { type: Array, default: () => [] },
  modelValue: { type: String, default: "" },
});
defineEmits(["update:modelValue"]);
</script>
