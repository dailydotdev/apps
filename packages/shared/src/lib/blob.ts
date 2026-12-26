export const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(reader.result as string);
    };

    reader.readAsDataURL(blob);
  });

// A picked file only points at the device's storage, and the browser can lose
// access to it before it is uploaded. The copy holds the content itself.
export const copyFileToMemory = (file: File): Promise<File> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(
        new File([reader.result as ArrayBuffer], file.name, {
          type: file.type,
          lastModified: file.lastModified,
        }),
      );
    };
    reader.onerror = () => reject(reader.error);

    reader.readAsArrayBuffer(file);
  });

interface DownloadBlobProps {
  filename: string;
  blob: Blob;
}

export const downloadBlob = ({ filename, blob }: DownloadBlobProps): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

interface DownloadProps {
  filename: string;
  url: string;
}

export const downloadUrl = async ({
  filename,
  url,
}: DownloadProps): Promise<void> => {
  const file = await fetch(url);
  const blob = await file.blob();

  downloadBlob({ filename, blob });
};
