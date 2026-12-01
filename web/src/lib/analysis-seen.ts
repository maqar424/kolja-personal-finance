// OPEN(O18): remembers on this device which month's analysis was already opened
// or dismissed, so the overview hint disappears afterwards.
const KEY = 'finanz.analysisSeen';

export function analysisSeen(month: string): boolean {
  try {
    return (localStorage.getItem(KEY) ?? '') >= month;
  } catch {
    return false;
  }
}

export function markAnalysisSeen(month: string): void {
  try {
    if ((localStorage.getItem(KEY) ?? '') < month) localStorage.setItem(KEY, month);
  } catch {
    // storage unavailable: the hint simply shows again
  }
}
