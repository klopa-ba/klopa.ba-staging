import { MAX_BYTES, PROFILE_PHOTO, SMALL } from "@/core/photo";

/** Draws the picture again, smaller. This also removes the camera data, such as the place where it was taken. */
async function draw(picture: ImageBitmap, width: number, height: number, maxBytes: number): Promise<Blob> {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = width;
  canvas.height = height;
  pen.fillStyle = "#fff"; // behind transparent pictures
  pen.fillRect(0, 0, width, height);
  const scale = Math.max(width / picture.width, height / picture.height), w = picture.width * scale, h = picture.height * scale;
  pen.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) return blob;
  }
  throw new Error("The picture stays too large.");
}

/** Puts a chosen photo into the form in the two sizes that the server expects. Fails for a file that is not a picture. */
export async function addPhoto(data: FormData, file: File, kind: keyof typeof SMALL) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1200 / Math.max(picture.width, picture.height)), [w, h] = SMALL[kind], side = (n: number) => Math.max(1, Math.round(n * scale));
  data.set("small", await draw(picture, w, h, MAX_BYTES.small), "small.jpg");
  data.set("large", await draw(picture, side(picture.width), side(picture.height), MAX_BYTES.large), "large.jpg");
}

/** The profile picture: a small square as text, which is saved with the profile. Fails for a file that is not a picture. */
export async function smallPicture(file: File, { side, bytes }: { side: number; bytes: number } = PROFILE_PHOTO): Promise<string> {
  const blob = await draw(await createImageBitmap(file, { imageOrientation: "from-image" }), side, side, bytes);
  return new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(String(reader.result)); reader.onerror = fail; reader.readAsDataURL(blob); });
}
