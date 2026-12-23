import { Injectable, computed, signal } from '@angular/core';
import { Subject } from 'rxjs';

export interface UserProfile {
  id: string;
  name: string;
}

interface UsersState {
  users: UserProfile[];
  currentId: string | null;
}

export const USERS_STORAGE_KEY = 'student-planner.users.v1';

// Data saved before profiles existed; the first profile created on this browser adopts it.
const LEGACY_DATA_KEYS = ['student-planner.tasks.v1', 'student-planner.schedule.v1'];

/**
 * Local profiles on this browser (no passwords, no server): who is signed in, and the
 * per-user storage keys that keep each person's tasks and schedule apart.
 */
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly state = signal<UsersState>(loadState());

  readonly users = computed(() => this.state().users);
  readonly current = computed(() => this.state().users.find(u => u.id === this.state().currentId) ?? null);

  /** Emits after the signed-in user changes (sign in, switch, sign out) so data services can reload. */
  readonly changed$ = new Subject<UserProfile | null>();

  /** Signs in by name: an existing profile (name match ignores case) or a new one. Returns null for a blank name. */
  signIn(name: string): UserProfile | null {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) return null;

    const { users } = this.state();
    let user = users.find(u => sameName(u.name, clean));
    if (!user) {
      user = { id: crypto.randomUUID(), name: clean };
      if (!users.length) adoptLegacyData(user.id);
    }
    this.setState({ users: users.includes(user) ? users : [...users, user], currentId: user.id });
    return user;
  }

  signOut(): void {
    this.setState({ ...this.state(), currentId: null });
  }

  /** Renames the signed-in profile. Fails for a blank name or one another profile already uses. */
  rename(name: string): boolean {
    const me = this.current();
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!me || !clean || this.users().some(u => u.id !== me.id && sameName(u.name, clean))) return false;
    const users = this.users().map(u => (u.id === me.id ? { ...u, name: clean } : u));
    this.state.set({ ...this.state(), users });
    saveState(this.state());
    return true;
  }

  /** `base` scoped to the signed-in user, or null when nobody is signed in (nothing to read or write). */
  storageKey(base: string): string | null {
    const id = this.state().currentId;
    return id ? `${base}:${id}` : null;
  }

  private setState(next: UsersState) {
    const before = this.state().currentId;
    this.state.set(next);
    saveState(next);
    if (next.currentId !== before) this.changed$.next(this.current());
  }
}

function sameName(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;
}

function loadState(): UsersState {
  try {
    const parsed = JSON.parse(localStorage.getItem(USERS_STORAGE_KEY) ?? 'null') as Partial<UsersState> | null;
    const users = Array.isArray(parsed?.users)
      ? parsed.users.filter((u): u is UserProfile =>
          typeof u?.id === 'string' && !!u.id && typeof u?.name === 'string' && !!u.name.trim())
      : [];
    const currentId = users.some(u => u.id === parsed?.currentId) ? parsed!.currentId! : null;
    return { users, currentId };
  } catch {
    console.warn('Saved profiles were unreadable and have been ignored.');
    return { users: [], currentId: null };
  }
}

function saveState(state: UsersState) {
  try {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    console.warn('Profiles could not be saved to this browser.');
  }
}

function adoptLegacyData(userId: string) {
  try {
    for (const key of LEGACY_DATA_KEYS) {
      const value = localStorage.getItem(key);
      if (value === null) continue;
      localStorage.setItem(`${key}:${userId}`, value);
      localStorage.removeItem(key);
    }
  } catch {
    // Storage blocked: the new profile simply starts empty.
  }
}
