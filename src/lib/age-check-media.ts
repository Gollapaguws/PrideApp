/**
 * Private media for the identity and age check.
 *
 * Files live in a private directory on a Docker volume. They are never placed
 * in public/, never given a public URL, and are deleted when an admin makes the
 * decision. This module also checks the real file type from the first bytes, so
 * a renamed file cannot slip through.
 */

import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
export const MIN_MEDIA_BYTES = 64;
export const MAX_SELFIE_FRAMES = 3;

const ROOT = process.env.AGE_CHECK_MEDIA_DIR
  ? path.resolve(process.env.AGE_CHECK_MEDIA_DIR)
  : path.join(process.cwd(), ".private", "age-checks");

export type ImageType = { ext: "jpg" | "png" | "webp"; mime: string };

/** Read the real image type from the first bytes. Returns null for anything else. */
export function sniffImage(data: Uint8Array): ImageType | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x45 &&
    data[10] === 0x42 &&
    data[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

/** Write a file under the private root and return its relative path. */
export async function saveAgeCheckFile(relativePath: string, data: Uint8Array): Promise<string> {
  const target = resolveInsideRoot(relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data, { mode: 0o600 });
  return relativePath;
}

/** Read a file by its stored relative path. Rejects paths outside the root. */
export async function readAgeCheckFile(relativePath: string): Promise<Buffer> {
  return readFile(resolveInsideRoot(relativePath));
}

/** Delete a file. A missing file is fine: the goal is that it is not there. */
export async function deleteAgeCheckFile(relativePath: string): Promise<void> {
  try {
    await unlink(resolveInsideRoot(relativePath));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("[age-check] could not delete a media file");
    }
  }
}

function resolveInsideRoot(relativePath: string): string {
  const target = path.resolve(ROOT, relativePath);
  const rootWithSep = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
  if (!target.startsWith(rootWithSep)) {
    throw new Error("Media path is outside the private folder.");
  }
  return target;
}
