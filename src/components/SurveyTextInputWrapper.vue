<script setup lang="ts">
import { computed } from "vue";
import PersianDateTimePicker from "./PersianDateTimePicker.vue";
import { getOriginalTextInputComponent } from "../utils/registerPersianDatePicker";
import { isDateTimeQuestion } from "../utils/dateTimeQuestion";

defineOptions({
  inheritAttrs: false,
});

const props = defineProps<{
  question?: any;
  getRef?: (el: any) => void;
}>();

const isDateTime = computed(() => isDateTimeQuestion(props.question));

const originalComponent = getOriginalTextInputComponent();
</script>

<template>
  <PersianDateTimePicker
    v-if="isDateTime"
    :question="question"
    :get-ref="getRef"
  />
  <component
    :is="originalComponent"
    v-else-if="originalComponent"
    :question="question"
    :get-ref="getRef"
  />
</template>
