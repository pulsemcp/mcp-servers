import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { z } from 'zod';
import { formatUserAccount } from '../format-user-account.js';
import type { ClientFactory } from '../server.js';

const PARAM_DESCRIPTIONS = {
  created_since:
    'Only accounts created at or after this time. ISO 8601, e.g. "2026-12-01" or "2026-12-01T09:00:00Z".',
  confirmed_since: 'Only accounts whose email was confirmed at or after this time. ISO 8601.',
  status:
    'Only accounts with this status: active, disabled, or unconfirmed (email not confirmed yet).',
  limit: 'Results per page, 1-100. Default: 30.',
  offset: 'How many results to skip. Default: 0.',
} as const;

const isoTime = z.union([z.string().date(), z.string().datetime({ offset: true })], {
  errorMap: () => ({ message: 'must be an ISO 8601 date or time' }),
});

const ListUsersSchema = z.object({
  created_since: isoTime.optional().describe(PARAM_DESCRIPTIONS.created_since),
  confirmed_since: isoTime.optional().describe(PARAM_DESCRIPTIONS.confirmed_since),
  status: z
    .enum(['active', 'disabled', 'unconfirmed'])
    .optional()
    .describe(PARAM_DESCRIPTIONS.status),
  limit: z.number().int().min(1).max(100).default(30).describe(PARAM_DESCRIPTIONS.limit),
  offset: z.number().int().min(0).default(0).describe(PARAM_DESCRIPTIONS.offset),
});

export function listUsers(_server: Server, clientFactory: ClientFactory) {
  return {
    name: 'list_users',
    description: `List people's accounts on pulsemcp.com, with their email address, status, and sign-in history. Filter by status, creation time or confirmation time.

The result contains personal data. Use it only for the task at hand, and do not copy email addresses into public places.

Needs a Full Access key.`,
    inputSchema: {
      type: 'object',
      properties: {
        created_since: { type: 'string', description: PARAM_DESCRIPTIONS.created_since },
        confirmed_since: { type: 'string', description: PARAM_DESCRIPTIONS.confirmed_since },
        status: {
          type: 'string',
          enum: ['active', 'disabled', 'unconfirmed'],
          description: PARAM_DESCRIPTIONS.status,
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 30,
          description: PARAM_DESCRIPTIONS.limit,
        },
        offset: { type: 'integer', minimum: 0, default: 0, description: PARAM_DESCRIPTIONS.offset },
      },
    },
    handler: async (args: unknown) => {
      try {
        const params = ListUsersSchema.parse(args ?? {});
        const { data, meta } = await clientFactory().getUserAccounts(params);

        const total = meta?.total_count;
        const next = params.offset + data.length;
        const hasMore = meta?.has_next ?? (total !== undefined && next < total);
        const lines = [
          data.length === 0
            ? 'No users match.'
            : `Users ${params.offset + 1}-${next}${total === undefined ? '' : ` of ${total}`}`,
          ...data.map(formatUserAccount),
        ];
        if (hasMore && data.length > 0) {
          lines.push(`More users match. Call again with offset: ${next}.`);
        } else if (meta?.has_next === undefined && total === undefined && data.length > 0) {
          lines.push(
            `The API did not say how many users match, so there may be more. Call again with offset: ${next} to check.`
          );
        }
        return { content: [{ type: 'text', text: lines.join('\n\n') }] };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error listing users: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    },
  };
}
