import { expect, test } from "vitest";
import { isCleanJpeg } from "@/core/photo";

/** The start of a JPEG with the given parts. */
const jpeg = (width: number, height: number, extra: number[] = []) =>
  Uint8Array.from([0xff, 0xd8, ...extra, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, ...Array(100).fill(7)]);
const EXIF = [0xff, 0xe1, 0, 6, 69, 120, 105, 102], JFIF = [0xff, 0xe0, 0, 6, 74, 70, 73, 70];

test("a normal picture", () => expect([isCleanJpeg(jpeg(1200, 900), 1000), isCleanJpeg(jpeg(240, 240, JFIF), 1000)]).toEqual([true, true]));
test("too many bytes", () => expect(isCleanJpeg(jpeg(1200, 900), 100)).toBe(false));
test("too wide, or no size", () => expect([isCleanJpeg(jpeg(20000, 900), 1000), isCleanJpeg(jpeg(0, 900), 1000)]).toEqual([false, false]));
test("camera data can contain the place", () => expect(isCleanJpeg(jpeg(1200, 900, EXIF), 1000)).toBe(false));
test("another file that calls itself a picture", () => {
  for (const text of ["<svg onload=alert(1)>", "<html><script>", "GIF89a", "\u0089PNG"]) expect(isCleanJpeg(new TextEncoder().encode(text.padEnd(200, " ")), 1000)).toBe(false);
  expect(isCleanJpeg(Uint8Array.from([0xff, 0xd8, 0xff, ...new TextEncoder().encode("<html>".repeat(30))]), 1000)).toBe(false);
});
