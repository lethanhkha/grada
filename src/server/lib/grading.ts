import { QuestionType } from "@prisma/client";

export function gradeObjectiveQuestion(input: {
  type: QuestionType;
  points: number;
  correctChoiceIds: string[];
  selectedChoiceIds: string[];
}): number {
  if (input.type === QuestionType.ESSAY) {
    return 0;
  }

  const correctSet = new Set(input.correctChoiceIds);
  const selectedSet = new Set(input.selectedChoiceIds);

  if (correctSet.size === 0 || selectedSet.size !== correctSet.size) {
    return 0;
  }

  for (const id of correctSet) {
    if (!selectedSet.has(id)) {
      return 0;
    }
  }
  return input.points;
}
