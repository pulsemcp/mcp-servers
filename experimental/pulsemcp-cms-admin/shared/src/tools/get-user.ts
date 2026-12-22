import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { z } from 'zod';
import { formatUserAccount } from '../format-user-account.js';
import type { ClientFactory } from '../server.js';

const PARAM_DESCRIPTIONS = {
  id: 'The numeric id of the user, from list_users.',
} as const;

const GetUserSchema = z.object({
  id: z.number().int().positive().describe(PARAM_DESCRIPTIONS.id),
});

export function getUser(_server: Server, clientFactory: ClientFactory) {
  return {
    name: 'get_user',
    description: `Get one person's account on pulsemcp.com by id: email address, status, and sign-in history.

The result contains personal data. Use it only for the task at hand, and do not copy the email address into public places.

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
        const { id } = GetUserSchema.parse(args);
        const user = await clientFactory().getUserAccount(id);
        return { content: [{ type: 'text', text: formatUserAccount(user) }] };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error getting user: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    },
  };
}
