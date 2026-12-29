import React from 'react';
import { render, screen } from '@testing-library/react';
import { ModalTabs } from './ModalTabs';
import type { ModalTabItem } from './types';
import { ModalPropsContext } from './types';

const renderTabs = (tabs: string[] | ModalTabItem[]) =>
  render(
    <ModalPropsContext.Provider
      value={
        {
          activeView: 'Tags',
          setActiveView: jest.fn(),
          tabs,
        } as unknown as React.ContextType<typeof ModalPropsContext>
      }
    >
      <ModalTabs />
    </ModalPropsContext.Provider>,
  );

it.each([
  ['strings', ['General', 'Tags']],
  [
    'objects',
    [
      { title: 'General', options: {} },
      { title: 'Tags', options: {} },
    ],
  ],
])('exposes the selected tab when tabs are %s', (_, tabs) => {
  renderTabs(tabs as string[] | ModalTabItem[]);

  expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('Tags');
  expect(screen.getByRole('tab', { selected: false })).toHaveTextContent(
    'General',
  );
});
