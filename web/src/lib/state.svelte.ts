import type { OverviewDto } from '@finanz/shared';

/** Connection state, shown as a banner when the Pi cannot be reached. */
export const connection = $state({ offline: false });

/**
 * Last loaded overview. The overview page renders it immediately and then
 * reloads; `highlightId` marks the category that just changed (e.g. a new
 * expense), so its card is scrolled into view and briefly highlighted.
 */
export const overviewCache = $state<{ data: OverviewDto | null; highlightId: number | null }>({
  data: null,
  highlightId: null,
});

/** Short confirmation message ("toast"). */
export const toast = $state<{ text: string | null; id: number }>({ text: null, id: 0 });

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(text: string) {
  toast.text = text;
  toast.id++;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.text = null), 2600);
}
