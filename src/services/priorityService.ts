import type { ComplaintSeverity } from '../types';

export function getBaseScoreForSeverity(severity: ComplaintSeverity): number {
  switch (severity) {
    case 'Low':
      return 10;
    case 'Medium':
      return 30;
    case 'High':
      return 60;
    case 'Critical':
      return 80;
  }
}

export function getPriorityLabelFromScore(score: number): ComplaintSeverity {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 30) return 'Medium';
  return 'Low';
}

/**
 * Transparent rule-based scoring matching firestore.rules isValidPriority:
 * Base (Low=10, Medium=30, High=60, Critical=80) + min(matchCount * 5, 20), capped at 100.
 */
export function calculatePriority(
  severity: ComplaintSeverity,
  duplicateMatchCount: number
): { score: number; label: ComplaintSeverity; boost: number } {
  const base = getBaseScoreForSeverity(severity);
  const clampedCount = Math.max(0, Math.min(duplicateMatchCount, 4));
  const boost = clampedCount * 5;
  const score = Math.min(100, base + boost);
  return {
    score,
    label: getPriorityLabelFromScore(score),
    boost,
  };
}
