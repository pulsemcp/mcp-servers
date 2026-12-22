import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { z } from 'zod';
import { formatUserAccount } from '../format-user-account.js';
import type { ClientFactory } from '../server.js';

const PARAM_DESCRIPTIONS = {
  id: 'The numeric id of the user, from list_users.',
} as const;

const EnableUserSchema = z.object({
  id: z.number().int().positive().describe(PARAM_DESCRIPTIONS.id),
});

export function enableUser(_server: Server, clientFactory: ClientFactory) {
  return {
    name: 'enable_user',
    description: `WRITE: enable a disabled account on pulsemcp.com, so the person can sign in again. This reverses disable_user. It does not restore ended sessions, confirm an email address, or change what the person may do.

Check with get_user that the id is the person you mean.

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
        const { id } = EnableUserSchema.parse(args);
        const user = await clientFactory().setUserAccountDisabled(id, false);
        return {
          content: [
            {
              type: 'text',
              text: `ENABLED: user ${id} is no longer disabled.\n\n${formatUserAccount(user)}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error enabling user: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    },
  };
}
