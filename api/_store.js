import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { get, list, put } from '@vercel/blob';

const PREFIX = 'honestly/';
const LOCAL_DIR = 'honestly-notes.local'; // git-ignored, only used by `npm run dev`

const hasBlob = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

// Only the two answers are saved: no name, IP address or device details.
export async function saveNote(note) {
  const name = `${randomUUID()}.json`;
  const body = JSON.stringify(note);
  if (hasBlob()) {
    await put(PREFIX + name, body, { access: 'private', contentType: 'application/json' });
  } else if (!process.env.VERCEL) {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(`${LOCAL_DIR}/${name}`, body);
  } else {
    throw new Error('No Blob store is connected to this project');
  }
}

const dayInDhaka = (date) => date.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }); // YYYY-MM-DD

async function readBlobs() {
  const found = [];
  let cursor;
  do {
    const page = await list({ prefix: PREFIX, limit: 1000, cursor });
    found.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  const notes = [];
  for (let i = 0; i < found.length; i += 20) {
    notes.push(...await Promise.all(found.slice(i, i + 20).map(async (blob) => {
      const file = await get(blob.pathname, { access: 'private' });
      if (file?.statusCode !== 200) throw new Error('Could not read a saved note');
      return { ...await new Response(file.stream).json(), at: new Date(blob.uploadedAt) };
    })));
  }
  return notes;
}

async function readLocal() {
  const names = await readdir(LOCAL_DIR).catch(() => []);
  return Promise.all(names.map(async (name) => {
    const path = `${LOCAL_DIR}/${name}`;
    return { ...JSON.parse(await readFile(path, 'utf8')), at: (await stat(path)).mtime };
  }));
}

export async function readNotes() {
  if (!hasBlob() && process.env.VERCEL) throw new Error('No Blob store is connected to this project');
  const notes = hasBlob() ? await readBlobs() : await readLocal();
  // Newest first, but only the day leaves the server: an exact time could give someone away.
  return notes
    .sort((a, b) => b.at - a.at)
    .map(({ moment, advice, at }) => ({ moment, advice, day: dayInDhaka(at) }));
}
