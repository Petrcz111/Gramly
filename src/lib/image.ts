import { useEffect, useState } from 'react';

export const MAX_IMAGE_WIDTH = 1200;
const WEBP_QUALITY = 0.85;

/** Target size that keeps the aspect ratio and never upscales. */
export function fitWidth(width: number, height: number, maxWidth = MAX_IMAGE_WIDTH) {
  if (width <= maxWidth) return { width, height };
  const scale = maxWidth / width;
  return { width: maxWidth, height: Math.round(height * scale) };
}

/** Resizes an image file to max 1200 px wide and converts it to a WebP Blob. */
export async function prepareImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { width, height } = fitWidth(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is not available');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY),
    );
    if (!blob) throw new Error('Image encoding failed');
    return blob;
  } finally {
    bitmap.close();
  }
}

/** Object URL for a Blob, revoked automatically when the Blob changes or on unmount. */
export function useObjectUrl(blob: Blob | undefined): string | undefined {
  const [state, setState] = useState<{ blob: Blob; url: string }>();

  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    // The object URL is an external resource that must be created and revoked in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  return blob && state?.blob === blob ? state.url : undefined;
}
