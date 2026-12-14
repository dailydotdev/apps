import React from 'react';
import { render, screen } from '@testing-library/react';
import { lazyComponent } from './lazyComponent';

jest.unmock('next/dynamic');

const Popup = ({ label }: { label: string }) => <p>{label}</p>;

it('should render a preloaded component in the first render', async () => {
  const load = jest.fn(() => Promise.resolve(Popup));
  const LazyPopup = lazyComponent(load);

  LazyPopup.preload();
  await load.mock.results[0].value;
  await Promise.resolve();

  render(<LazyPopup label="Longest streak" />);

  expect(screen.getByText('Longest streak')).toBeInTheDocument();
});

it('should render the component once its chunk loads on mount', async () => {
  const LazyPopup = lazyComponent(() => Promise.resolve(Popup));

  render(<LazyPopup label="Longest streak" />);

  expect(await screen.findByText('Longest streak')).toBeInTheDocument();
});
