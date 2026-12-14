/**
 * Compresses selected image files on a canvas into lightweight JPEG data URLs
 * so tourist spot photo memories persist smoothly in browser storage and render fast.
 */
export async function compressImagesToDataUrls(
  files: File[],
  maxWidth = 960,
  quality = 0.78
): Promise<string[]> {
  const results: string[] = [];

  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Failed to decode image'));
          img.onload = () => {
            const scale = img.width > maxWidth ? maxWidth / img.width : 1;
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas unavailable'));
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
          };
          img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });
      results.push(dataUrl);
    } catch {
      // Skip unreadable file cleanly
    }
  }

  return results;
}
