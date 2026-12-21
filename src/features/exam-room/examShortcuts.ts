export type ExamQuestionKind = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "ESSAY";

export function parseChoiceNumberKey(key: string): number | null {
  if (!/^[1-9]$/.test(key)) return null;
  return Number(key) - 1;
}

export function applyChoiceShortcut(
  questionType: ExamQuestionKind,
  currentSelectedIds: string[],
  choiceId: string
): string[] | null {
  if (questionType === "ESSAY") {
    return null;
  }
  if (questionType === "MULTIPLE_CHOICE") {
    if (currentSelectedIds.includes(choiceId)) {
      return currentSelectedIds.filter((id) => id !== choiceId);
    }
    return [...currentSelectedIds, choiceId];
  }
  return [choiceId];
}
