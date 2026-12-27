export const MAX_PRODUCT_PHOTOS = 4;
export const MAX_DATA_URL_LENGTH = 175000;

export function isSupportedImageSrc(url: string): boolean {
  return (
    url.startsWith('/src/assets/images/') ||
    url.startsWith('https://') ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ছবি পড়া যায়নি'));
      }
    };
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ছবি লোড করা যায়নি'));
    img.src = src;
  });
}

/**
 * Compresses an uploaded image file on the client so up to 4 product photos
 * fit comfortably inside a single Firestore document (under 1 MiB total).
 */
export async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('শুধু ছবির ফাইল (JPG, PNG, WebP) নির্বাচন করুন।');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const attempts = [
    { maxSide: 640, quality: 0.68 },
    { maxSide: 560, quality: 0.58 },
    { maxSide: 480, quality: 0.5 },
    { maxSide: 420, quality: 0.42 },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ছবি প্রসেস করা যায়নি।');
  }

  for (const { maxSide, quality } of attempts) {
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    canvas.width = targetWidth;
    canvas.height = targetHeight;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressed = canvas.toDataURL('image/jpeg', quality);
    if (compressed.length <= MAX_DATA_URL_LENGTH) {
      return compressed;
    }
  }

  throw new Error('ছবিটি অনেক বড়। একটু ছোট ছবি নির্বাচন করুন।');
}
