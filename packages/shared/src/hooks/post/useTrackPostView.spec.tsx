import React from 'react';
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import loggedUser from '../../../__tests__/fixture/loggedUser';
import { VIEW_POST_MUTATION } from '../../graphql/posts';
import { REQUEST_PROTOCOL_KEY } from '../../graphql/common';
import { useTrackPostView } from './useTrackPostView';

const post = { id: 'p1', tags: ['webdev'] };

describe('useTrackPostView', () => {
  it('should wait for a valid token before sending the view', async () => {
    const client = new QueryClient();
    const requestMethod = jest.fn().mockResolvedValue({});
    client.setQueryData(REQUEST_PROTOCOL_KEY, {
      requestMethod,
      isCompanion: false,
    });
    let isTokenValid = false;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <TestBootProvider
        client={client}
        auth={{ user: loggedUser, isTokenValid }}
      >
        {children}
      </TestBootProvider>
    );

    const { rerender } = renderHook(() => useTrackPostView({ post }), {
      wrapper,
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(requestMethod).not.toHaveBeenCalledWith(
      VIEW_POST_MUTATION,
      expect.anything(),
    );

    isTokenValid = true;
    rerender();

    await waitFor(() =>
      expect(requestMethod).toHaveBeenCalledWith(VIEW_POST_MUTATION, {
        id: post.id,
      }),
    );
    expect(
      requestMethod.mock.calls.filter(
        ([query]) => query === VIEW_POST_MUTATION,
      ),
    ).toHaveLength(1);
  });
});
