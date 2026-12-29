import React from 'react';
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import nock from 'nock';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import { mockGraphQL } from '../../../__tests__/helpers/graphql';
import loggedUser from '../../../__tests__/fixture/loggedUser';
import { RECOMMEND_MENTIONS_QUERY } from '../../graphql/comments';
import { LogEvent } from '../../lib/log';
import {
  matchesMentionQuery,
  useRecommendedMentions,
} from './useRecommendedMentions';

const replyTarget = { id: 'u2', username: 'idoshamun', name: 'Ido Shamun' };
const other = { id: 'u3', username: 'aliahmed', name: 'Ali Ahmed' };
const self = {
  id: loggedUser.id,
  username: loggedUser.username,
  name: loggedUser.name,
};

describe('useRecommendedMentions', () => {
  const logEvent = jest.fn();
  let client: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestBootProvider
      client={client}
      auth={{ user: loggedUser }}
      log={{ logEvent }}
    >
      {children}
    </TestBootProvider>
  );

  beforeEach(() => {
    client = new QueryClient();
    nock.cleanAll();
    logEvent.mockReset();
  });

  it('should send the replied comment, keep the server order and drop the current user', async () => {
    mockGraphQL({
      request: {
        query: RECOMMEND_MENTIONS_QUERY,
        variables: { postId: 'p1', query: '', sourceId: 's1', commentId: 'c1' },
      },
      result: {
        data: { recommendedMentions: [replyTarget, self, other] },
      },
    });

    const { result } = renderHook(
      () =>
        useRecommendedMentions({
          enabled: true,
          query: '',
          postId: 'p1',
          sourceId: 's1',
          commentId: 'c1',
        }),
      { wrapper },
    );

    await waitFor(() =>
      expect(result.current.mentions.map(({ id }) => id)).toEqual(['u2', 'u3']),
    );

    act(() => result.current.logSelect(other as never, 1));
    expect(logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        event_name: LogEvent.SelectMention,
        target_id: 'u3',
        extra: expect.stringContaining('"position":1'),
      }),
    );
  });

  it('should match the username, the name without spaces or any word of the name', () => {
    expect(matchesMentionQuery(other, 'ali')).toBe(true);
    expect(matchesMentionQuery(other, 'aliahm')).toBe(true);
    expect(matchesMentionQuery(other, 'ahm')).toBe(true);
    expect(matchesMentionQuery(other, 'ido')).toBe(false);
  });
});
