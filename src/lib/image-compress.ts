/**
 * Compress an uploaded image file directly in the browser using HTML5 Canvas (100% free).
 * Uses WebP when supported (~35-45% smaller than JPEG) with automatic JPEG fallback.
 * Enforces a lightweight ceiling (~180 KB Base64) to minimize Supabase storage & Netlify bandwidth.
 */
export function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Veuillez choisir un fichier image (JPG, PNG, WebP)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire l'image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image invalide ou corrompue."));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas non supporté."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Prefer WebP (~35-45% lighter than JPEG); fall back to JPEG if browser lacks WebP encoder
        const encode = (q: number): string => {
          const webp = canvas.toDataURL("image/webp", q);
          if (webp.startsWith("data:image/webp;base64,")) {
            return webp;
          }
          return canvas.toDataURL("image/jpeg", q);
        };

        let dataUrl = encode(quality);
        // Step down quality slightly if still heavy (> 180 KB Base64)
        if (dataUrl.length > 180_000) {
          dataUrl = encode(Math.max(0.5, quality - 0.18));
        }

        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
