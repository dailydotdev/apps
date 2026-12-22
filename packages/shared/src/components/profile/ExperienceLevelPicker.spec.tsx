import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ExperienceLevelPicker } from './ExperienceLevelPicker';

const renderPicker = (props = {}) => {
  const onChange = jest.fn();
  render(
    <form data-testid="form">
      <ExperienceLevelPicker
        name="experienceLevel"
        onChange={onChange}
        {...props}
      />
    </form>,
  );
  return { onChange };
};

const formValue = () =>
  new FormData(screen.getByTestId('form') as HTMLFormElement).get(
    'experienceLevel',
  );

describe('ExperienceLevelPicker', () => {
  it('submits nothing until a level is picked', () => {
    renderPicker();

    expect(screen.getAllByRole('radio')).toHaveLength(7);
    expect(formValue()).toBeNull();
  });

  it('submits the picked level', () => {
    const { onChange } = renderPicker();

    fireEvent.click(screen.getByRole('radio', { name: /Mid-level/ }));

    expect(screen.getByRole('radio', { name: /Mid-level/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(formValue()).toBe('MORE_THAN_2_YEARS');
    expect(onChange).toHaveBeenCalledWith('MORE_THAN_2_YEARS');
  });

  it('shows the error hint', () => {
    renderPicker({ valid: false, hint: 'Pick your experience level' });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Pick your experience level',
    );
  });
});
