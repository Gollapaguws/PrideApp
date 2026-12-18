/**
 * Private media for Pride Connect photos.
 *
 * Files live in a private directory on the shared Docker volume. They are
 * never in public/, never have a public URL, and are served only through an
 * authorised route with `no-store`. File type is sniffed from the first bytes.
 */

import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.env.CONNECT_MEDIA_DIR
  ? path.resolve(process.env.CONNECT_MEDIA_DIR)
  : path.join(process.cwd(), ".private", "connect");

export const CONNECT_MEDIA_MIN_BYTES = 64;

export async function saveConnectFile(relativePath: string, data: Uint8Array): Promise<string> {
  const target = resolveInsideRoot(relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data, { mode: 0o600 });
  return relativePath;
}

export async function readConnectFile(relativePath: string): Promise<Buffer> {
  return readFile(resolveInsideRoot(relativePath));
}

export async function deleteConnectFile(relativePath: string): Promise<void> {
  try {
    await unlink(resolveInsideRoot(relativePath));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("[connect] could not delete a media file");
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
