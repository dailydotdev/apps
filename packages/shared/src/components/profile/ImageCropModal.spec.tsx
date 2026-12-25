import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import type { UseFormReturn } from 'react-hook-form';
import { cropImageFile } from '../../lib/screenshot';
import ControlledAvatarUpload from './ControlledAvatarUpload';
import ControlledCoverUpload from './ControlledCoverUpload';

jest.mock('../../lib/screenshot', () => ({ cropImageFile: jest.fn() }));

const original = new File(['original'], 'photo.png', { type: 'image/png' });
const cropped = new File(['cropped'], 'cover.png', { type: 'image/png' });
const current = {
  cover: 'https://media.daily.dev/cover.png',
  image: 'https://media.daily.dev/avatar.png',
};
interface FormValues {
  image: string | null;
  upload?: File;
  cover: string | null;
  coverUpload?: File;
}

let form: UseFormReturn<FormValues>;

const Form = () => {
  form = useForm<FormValues>({ defaultValues: current });

  return (
    <QueryClientProvider client={new QueryClient()}>
      <FormProvider {...form}>
        <ControlledCoverUpload name="coverUpload" currentImageName="cover" />
        <ControlledAvatarUpload name="upload" currentImageName="image" />
        {form.formState.isDirty && <span>Unsaved changes</span>}
      </FormProvider>
    </QueryClientProvider>
  );
};

const pickImage = async (inputId: string) => {
  render(<Form />);
  await userEvent.upload(screen.getByTestId(inputId), original);
  const image = await screen.findByAltText('Selected');
  Object.defineProperties(image, {
    naturalWidth: { value: 1600 },
    naturalHeight: { value: 2000 },
  });
  fireEvent.load(image);
};

beforeEach(() => {
  jest.mocked(cropImageFile).mockReset().mockResolvedValue(cropped);
});

describe.each([
  {
    inputId: 'cover_file_input',
    field: 'coverUpload',
    currentField: 'cover',
    rect: { x: 0, y: 890, width: 1600, height: 300 },
  },
  {
    inputId: 'avatar_file_input',
    field: 'upload',
    currentField: 'image',
    rect: { x: 0, y: 240, width: 1600, height: 1600 },
  },
] as const)(
  '$currentField upload',
  ({ inputId, field, currentField, rect }) => {
    it('sets the cropped file, not the picked one, once applied', async () => {
      await pickImage(inputId);
      expect(form.getValues(field)).toBeUndefined();

      screen.getByLabelText('Image position').focus();
      await userEvent.keyboard('{ArrowDown}');
      await userEvent.click(screen.getByRole('button', { name: 'Apply' }));

      await waitFor(() => expect(form.getValues(field)).toBe(cropped));
      expect(form.getValues(currentField)).toBeNull();
      expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
      expect(cropImageFile).toHaveBeenCalledWith(
        original,
        rect,
        expect.anything(),
      );
    });

    it('keeps the current image when canceled', async () => {
      await pickImage(inputId);
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByAltText('Selected')).not.toBeInTheDocument();
      expect(form.getValues(currentField)).toBe(current[currentField]);
      expect(form.getValues(field)).toBeUndefined();
      expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    });
  },
);

it('zooms with the wheel', async () => {
  await pickImage('avatar_file_input');
  const zoom = screen.getByRole('slider', { name: 'Zoom' });
  expect(zoom).toHaveAttribute('aria-valuenow', '1');

  fireEvent.wheel(screen.getByLabelText('Image position'), { deltaY: -200 });

  expect(Number(zoom.getAttribute('aria-valuenow'))).toBeGreaterThan(1);
});

it('can not be closed while the crop is being applied', async () => {
  let finish: (file: File) => void = () => {};
  jest.mocked(cropImageFile).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await pickImage('avatar_file_input');
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));

  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(screen.getByAltText('Selected')).toBeInTheDocument();

  finish(cropped);
  await waitFor(() => expect(form.getValues('upload')).toBe(cropped));
  expect(screen.queryByAltText('Selected')).not.toBeInTheDocument();
});
