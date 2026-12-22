import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { z } from 'zod';
import { requestConfirmation, createConfirmationSchema } from '@pulsemcp/mcp-elicitation';
import { readCmsAdminElicitationConfig } from '../elicitation-config.js';
import { formatUserAccount } from '../format-user-account.js';
import type { ClientFactory } from '../server.js';

const PARAM_DESCRIPTIONS = {
  id: 'The numeric id of the one user to delete, from list_users.',
  email:
    'The email address of that same account. Nothing is deleted unless it matches the id, so a mistyped id cannot delete someone else.',
} as const;

const DeleteUserSchema = z.object({
  id: z.number().int().positive().describe(PARAM_DESCRIPTIONS.id),
  email: z.string().trim().min(1).describe(PARAM_DESCRIPTIONS.email),
});

export function deleteUser(server: Server, clientFactory: ClientFactory) {
  return {
    name: 'delete_user',
    description: `DESTRUCTIVE: permanently delete one person's account on pulsemcp.com. This cannot be undone.

To stop someone signing in, use disable_user instead: it can be reversed. Delete only when you were asked to delete this account.

Give both the id and the email address of the account; if they do not belong together, nothing is deleted. Each call deletes one account. Admin accounts cannot be deleted; the API refuses with a 422. An unknown id gives a 404.

By default the user has to approve each deletion through MCP elicitation before it is sent.

Returns the deleted account's id, created_at and confirmed_at. Needs a Full Access key.`,
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'integer', minimum: 1, description: PARAM_DESCRIPTIONS.id },
        email: { type: 'string', description: PARAM_DESCRIPTIONS.email },
      },
      required: ['id', 'email'],
    },
    handler: async (args: unknown) => {
      try {
        const { id, email } = DeleteUserSchema.parse(args);
        const client = clientFactory();

        const user = await client.getUserAccount(id);
        if (user.email.toLowerCase() !== email.toLowerCase()) {
          return {
            content: [
              {
                type: 'text',
                text: `NOT DELETED: user ${id} has a different email address from the one given. Find the right account with list_users.`,
              },
            ],
            isError: true,
          };
        }

        const elicitation = readCmsAdminElicitationConfig();
        if (elicitation.destructiveElicitationEnabled) {
          const confirmation = await requestConfirmation(
            {
              server,
              message: `About to PERMANENTLY DELETE this account on pulsemcp.com. This cannot be undone.\n\n${formatUserAccount(user)}\n`,
              requestedSchema: createConfirmationSchema(
                'Delete this account?',
                'Confirm that you want to permanently delete this account.'
              ),
              meta: { 'com.pulsemcp/tool-name': 'delete_user' },
            },
            elicitation.base
          );

          if (confirmation.action === 'expired') {
            return {
              content: [
                {
                  type: 'text',
                  text: `NOT DELETED: the confirmation for user ${id} expired. Try again.`,
                },
              ],
              isError: true,
            };
          }
          if (confirmation.action !== 'accept' || confirmation.content?.confirm === false) {
            return {
              content: [
                { type: 'text', text: `NOT DELETED: the deletion of user ${id} was not approved.` },
              ],
            };
          }
        }

        const deleted = await client.deleteUserAccount(id);
        return {
          content: [
            {
              type: 'text',
              text: [
                `DELETED: user ${deleted.id}. This cannot be undone.`,
                `- created: ${deleted.created_at}`,
                `- email confirmed: ${deleted.confirmed_at ?? 'no'}`,
              ].join('\n'),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error deleting user: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    },
  };
}
