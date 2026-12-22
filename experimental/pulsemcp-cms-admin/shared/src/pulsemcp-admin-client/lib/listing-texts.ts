import type {
  ListingTextsWaitingResponse,
  SubmitListingTextParams,
  SubmitListingTextResult,
} from '../../types.js';
import { readJson, request, unexpectedStatus, type ErrorBody } from './admin-request.js';

const ENDPOINTS = 'listing-text';

/** GET /api/listing_texts/waiting — listings that need a name and description. */
export async function getListingTextsWaiting(
  apiKey: string,
  baseUrl: string,
  params?: { limit?: number }
): Promise<ListingTextsWaitingResponse> {
  const action = 'list waiting listing texts';
  const url = new URL('/api/listing_texts/waiting', baseUrl);
  if (params?.limit !== undefined) {
    url.searchParams.set('limit', params.limit.toString());
  }

  const response = await request(action, url, {
    method: 'GET',
    headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
  });

  if (!response.ok) {
    throw unexpectedStatus(ENDPOINTS, action, response, await readJson<ErrorBody>(response));
  }

  const body = await readJson<ListingTextsWaitingResponse>(response);
  if (!body || !body.rules || !Array.isArray(body.data)) {
    throw new Error(`Failed to ${action}: the response was not in the expected format`);
  }
  return body;
}

/**
 * POST /api/listing_texts/:server_id — send the text written for a listing.
 *
 * A 422 (text breaks the rules), a 409 (the publisher's text changed) and a 404
 * for the listing (e.g. it became private to a tenant) are ordinary outcomes the
 * caller acts on, so they are returned, not thrown.
 */
export async function submitListingText(
  apiKey: string,
  baseUrl: string,
  params: SubmitListingTextParams
): Promise<SubmitListingTextResult> {
  const action = 'submit listing text';
  const { server_id, ...payload } = params;
  const url = new URL(`/api/listing_texts/${server_id}`, baseUrl);

  const response = await request(action, url, {
    method: 'POST',
    headers: {
      'X-API-Key': apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (response.ok) {
    const body =
      await readJson<Omit<SubmitListingTextResult & { outcome: 'accepted' }, 'outcome'>>(response);
    if (!body?.status) {
      throw new Error(`Failed to ${action}: the response was not in the expected format`);
    }
    return { ...body, outcome: 'accepted' };
  }

  const body = await readJson<ErrorBody>(response);
  if (response.status === 422) {
    return {
      outcome: 'rejected',
      errors: body?.errors ?? [body?.error ?? 'No reason was given'],
    };
  }
  if (response.status === 409) {
    return { outcome: 'outdated' };
  }
  // The endpoint explains its own 404. A host without the endpoint answers with
  // a page, or with Rails' generic "Not Found", and that stays an error.
  if (response.status === 404 && body?.error && body.error !== 'Not Found') {
    return { outcome: 'not_found' };
  }
  throw unexpectedStatus(ENDPOINTS, action, response, body);
}
