/**
 * Compresses an uploaded image client-side using a canvas so field photos
 * stay under ~300 KB on low-bandwidth village connections.
 */
export async function compressImageForField(
  file: File,
  options?: { maxWidth?: number; quality?: number },
): Promise<{ blob: Blob; sizeBytes: number; originalBytes: number }> {
  const maxWidth = options?.maxWidth ?? 1200;
  const quality = options?.quality ?? 0.72;

  if (typeof document === 'undefined' || !file.type.startsWith('image/')) {
    return { blob: file, sizeBytes: file.size, originalBytes: file.size };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, sizeBytes: file.size, originalBytes: file.size });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve({ blob: file, sizeBytes: file.size, originalBytes: file.size });
            return;
          }
          resolve({ blob, sizeBytes: blob.size, originalBytes: file.size });
        },
        'image/jpeg',
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ blob: file, sizeBytes: file.size, originalBytes: file.size });
    };
    img.src = url;
  });
}
