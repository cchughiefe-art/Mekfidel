/** Minimal PNG/JPEG/WebP header parsing for upload dimension caps. */

export interface ImageDimensions {
  width: number;
  height: number;
}

export const MAX_IMAGE_DIMENSION = 8000;
export const MAX_IMAGE_PIXELS = 40_000_000;

export function imageDimensions(
  mimeType: string,
  bytes: Uint8Array,
): ImageDimensions | null {
  try {
    if (mimeType === "image/png") {
      if (bytes.length < 24) return null;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return { width: view.getUint32(16), height: view.getUint32(20) };
    }
    if (mimeType === "image/jpeg") {
      let offset = 2;
      while (offset + 9 <= bytes.length) {
        if (bytes[offset] !== 0xff) return null;
        const marker = bytes[offset + 1];
        const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
        if (length < 2) return null;
        // SOF0, SOF1, SOF2 carry dimensions.
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return {
            height: (bytes[offset + 5] << 8) | bytes[offset + 6],
            width: (bytes[offset + 7] << 8) | bytes[offset + 8],
          };
        }
        offset += 2 + length;
      }
      return null;
    }
    if (mimeType === "image/webp") {
      const chunk = String.fromCharCode(...bytes.slice(12, 16));
      if (chunk === "VP8X" && bytes.length >= 30) {
        const width =
          1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
        const height =
          1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
        return { width, height };
      }
      if (chunk === "VP8L" && bytes.length >= 25) {
        const bits =
          bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
        return {
          width: 1 + (bits & 0x3fff),
          height: 1 + ((bits >> 14) & 0x3fff),
        };
      }
      if (chunk === "VP8 " && bytes.length >= 30) {
        return {
          width: ((bytes[27] << 8) | bytes[26]) & 0x3fff,
          height: ((bytes[29] << 8) | bytes[28]) & 0x3fff,
        };
      }
      return null;
    }
  } catch {
    return null;
  }
  return null;
}

export function dimensionsWithinCaps(dimensions: ImageDimensions): boolean {
  return (
    dimensions.width > 0 &&
    dimensions.height > 0 &&
    dimensions.width <= MAX_IMAGE_DIMENSION &&
    dimensions.height <= MAX_IMAGE_DIMENSION &&
    dimensions.width * dimensions.height <= MAX_IMAGE_PIXELS
  );
}

export function sanitiseFileName(name: string, fallback = "upload"): string {
  const base = name.split(/[\\/]/).pop() || fallback;
  const cleaned = base
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}
