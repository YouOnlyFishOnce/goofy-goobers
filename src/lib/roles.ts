import type { AppRole } from './types';

export const ROLES: { role: AppRole; label: string; description: string }[] = [
  { role: 'user', label: 'Member', description: 'Plays objectives' },
  { role: 'taskmaster', label: 'Taskmaster', description: 'Creates and edits objectives' },
  { role: 'admin', label: 'Admin', description: 'Everything, plus users, categories and scoring' },
];

export function roleLabel(role: AppRole | undefined) {
  return ROLES.find((r) => r.role === role)?.label ?? 'Member';
}

/** Mirrors public.can_manage_objectives(); the database enforces it. */
export function canManageObjectives(role: AppRole | undefined) {
  return role === 'taskmaster' || role === 'admin';
}

export function isAdmin(role: AppRole | undefined) {
  return role === 'admin';
}
