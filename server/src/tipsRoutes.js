import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { decrypt, encrypt } from './encryption.js';
import { Tip } from './models.js';

export const tipsRouter = Router();
const fields = z.strictObject({
  title: z.string().trim().min(1).max(120),
  category: z.enum(['tip', 'how-to', 'recipe', 'other']),
  text: z.string().trim().min(1).max(15000),
});
const versionBody = z.strictObject({ version: z.number().int().positive() });
const editBody = fields.extend(versionBody.shape);
const context = id => `tip:${id}`;

function entry(record) {
  return {
    ...decrypt(record.encrypted, context(record._id)),
    id: record._id,
    version: record.version,
    updatedAt: record.updatedAt,
  };
}

async function staleEntry(id, res) {
  if (!await Tip.exists({ _id: id })) return res.status(404).json({ error: 'Note not found.' });
  return res.status(409).json({ error: 'This note changed in another tab. Reload your notes before making changes.' });
}

tipsRouter.get('/', async (_req, res) => {
  const records = await Tip.find().sort({ updatedAt: -1, _id: -1 }).lean();
  res.json(records.map(entry));
});

tipsRouter.post('/', async (req, res) => {
  const data = fields.parse(req.body);
  const id = randomUUID();
  const record = await Tip.create({ _id: id, encrypted: encrypt(data, context(id)) });
  res.status(201).json(entry(record));
});

tipsRouter.patch('/:id', async (req, res) => {
  const id = z.uuidv4().parse(req.params.id);
  const { version, ...data } = editBody.parse(req.body);
  const record = await Tip.findOneAndUpdate({ _id: id, version }, {
    $set: { encrypted: encrypt(data, context(id)) },
    $inc: { version: 1 },
  }, { returnDocument: 'after' }).lean();
  return record ? res.json(entry(record)) : staleEntry(id, res);
});

tipsRouter.delete('/:id', async (req, res) => {
  const id = z.uuidv4().parse(req.params.id);
  const { version } = versionBody.parse(req.body);
  const result = await Tip.deleteOne({ _id: id, version });
  return result.deletedCount ? res.json({ ok: true }) : staleEntry(id, res);
});
