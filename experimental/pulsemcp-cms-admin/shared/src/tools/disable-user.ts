import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { z } from 'zod';
import { formatUserAccount } from '../format-user-account.js';
import type { ClientFactory } from '../server.js';

const PARAM_DESCRIPTIONS = {
  id: 'The numeric id of the user, from list_users.',
} as const;

const DisableUserSchema = z.object({
  id: z.number().int().positive().describe(PARAM_DESCRIPTIONS.id),
});

export function disableUser(_server: Server, clientFactory: ClientFactory) {
  return {
    name: 'disable_user',
    description: `WRITE: disable a person's account on pulsemcp.com. It takes effect immediately: the person is signed out everywhere (all their sessions end) and cannot sign in again.

It is reversible: enable_user lets them sign in again, although ended sessions do not come back. Nothing is deleted.

Check with get_user that the id is the person you mean, and only disable an account you were asked to disable. Admin accounts cannot be disabled; the API refuses with a 422.

Needs a Full Access key.`,
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'integer', minimum: 1, description: PARAM_DESCRIPTIONS.id },
      },
      required: ['id'],
    },
    handler: async (args: unknown) => {
      try {
        const { id } = DisableUserSchema.parse(args);
        const user = await clientFactory().setUserAccountDisabled(id, true);
        return {
          content: [
            {
              type: 'text',
              text: `DISABLED: user ${id} is signed out and cannot sign in. Use enable_user to reverse this.\n\n${formatUserAccount(user)}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error disabling user: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    },
  };
}
