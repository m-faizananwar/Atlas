import "server-only";
import { inflateRawSync } from "node:zlib";

/**
 * Minimal, dependency-free ZIP text extractor.
 *
 * Built for chat-export archives — the WhatsApp "Export chat" ZIP is a `_chat.txt`
 * plus media (images, voice notes, video). We ingest the readable transcript and
 * count the media so the agent knows the conversation referenced attachments it
 * cannot see, without pulling binary blobs into the embedding corpus.
 *
 * It walks the central directory (the authoritative index at the end of a ZIP),
 * so it is robust to streamed archives that omit sizes from local headers. Only
 * text entries are inflated; everything else is tallied as media. Uses Node's
 * built-in zlib — no third-party dependency.
 */

const TEXT_EXT = /\.(txt|md|log|csv|json|vcf)$/i;
const MEDIA_EXT = /\.(jpe?g|png|gif|webp|heic|mp4|mov|3gp|mkv|avi|opus|m4a|aac|wav|mp3|ogg|pdf|zip)$/i;

const SIG_EOCD = 0x06054b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_LOCAL = 0x04034b50;

export type ZipExtract = {
  /** Concatenated text of every readable entry, each prefixed with its name. */
  text: string;
  /** How many entries looked like media (not ingested). */
  media: number;
  /** Names of the text entries that were read. */
  textFiles: string[];
};

/** Extract readable text from a ZIP buffer. Throws if it is not a ZIP. */
export function extractZipText(buf: Buffer): ZipExtract {
  // The End Of Central Directory record lives in the last ~22 bytes, plus up to
  // 64 KB of trailing comment. Scan backwards for its signature.
  let eocd = -1;
  const scanFrom = buf.length - 22;
  const scanTo = Math.max(0, buf.length - 22 - 0xffff);
  for (let i = scanFrom; i >= scanTo; i--) {
    if (buf.readUInt32LE(i) === SIG_EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a valid ZIP archive.");

  const entryCount = buf.readUInt16LE(eocd + 10);
  let ptr = buf.readUInt32LE(eocd + 16); // central directory offset

  const parts: string[] = [];
  const textFiles: string[] = [];
  let media = 0;

  for (let n = 0; n < entryCount; n++) {
    if (ptr + 46 > buf.length || buf.readUInt32LE(ptr) !== SIG_CENTRAL) break;
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.toString("utf8", ptr + 46, ptr + 46 + nameLen);
    ptr += 46 + nameLen + extraLen + commentLen;

    const base = name.split("/").pop() ?? name;
    if (!base || base.startsWith(".") || name.endsWith("/")) continue;

    if (TEXT_EXT.test(base)) {
      // Jump to the local header to find where the entry's data actually starts
      // (its own name/extra lengths can differ from the central record's).
      if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== SIG_LOCAL) continue;
      const lNameLen = buf.readUInt16LE(localOffset + 26);
      const lExtraLen = buf.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const data = buf.subarray(dataStart, dataStart + compSize);
      let out: Buffer;
      try {
        out = method === 0 ? Buffer.from(data) : inflateRawSync(data);
      } catch {
        continue; // unreadable entry — skip rather than fail the whole upload
      }
      textFiles.push(name);
      parts.push(`--- ${base} ---\n${out.toString("utf8").trim()}`);
    } else if (MEDIA_EXT.test(base)) {
      media++;
    }
  }

  return { text: parts.join("\n\n").trim(), media, textFiles };
}
