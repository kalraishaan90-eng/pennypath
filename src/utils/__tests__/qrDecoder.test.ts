import { describe, it, expect, vi, afterEach } from 'vitest';
import { decodeQrFromImageData, decodeQrFromImageFile, decodeQrFromVideoFrame } from '../qrDecoder';

describe('On-device QR Decoder (BarcodeDetector + jsQR fallback)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns null when video element has no ready frames yet', async () => {
    const video = { readyState: 0, videoWidth: 0, videoHeight: 0 } as HTMLVideoElement;
    const canvas = document.createElement('canvas');
    await expect(decodeQrFromVideoFrame(video, canvas)).resolves.toBeNull();
  });

  it('returns null for blank ImageData via jsQR without throwing', () => {
    const blank = new Uint8ClampedArray(64 * 64 * 4);
    const result = decodeQrFromImageData({
      data: blank,
      width: 64,
      height: 64,
      colorSpace: 'srgb',
    } as ImageData);
    expect(result).toBeNull();
  });

  it('rejects non-image files cleanly', async () => {
    const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await expect(decodeQrFromImageFile(textFile)).rejects.toThrow(/image file/i);
  });

  it('rejects oversized image files (> 15 MB)', async () => {
    const bigFile = new File([new Uint8Array(10)], 'huge.png', { type: 'image/png' });
    Object.defineProperty(bigFile, 'size', { value: 16 * 1024 * 1024 });
    await expect(decodeQrFromImageFile(bigFile)).rejects.toThrow(/too large/i);
  });
});
