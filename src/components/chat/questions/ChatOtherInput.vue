<script setup lang="ts">
import useLocalI18n from "../../../composables/useLocalI18n";
import { chat } from "../../../locales/index";

/** Where the user types what their "Other" answer is. */
const text = defineModel<string>({ required: true });
const emit = defineEmits<{ confirm: [] }>();

const { t } = useLocalI18n(chat);
</script>

<template>
  <input
    v-model="text"
    type="text"
    dir="auto"
    data-fb-chat-other
    :placeholder="t('otherPlaceholder')"
    :aria-label="t('otherPlaceholder')"
    class="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
    @keydown.enter.prevent="emit('confirm')"
  />
</template>
