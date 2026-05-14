const GRADE_TO_SCORE: Record<string, number> = {
  DS: 100,
  VNDS: 95,
  '9.5/10': 95,
  '9/10': 90,
  '8.5/10': 85,
  '8/10': 80,
  '7.5/10': 75,
  '7/10': 70,
  '6/10': 60,
  Beater: 50,
};

export function gradeToScore(grade: string): number {
  return GRADE_TO_SCORE[grade] ?? 70;
}

export const VALID_GRADES = Object.keys(GRADE_TO_SCORE);
