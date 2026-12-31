import { createHash, timingSafeEqual } from 'node:crypto';
import { readNotes, saveNote } from './_store.js';

// SHA-256 of the inbox key. The key itself lives only in the private inbox link.
const KEY_HASH = '09a0a8b1790c7708f8a4a619c3695564c01c126691b5203b57fd1ad7f7928183';
const MAX = 3000;

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

export async function POST(request) {
  const raw = await request.text();
  if (raw.length > MAX * 8) return json({ error: 'too_long' }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (clean(body?.website)) return json({ ok: true }); // hidden field: only bots fill it

  const note = { moment: clean(body?.moment), advice: clean(body?.advice) };
  if (!note.moment && !note.advice) return json({ error: 'empty' }, 400);
  if (note.moment.length > MAX || note.advice.length > MAX) return json({ error: 'too_long' }, 413);

  try {
    await saveNote(note);
  } catch (error) {
    console.error('Saving a note failed:', error.message);
    return json({ error: 'unavailable' }, 503);
  }
  return json({ ok: true }, 201);
}

export async function GET(request) {
  const key = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  const hash = createHash('sha256').update(key).digest();
  if (!timingSafeEqual(hash, Buffer.from(KEY_HASH, 'hex'))) return json({ error: 'not_found' }, 404);

  try {
    return json({ notes: await readNotes() });
  } catch (error) {
    console.error('Reading notes failed:', error.message);
    return json({ error: 'unavailable' }, 503);
  }
}
