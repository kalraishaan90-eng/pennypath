import jsQR from 'jsqr';

type DetectedBarcode = { rawValue?: string };
type BarcodeDetectorInstance = {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
};
type BarcodeDetectorCtor = {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
};

let cachedNativeDetectorPromise: Promise<BarcodeDetectorInstance | null> | null = null;

/**
 * Lazily resolves a native BarcodeDetector configured for QR codes when
 * supported by the current browser, returning null otherwise.
 */
async function getNativeQrDetector(): Promise<BarcodeDetectorInstance | null> {
  if (typeof window === 'undefined') return null;
  const DetectorCtor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
    .BarcodeDetector;
  if (!DetectorCtor) return null;

  if (!cachedNativeDetectorPromise) {
    cachedNativeDetectorPromise = (async () => {
      try {
        if (typeof DetectorCtor.getSupportedFormats === 'function') {
          const formats = await DetectorCtor.getSupportedFormats();
          if (!formats.includes('qr_code')) {
            return null;
          }
        }
        return new DetectorCtor({ formats: ['qr_code'] });
      } catch {
        return null;
      }
    })();
  }

  return cachedNativeDetectorPromise;
}

/**
 * Decodes a QR payload from RGBA canvas pixels using the bundled jsQR decoder.
 */
export function decodeQrFromImageData(imageData: ImageData): string | null {
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data?.trim() || null;
}

/**
 * Draws an image/video source onto a bounded canvas and runs jsQR.
 */
function decodeSourceViaCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  canvas: HTMLCanvasElement,
  maxDimension: number
): string | null {
  if (sourceWidth <= 0 || sourceHeight <= 0) return null;

  const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  if (canvas.height !== targetHeight) canvas.height = targetHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  return decodeQrFromImageData(imageData);
}

/**
 * Decodes a single live video frame locally on-device.
 * Uses native BarcodeDetector when available and falls back to jsQR so
 * iOS Safari, Firefox, and Android WebViews all decode QR codes reliably.
 */
export async function decodeQrFromVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }

  const nativeDetector = await getNativeQrDetector();
  if (nativeDetector) {
    try {
      const codes = await nativeDetector.detect(video);
      const raw = codes[0]?.rawValue?.trim();
      if (raw) return raw;
    } catch {
      // Fall through to jsQR canvas decode on transient native detector failure.
    }
  }

  return decodeSourceViaCanvas(video, video.videoWidth, video.videoHeight, canvas, 640);
}

function loadImageElementFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image file.'));
    img.src = dataUrl;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Decodes a QR code from an uploaded image/screenshot locally on-device
 * without using blob: URLs (keeps strict img-src 'self' data: CSP intact).
 */
export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, or WebP) containing a UPI QR code.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is too large. Please select an image under 15 MB.');
  }

  const canvas = document.createElement('canvas');
  const nativeDetector = await getNativeQrDetector();

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    try {
      if (nativeDetector) {
        try {
          const codes = await nativeDetector.detect(bitmap);
          const raw = codes[0]?.rawValue?.trim();
          if (raw) return raw;
        } catch {
          // Fall back to jsQR below.
        }
      }
      return decodeSourceViaCanvas(bitmap, bitmap.width, bitmap.height, canvas, 1024);
    } finally {
      bitmap.close?.();
    }
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElementFromDataUrl(dataUrl);
  if (nativeDetector) {
    try {
      const codes = await nativeDetector.detect(img);
      const raw = codes[0]?.rawValue?.trim();
      if (raw) return raw;
    } catch {
      // Fall back to jsQR below.
    }
  }
  return decodeSourceViaCanvas(
    img,
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    canvas,
    1024
  );
}
