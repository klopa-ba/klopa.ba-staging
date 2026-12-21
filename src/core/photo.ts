/** Photos are made smaller in the browser. These limits are checked again on the server and in PostgreSQL. */
export const MAX_BYTES = { small: 130_000, large: 400_000 };
export const MAX_SIDE = 1600;
/** Size of the small picture: square for a dish in the list, wide for the cover of a shop. */
export const SMALL = { dish: [240, 240], cover: [720, 360] } as const;

export const photoUrl = (id: string, size: "small" | "large") => `/api/v1/photos/${id}?size=${size}`;

/**
 * Is this a plain JPEG picture of a reasonable size? Refuses anything else that only calls itself a picture,
 * and pictures with camera data (EXIF), because it can contain the place where the photo was taken.
 */
export function isCleanJpeg(b: Uint8Array, maxBytes: number): boolean {
  if (b.length > maxBytes || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) return false;
  let size = false;
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) return false;
    const kind = b[i + 1], length = b[i + 2] * 256 + b[i + 3];
    if (kind === 0xe1 || length < 2) return false; // EXIF or broken
    if (kind === 0xda) return size; // the picture itself starts
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) {
      const height = b[i + 5] * 256 + b[i + 6], width = b[i + 7] * 256 + b[i + 8];
      if (!height || !width || height > MAX_SIDE || width > MAX_SIDE) return false;
      size = true;
    }
    i += 2 + length;
  }
  return false;
}

/** The square picture of a customer. */
export const PROFILE_PHOTO = { side: 160, bytes: 40_000 };
