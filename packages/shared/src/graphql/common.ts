// eslint-disable-next-line no-restricted-imports
import { GraphQLClient } from 'graphql-request';
import type { QueryKey, UseInfiniteQueryOptions } from '@tanstack/react-query';
import type { GraphQLError } from 'graphql-request/dist/types';
import type { ZodError } from 'zod';
import type { PublicProfile, UserShortProfile } from '../lib/user';
// eslint-disable-next-line no-restricted-imports
import { graphqlUrl } from '../lib/config';
import { createPersistedFetch } from './persistedQueries';
import { withEarlyFeed } from '../lib/earlyFeed';
import type { UserTransactionStatus } from './njord';
// GraphQL Relay pagination types

export type ConnectionCursor = string;

export interface PageInfo {
  __typename?: string;
  startCursor?: ConnectionCursor | null;
  endCursor?: ConnectionCursor | null;
  hasPreviousPage?: boolean | null;
  hasNextPage?: boolean | null;
  totalCount?: number | null;
}

export interface Connection<T> {
  __typename?: string;
  edges: Array<Edge<T>>;
  pageInfo: PageInfo;
}

export interface Edge<T> {
  __typename?: string;
  node: T;
  cursor?: ConnectionCursor;
}

export const DEFAULT_UPVOTES_PER_PAGE = 50;

export interface Upvote {
  user: UserShortProfile;
}

export interface UpvotesData {
  upvotes: Connection<Upvote>;
}

export interface RequestQueryParams {
  [key: string]: unknown;
  first: number;
}

export interface RequestQuery<T> {
  queryKey: QueryKey;
  query: string;
  params?: RequestQueryParams;
  options?: Omit<Partial<UseInfiniteQueryOptions<T>>, 'select'>;
}

export type RequestDataConnection<TEntity, TKey extends string> = Record<
  TKey,
  Connection<TEntity>
>;

export const REQUEST_PROTOCOL_KEY = ['request-protocol'];
export interface RequestProtocol {
  requestMethod?: typeof gqlClient.request;
  fetchMethod?: typeof fetch;
  isCompanion?: boolean;
}

const isDeepEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) {
    return true;
  }

  if (typeof a !== typeof b) {
    return false;
  }

  if (a === null || b === null) {
    return a === b;
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return false;
    }
    return a.every((item, i) => isDeepEqual(item, b[i]));
  }

  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);

    if (keysA.length !== keysB.length) {
      return false;
    }

    return keysA.every((key) =>
      isDeepEqual(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
    );
  }

  return false;
};

export const isQueryKeySame = (left: QueryKey, right: QueryKey): boolean => {
  return isDeepEqual(left, right);
};

export enum ApiError {
  Unauthenticated = 'UNAUTHENTICATED',
  Forbidden = 'FORBIDDEN',
  GraphqlValidationFailed = 'GRAPHQL_VALIDATION_FAILED',
  GraphqlRemovedField = 'GRAPHQL_REMOVED_FIELD',
  NotFound = 'NOT_FOUND',
  RateLimited = 'RATE_LIMITED',
  BalanceTransactionError = 'BALANCE_TRANSACTION_ERROR',
  ZodValidationError = 'ZOD_VALIDATION_ERROR',
  Conflict = 'CONFLICT',
  PaymentRequired = 'PAYMENT_REQUIRED',
  Unexpected = 'UNEXPECTED',
}

export enum ApiErrorMessage {
  SourcePermissionInviteInvalid = 'SOURCE_PERMISSION_INVITE_INVALID',
}

export const getApiError = <
  TExtension extends ApiResponseErrorExtension = ApiResponseErrorExtension,
>(
  error: ApiErrorResult<TExtension>,
  code: ApiError,
): ApiResponseError<TExtension> | undefined =>
  error?.response?.errors?.find(({ extensions }) => extensions?.code === code);

interface ApiResponseErrorExtension {
  code: ApiError;
}

export interface ApiUserTransactionErrorExtension extends ApiResponseErrorExtension {
  status: UserTransactionStatus;
  balance?: {
    amount: number;
  };
  transactionId: string;
}

export interface ApiZodErrorExtension extends ApiResponseErrorExtension {
  issues: ZodError['issues'];
}

export interface ApiIntegrationErrorExtension extends ApiResponseErrorExtension {
  reason?: string;
  scope?: string;
}

export interface ApiResponseError<
  TExtension extends ApiResponseErrorExtension = ApiResponseErrorExtension,
> {
  message: ApiErrorMessage | string;
  extensions: TExtension;
}

interface ApiResponse<
  TExtension extends ApiResponseErrorExtension = ApiResponseErrorExtension,
> {
  errors: ApiResponseError<TExtension>[];
}

export interface ApiErrorResult<
  TExtension extends ApiResponseErrorExtension = ApiResponseErrorExtension,
> {
  response: ApiResponse<TExtension>;
}

export const GARMR_ERROR = 'GARMR_BROKEN_ERROR';
export const DEFAULT_ERROR = 'An error occurred, please try again';

export const errorMessage = {
  profile: {
    invalidUsername:
      'Username can only contain letters, numbers, and underscores.',
    usernameRequired: 'Username is required',
    usernameLength: 'Username must be between 3-39 characters',
    invalidHandle: 'Invalid character(s) found in social handle',
    invalidSocialLinks:
      'Please follow the appropriate format to add your links',
  },
};

export interface ReferredUsersData {
  referredUsers: Connection<PublicProfile>;
}

export interface MutationError {
  data: unknown;
  errors: GraphQLError[];
}

export interface ResponseError {
  response: MutationError;
}

GraphQLClient.prototype.unsetHeader = function unsetHeader(name: string) {
  const options = Reflect.get(this, 'options');
  if (!options || typeof options !== 'object') {
    return this;
  }

  const headers = Reflect.get(options, 'headers');
  if (!headers) {
    return this;
  }

  if (
    typeof Headers !== 'undefined' &&
    headers instanceof Headers &&
    typeof headers.delete === 'function'
  ) {
    headers.delete(name);
    return this;
  }

  if (Array.isArray(headers)) {
    Reflect.set(
      options,
      'headers',
      headers.filter(([key]) => key !== name),
    );
    return this;
  }

  if (typeof headers === 'object') {
    Reflect.deleteProperty(headers, name);
  }

  return this;
};

// Identifies the calling platform (webapp, extension, ios, android) so the
// API can attribute requests such as feeds to their originating client.
export const dailyClientHeader = 'X-Daily-Client';

const fetchAtLoad = globalThis.fetch;

export const gqlClient = new GraphQLClient(graphqlUrl, {
  credentials: 'include',
  fetch: createPersistedFetch(() => withEarlyFeed(fetchAtLoad)),
});

const withoutRequestKey = (
  headers: Parameters<typeof gqlClient.request>[2],
): Parameters<typeof gqlClient.request>[2] => {
  if (!headers || Array.isArray(headers) || !('requestKey' in headers)) {
    return headers;
  }

  const { requestKey, ...rest } = headers as Record<string, string>;
  return rest;
};

export const gqlRequest: typeof gqlClient.request = (
  document,
  variables,
  headers,
) => gqlClient.request(document, variables, withoutRequestKey(headers));
