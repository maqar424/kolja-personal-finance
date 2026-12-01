/** True if the user asked the OS for reduced motion. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Duration helper: 0 when reduced motion is requested. */
export function motion(ms: number): number {
  return prefersReducedMotion() ? 0 : ms;
}
