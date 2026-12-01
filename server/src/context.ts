import { berlinDate } from '@finanz/shared';
import type { Repo } from './repo';

export interface AppContext {
  repo: Repo;
  /** Current instant; injectable for tests. */
  now: () => Date;
  /** Today in Europe/Berlin ('YYYY-MM-DD'). */
  today: () => string;
}

export function createContext(repo: Repo, now: () => Date = () => new Date()): AppContext {
  return { repo, now, today: () => berlinDate(now()) };
}
