import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TextForm } from './TextForm';
import { DEFAULT_TEXT } from './types';

const mockDisplayToast = jest.fn();

jest.mock('../../../hooks/useToastNotification', () => ({
  useToastNotification: () => ({
    displayToast: mockDisplayToast,
    dismissToast: jest.fn(),
  }),
}));

jest.mock('../../fields/RichTextInput', () => ({
  __esModule: true,
  default: ({ inputPrefix }: { inputPrefix: React.ReactNode }) => inputPrefix,
}));

const pickCover = (file: File) => {
  const onCoverChange = jest.fn();
  const { container } = render(
    <TextForm
      value={DEFAULT_TEXT}
      onChange={jest.fn()}
      cover={null}
      onCoverChange={onCoverChange}
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Add a cover image' }),
  ).toBeInTheDocument();
  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
  const input = container.querySelector('input[type="file"]') as Element;
  fireEvent.change(input, { target: { files: [file] } });
  return onCoverChange;
};

describe('TextForm cover', () => {
  const file = new File(['cover'], 'photo.jpg', {
    type: 'image/jpeg',
    lastModified: 1,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps a copy of the picked file, not the file itself', async () => {
    const onCoverChange = pickCover(file);

    await waitFor(() => expect(onCoverChange).toHaveBeenCalledTimes(1));
    const [cover] = onCoverChange.mock.calls[0];
    expect(cover.file).not.toBe(file);
    expect(cover.file).toMatchObject({
      name: 'photo.jpg',
      type: 'image/jpeg',
      size: file.size,
      lastModified: 1,
    });
    expect(cover.preview).toBe(`data:image/jpeg;base64,${btoa('cover')}`);
  });

  it('says so when the picked file cannot be read', async () => {
    jest
      .spyOn(FileReader.prototype, 'readAsArrayBuffer')
      .mockImplementation(function fail(this: FileReader) {
        this.onerror?.({} as ProgressEvent<FileReader>);
      });

    const onCoverChange = pickCover(file);

    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        "Couldn't read this image. Try picking it again.",
      ),
    );
    expect(onCoverChange).not.toHaveBeenCalled();
  });
});
