<script setup lang="ts">
import type { QuestionTextModel } from "survey-core";
import PersianDateTimePicker from "../../PersianDateTimePicker.vue";

type StorageFormat = "jalali" | "gregorian";

/** The picker's calendar in the tray: a day (or Apply, where there is a time) answers the question. */
const props = defineProps<{ question: QuestionTextModel }>();
const emit = defineEmits<{ submit: [value: string] }>();

const dateFormat =
  (props.question as { dateFormat?: StorageFormat }).dateFormat ||
  (props.question.survey as { dateFormat?: StorageFormat } | null)?.dateFormat;
const mode = props.question.inputType as "date" | "datetime" | "datetime-local" | "time";

function choose(value: string) {
  if (value) emit("submit", value);
}
</script>

<template>
  <PersianDateTimePicker
    class="pt-2"
    inline
    :mode="mode"
    :date-format="dateFormat"
    :model-value="question.value"
    :min="question.renderedMin"
    :max="question.renderedMax"
    @change="choose"
  />
</template>
