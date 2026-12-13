import { readFile, writeFile } from 'node:fs/promises';

// Some system zip builds store UTF-8 bytes without the UTF-8 name flag.
// Only used on the small, single-disk, unencrypted ZIP we just produced.
export async function labelUtf8Names(filename) {
  const archive = await readFile(filename);
  const end = archive.length - 22;
  if (end < 0 || archive.readUInt32LE(end) !== 0x06054b50) throw Error('Expected a ZIP without a comment');
  const count = archive.readUInt16LE(end + 10);
  let entry = archive.readUInt32LE(end + 16);
  if (count === 65535 || entry === 0xffffffff) throw Error('ZIP64 package too large');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  for (let i = 0; i < count; i++) {
    if (archive.readUInt32LE(entry) !== 0x02014b50) throw Error('Bad ZIP central directory');
    const local = archive.readUInt32LE(entry + 42);
    const length = archive.readUInt16LE(entry + 28);
    const bytes = archive.subarray(entry + 46, entry + 46 + length);
    if (
      archive.readUInt32LE(local) !== 0x04034b50 ||
      !bytes.equals(archive.subarray(local + 30, local + 30 + length))
    )
      throw Error('Inconsistent ZIP filenames');
    if (bytes.some((byte) => byte > 127)) {
      decoder.decode(bytes);
      for (const flags of [local + 6, entry + 8])
        archive.writeUInt16LE(archive.readUInt16LE(flags) | 0x0800, flags);
    }
    entry += 46 + length + archive.readUInt16LE(entry + 30) + archive.readUInt16LE(entry + 32);
  }
  if (entry !== end) throw Error('Unexpected ZIP directory size');
  await writeFile(filename, archive);
}
