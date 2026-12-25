import type { ChangeEvent } from 'react';
import { useRef, useState, useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import { useFileInput } from './utils/useFileInput';
import { acceptedTypesList } from '../graphql/posts';
import { useDragAndDrop } from '../features/fileUpload/hooks/useDragAndDrop';

interface UseControlledImageUploadProps {
  name: string;
  fileSizeLimitMB?: number;
  currentImageName: string;
  fallbackImage?: string;
  /** Takes the picked file before it is set, to edit it first. */
  onPick?: (base64: string, file: File) => void;
}

export const useControlledImageUpload = ({
  name,
  fileSizeLimitMB = 5,
  currentImageName,
  fallbackImage,
  onPick,
}: UseControlledImageUploadProps) => {
  const { setValue, watch } = useFormContext();
  const currentImage = watch(currentImageName || '');
  const inputRef = useRef<HTMLInputElement>(null);
  const fileValue = watch(name);
  const [preview, setPreview] = useState<string | null>(null);

  const setImage = (base64: string, file: File) => {
    setValue(name, file);
    setValue(currentImageName, null);
    setPreview(base64);
  };

  const { onFileChange: handleFile } = useFileInput({
    acceptedTypes: acceptedTypesList,
    limitMb: fileSizeLimitMB,
    onChange(base64, file) {
      if (!base64 || !file) {
        setValue(name, null);
        setPreview(null);
        return;
      }
      (onPick ?? setImage)(base64, file);
    },
  });

  const { handleDragOver, handleDrop } = useDragAndDrop({
    onFiles: (files) => handleFile(files?.[0]),
  });

  useEffect(() => {
    return () => {
      if (preview && preview.startsWith('blob:')) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    handleFile(input.files?.[0]);
    // Picking the same file again must still fire a change.
    input.value = '';
  };

  const onUploadClick = () => {
    inputRef.current?.click();
  };

  const onRemove = () => {
    setValue(currentImageName, null);
    setValue(name, null);
    setPreview(null);
  };

  const getDisplayImage = (): string | null => {
    if (preview) {
      return preview;
    }

    if (fileValue === null) {
      return fallbackImage || null;
    }
    return currentImage || fallbackImage || null;
  };

  const displayImage = getDisplayImage();

  return {
    displayImage,
    setImage,
    inputRef,
    onFileChange,
    onDragOver: handleDragOver,
    onDrop: handleDrop,
    onUploadClick,
    onRemove,
    acceptedTypes: acceptedTypesList.join(','),
  };
};
