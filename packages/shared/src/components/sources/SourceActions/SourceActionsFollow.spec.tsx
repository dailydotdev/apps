import React from 'react';
import { render, screen } from '@testing-library/react';
import { ButtonVariant } from '../../buttons/common';
import SourceActionsFollow, { CopyType } from './SourceActionsFollow';

it.each([
  [CopyType.Main, false, 'Follow'],
  [CopyType.Main, true, 'Following, select to unfollow'],
  [CopyType.NiceGuy, false, 'Follow back'],
  [CopyType.Custom, false, 'Add'],
  [CopyType.Custom, true, 'Remove'],
])(
  'starts its name with the visible text (%s, subscribed: %s)',
  (copyType, isSubscribed, name) => {
    render(
      <SourceActionsFollow
        copyType={copyType}
        isFetching={false}
        isSubscribed={isSubscribed}
        onClick={jest.fn()}
        variant={ButtonVariant.Primary}
      />,
    );

    const button = screen.getByRole('button', { name });
    expect(name.startsWith(button.firstChild?.textContent as string)).toBe(
      true,
    );
  },
);
