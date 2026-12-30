import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { encrypt, decrypt } from './encryption.js';
import { Memory } from './models.js';

export const memoryRouter = Router();
const idSchema = z.uuidv4();
const common = {
  title: z.string().trim().min(1).max(120),
  text: z.string().max(15000),
};
const person = {
  ...common,
  kind: z.literal('person'),
  relationship: z.string().trim().max(60),
};
const story = {
  ...common,
  kind: z.literal('story'),
  text: common.text.refine(value => value.trim().length > 0),
  happenedOn: z.iso.date().nullable(),
  personIds: z.array(idSchema).max(30).refine(ids => new Set(ids).size === ids.length),
};
const createBody = z.discriminatedUnion('kind', [z.strictObject(person), z.strictObject(story)]);
const version = z.number().int().positive();
const updateBody = z.discriminatedUnion('kind', [z.strictObject({ ...person, version }), z.strictObject({ ...story, version })]);
const emptyBody = z.strictObject({});

function readField(record, field, part) {
  if (!record[field].startsWith('v2.')) throw new Error('Invalid memory record.');
  return decrypt(record[field], `memory:${record.kind}:${record.id}:${part}`);
}

function summary(record) {
  return {
    ...readField(record, 'encryptedSummary', 'summary'),
    id: record.id,
    kind: record.kind,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function detail(record) {
  return { ...summary(record), text: readField(record, 'encryptedText', 'text') };
}

async function prepare(id, { kind, text, ...fields }) {
  if (kind === 'story' && fields.personIds.length) {
    const count = await Memory.countDocuments({ kind: 'person', id: { $in: fields.personIds } });
    if (count !== fields.personIds.length) {
      throw Object.assign(new Error('A linked person is no longer available. Reload Memories and update the links.'), { status: 409 });
    }
  }
  return {
    encryptedSummary: encrypt(fields, `memory:${kind}:${id}:summary`),
    encryptedText: encrypt(text, `memory:${kind}:${id}:text`),
  };
}

const missing = res => res.status(404).json({ error: 'Memory entry not found.' });

memoryRouter.get('/', async (_req, res) => {
  const records = await Memory.find().select('-encryptedText').lean();
  res.json(records.map(summary));
});

memoryRouter.get('/:id', async (req, res) => {
  const record = await Memory.findOne({ id: idSchema.parse(req.params.id) }).lean();
  return record ? res.json(detail(record)) : missing(res);
});

memoryRouter.post('/', async (req, res) => {
  const data = createBody.parse(req.body);
  const id = randomUUID();
  const record = await Memory.create({ id, kind: data.kind, ...await prepare(id, data) });
  res.status(201).json(detail(record));
});

memoryRouter.patch('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { version, ...data } = updateBody.parse(req.body);
  const fields = await prepare(id, data);
  const record = await Memory.findOneAndUpdate({ id, kind: data.kind, version }, {
    $set: fields,
    $inc: { version: 1 },
  }, { returnDocument: 'after' }).lean();
  if (record) return res.json(detail(record));
  if (!await Memory.exists({ id, kind: data.kind })) return missing(res);
  res.status(409).json({ error: 'This entry changed in another tab. Copy any unsaved text and reopen it before saving.' });
});

memoryRouter.delete('/:id', async (req, res) => {
  emptyBody.parse(req.body ?? {});
  const result = await Memory.deleteOne({ id: idSchema.parse(req.params.id) });
  if (!result.deletedCount) return missing(res);
  // Story links are optional. Removing a profile leaves its stories intact.
  res.json({ ok: true });
});
