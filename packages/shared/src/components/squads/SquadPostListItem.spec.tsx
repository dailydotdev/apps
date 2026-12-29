import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import post from '../../../__tests__/fixture/post';
import { SquadPostListItem } from './SquadPostListItem';

const renderComponent = () =>
  render(
    <TestBootProvider client={new QueryClient()}>
      <SquadPostListItem post={post} onLinkClick={jest.fn()} />
    </TestBootProvider>,
  );

describe('SquadPostListItem', () => {
  it('should give the author name its own row and drop the handle', () => {
    renderComponent();

    expect(screen.getByText(post.author!.name)).toBeInTheDocument();
    expect(
      screen.queryByText(`@${post.author!.username}`),
    ).not.toBeInTheDocument();
  });

  it('should show the post date', () => {
    renderComponent();

    expect(
      screen.getByText(post.author!.name).closest('a')?.querySelector('time'),
    ).toBeInTheDocument();
  });
});
