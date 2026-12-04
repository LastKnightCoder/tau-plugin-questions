/**
 * 在 activate 中声明问题插件的实体类型与记录集合；停用时由宿主自动撤销。
 */
import type { JsonValue, PluginContext, PluginIcon, PluginStoredValue } from "@tau/plugins";
import {
  ANSWER_INDEXES,
  ANSWER_KIND,
  EVENT_INDEXES,
  EVENTS,
  GROUP_INDEXES,
  GROUPS,
  QUESTION_INDEXES,
  QUESTION_KIND,
} from "./model";

export function migrateQuestionValue(input: PluginStoredValue) {
  if (input.version !== 0) throw new Error("未知的问题资料版本，原值保留");
  const value: unknown = JSON.parse(input.raw, (_key, item) => {
    if (typeof item === "number" && Number.isInteger(item) && !Number.isSafeInteger(item))
      throw new Error("问题旧资料含超出精度的整数，原值保留");
    return item;
  });
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("问题旧资料不是对象，原值保留");
  return { value: value as Record<string, JsonValue> };
}

export function registerQuestionSchema(
  context: Pick<PluginContext, "entities" | "records">,
  options: { page: string; questionIcon: PluginIcon; answerIcon: PluginIcon }
) {
  context.entities.registerKind({
    kind: QUESTION_KIND,
    label: "问题",
    icon: options.questionIcon,
    open: { page: options.page, params: entity => ({ selectedId: entity.id }) },
    indexes: QUESTION_INDEXES,
    storage: { version: 1, references: [{ path: ["groupId"], kind: "record" }], migrate: migrateQuestionValue },
  });
  context.entities.registerKind({
    kind: ANSWER_KIND,
    label: "独立答案",
    icon: options.answerIcon,
    open: {
      page: options.page,
      params: (entity): Record<string, string> =>
        typeof entity.meta.questionId === "string"
          ? { selectedId: entity.meta.questionId, answer: entity.id }
          : {},
    },
    indexes: ANSWER_INDEXES,
    storage: { version: 1, references: [
      { path: ["questionId"], kind: "plugin-entity" },
      { path: ["projections", "*"], kind: "entity" },
    ], migrate: migrateQuestionValue },
  });
  context.records.registerCollection({ name: GROUPS, indexes: GROUP_INDEXES,
    storage: { version: 1, migrate: migrateQuestionValue } });
  context.records.registerCollection({ name: EVENTS, indexes: EVENT_INDEXES,
    storage: { version: 1, references: [
      { path: ["questionId"], kind: "plugin-entity" }, { path: ["ref"], kind: "entity" },
    ], migrate: migrateQuestionValue } });
}
