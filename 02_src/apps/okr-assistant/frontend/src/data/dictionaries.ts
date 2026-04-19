import type { ArtifactKind, ArtifactStatus, Level, Phase } from "@/types";
import type { BadgeStatus } from "@/components/primitives";

/**
 * Seed users — used by `NewContourModal` until backend exposes `/api/users`.
 * Keep IDs aligned with backend seed data.
 */
export interface SeedUser {
  id: number;
  display_name: string;
}

export const USERS: SeedUser[] = [
  { id: 1, display_name: "Елена Иванова" },
  { id: 2, display_name: "Дмитрий Петров" },
  { id: 3, display_name: "Админ" },
];

export interface LevelOption {
  value: Level;
  label: string;
}

export const LEVELS: LevelOption[] = [
  { value: "company", label: "Компания" },
  { value: "bu", label: "Бизнес-юнит" },
  { value: "team", label: "Команда" },
  { value: "function", label: "Функция" },
  { value: "project", label: "Проект" },
];

export const LEVEL_LABEL: Record<Level, string> = Object.fromEntries(
  LEVELS.map((l) => [l.value, l.label]),
) as Record<Level, string>;

export interface PhaseOption {
  value: Phase;
  label: string;
  description: string;
}

export const PHASES: PhaseOption[] = [
  {
    value: "context",
    label: "Контекст",
    description: "Миссия, приоритеты, ограничения",
  },
  {
    value: "objectives",
    label: "Цели",
    description: "Что важно на горизонт",
  },
  {
    value: "key_results",
    label: "Ключевые результаты",
    description: "Как мы поймём",
  },
  {
    value: "alignment",
    label: "Выравнивание",
    description: "Согласование",
  },
  {
    value: "cadence",
    label: "Каденция",
    description: "Ритм чекинов",
  },
  {
    value: "review",
    label: "Ревизия",
    description: "Финальная проверка",
  },
];

export const PHASE_LABEL: Record<Phase, string> = Object.fromEntries(
  PHASES.map((p) => [p.value, p.label]),
) as Record<Phase, string>;

export interface MetricTypeOption {
  value: "growth" | "achievement" | "share" | "binary";
  label: string;
}

export const METRIC_TYPES: MetricTypeOption[] = [
  { value: "growth", label: "Рост" },
  { value: "achievement", label: "Достижение" },
  { value: "share", label: "Доля" },
  { value: "binary", label: "Да/нет" },
];

export const METRIC_TYPE_LABEL: Record<MetricTypeOption["value"], string> =
  Object.fromEntries(METRIC_TYPES.map((m) => [m.value, m.label])) as Record<
    MetricTypeOption["value"],
    string
  >;

export const ARTIFACT_KIND_LABEL: Record<ArtifactKind, string> = {
  context: "Контекст",
  objective: "Objective",
  key_result: "Key Result",
  initiative: "Инициатива",
  cadence: "Каденция",
  checkpoint: "Чекпоинт",
  annotation: "Аннотация",
};

export const STATUS_LABELS: Record<ArtifactStatus, string> = {
  draft: "Черновик",
  progress: "В работе",
  done: "Готово",
  risk: "Риск",
};

/** Maps artifact status → badge variant understood by <Badge>. */
export const STATUS_BADGE_MAP: Record<ArtifactStatus, BadgeStatus> = {
  draft: "draft",
  progress: "progress",
  done: "done",
  risk: "risk",
};

/**
 * Pluralize a Russian noun for a given count.
 * plural(1, "контур", "контура", "контуров") → "контур"
 * plural(2, ...) → "контура"
 * plural(5, ...) → "контуров"
 */
export function plural(
  n: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(n) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}
