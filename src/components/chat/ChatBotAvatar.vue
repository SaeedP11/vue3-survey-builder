<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Bot } from "lucide-vue-next";
import { useIconPicker } from "../../provider/iconPickerKey";

/** The chat's bot: an image by its address, an icon by its name (drawn by the host), or the robot for want of either. */
const props = withDefaults(defineProps<{ avatar?: string; size?: "sm" | "md" }>(), { avatar: "", size: "sm" });

const { icon } = useIconPicker();

const source = computed(() => props.avatar.trim());
// `lucide:bot` is an icon; an address has slashes after its colon, or no colon at all.
const isIcon = computed(() => /^[a-z0-9-]+:[a-z0-9-]+$/i.test(source.value));

const hasFailed = ref(false);
watch(source, () => (hasFailed.value = false));
const isImage = computed(() => !!source.value && !isIcon.value && !hasFailed.value);

const iconClass = computed(() => (props.size === "md" ? "w-4 h-4" : "w-3.5 h-3.5"));
</script>

<template>
  <span
    class="survey-chat-avatar-bot flex shrink-0 items-center justify-center overflow-hidden rounded-full"
    :class="size === 'md'
      ? 'w-8 h-8 bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300'
      : 'w-6 h-6 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'"
    aria-hidden="true"
  >
    <img v-if="isImage" :src="source" alt="" class="w-full h-full object-cover" @error="hasFailed = true" />
    <component :is="icon" v-else-if="icon && isIcon" :name="source" :class="iconClass" />
    <Bot v-else :class="iconClass" />
  </span>
</template>
