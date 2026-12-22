import type { UserAccount } from './types.js';
import { encodeUntrusted } from './untrusted-text.js';

/** One account as text. People choose their own email address, so it is encoded. */
export function formatUserAccount(user: UserAccount): string {
  return [
    `## User ${user.id}`,
    `- email: ${encodeUntrusted(user.email)}`,
    `- status: ${user.status}`,
    `- admin: ${user.admin ? 'yes (cannot be disabled or deleted)' : 'no'}`,
    `- created: ${user.created_at}`,
    `- email confirmed: ${user.confirmed_at ?? 'no'}`,
    `- disabled: ${user.disabled_at ?? 'no'}`,
    `- last sign-in: ${user.last_sign_in_at ?? 'never'} (${user.sign_in_count} in total)`,
  ].join('\n');
}
