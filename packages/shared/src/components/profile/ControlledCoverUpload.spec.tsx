import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import type { UseFormReturn } from 'react-hook-form';
import { cropImageFile } from '../../lib/screenshot';
import ControlledCoverUpload from './ControlledCoverUpload';

jest.mock('../../lib/screenshot', () => ({ cropImageFile: jest.fn() }));

const original = new File(['original'], 'photo.png', { type: 'image/png' });
const cropped = new File(['cropped'], 'cover.png', { type: 'image/png' });
const currentCover = 'https://media.daily.dev/cover.png';
interface FormValues {
  cover: string | null;
  coverUpload?: File;
}

let form: UseFormReturn<FormValues>;

const Form = () => {
  form = useForm<FormValues>({ defaultValues: { cover: currentCover } });

  return (
    <QueryClientProvider client={new QueryClient()}>
      <FormProvider {...form}>
        <ControlledCoverUpload name="coverUpload" currentImageName="cover" />
      </FormProvider>
    </QueryClientProvider>
  );
};

const pickImage = async () => {
  render(<Form />);
  await userEvent.upload(screen.getByTestId('cover_file_input'), original);
  const image = await screen.findByAltText('New cover');
  Object.defineProperties(image, {
    naturalWidth: { value: 1600 },
    naturalHeight: { value: 2000 },
  });
  fireEvent.load(image);
};

beforeEach(() => {
  jest.mocked(cropImageFile).mockReset().mockResolvedValue(cropped);
});

it('sets the cropped file, not the picked one, once the crop is applied', async () => {
  await pickImage();
  expect(form.getValues('coverUpload')).toBeUndefined();

  screen.getByLabelText(/^Cover position/).focus();
  await userEvent.keyboard('{ArrowDown}');
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));

  await waitFor(() => expect(form.getValues('coverUpload')).toBe(cropped));
  expect(form.getValues('cover')).toBeNull();
  const [file, rect] = jest.mocked(cropImageFile).mock.calls[0];
  expect(file).toBe(original);
  expect(rect).toMatchObject({ x: 0, y: 890, width: 1600, height: 300 });
});

it('keeps the current cover when the crop is canceled', async () => {
  await pickImage();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(screen.queryByAltText('New cover')).not.toBeInTheDocument();
  expect(form.getValues('cover')).toBe(currentCover);
  expect(form.getValues('coverUpload')).toBeUndefined();
});
