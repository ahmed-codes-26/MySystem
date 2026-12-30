import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { ownerPassword, verifyOwnerPassword } from './auth.js';
import { config } from './config.js';
import { startOfLocalDay } from './dates.js';
import { decrypt, encrypt } from './encryption.js';
import { YearLetter } from './models.js';

export const yearLetterRouter = Router();
const letterId = 'december-2027';
const openDay = '2027-12-31';
const text = z.string().max(7500);
const hasText = ({ reflection, plans }) => Boolean(reflection.trim() || plans.trim());
const fields = { reflection: text, plans: text, password: ownerPassword };
const sealBody = z.strictObject(fields).refine(hasText);
const editBody = z.strictObject({ ...fields, version: z.number().int().positive() }).refine(hasText);
const passwordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in 15 minutes.' },
});

const encryptionContext = opensAt => `year-letter:${letterId}:${opensAt.toISOString()}`;
const findLetter = () => YearLetter.findById(letterId).select('-encrypted').lean();
const locked = res => res.status(423).json({ error: 'Your letter stays sealed until its opening date.' });
const missing = res => res.status(404).json({ error: 'No year letter has been saved yet.' });
const incorrect = res => res.status(403).json({ error: 'The password is incorrect. Your letter has not been saved.' });

function status(record, now = new Date()) {
  const opensAt = record?.opensAt ?? startOfLocalDay(openDay);
  return {
    state: !record ? 'empty' : now < opensAt ? 'sealed' : 'available',
    opensAt,
    timeZone: record?.timeZone ?? config.APP_TIMEZONE,
    serverNow: now,
    sealedAt: record?.sealedAt ?? null,
  };
}

yearLetterRouter.get('/', async (_req, res) => {
  res.json(status(await findLetter()));
});

yearLetterRouter.post('/', passwordLimit, async (req, res) => {
  const { password, ...content } = sealBody.parse(req.body);
  if (!await verifyOwnerPassword(password)) return incorrect(res);
  const opensAt = startOfLocalDay(openDay);
  try {
    const record = await YearLetter.create({
      _id: letterId, sealedAt: new Date(), opensAt, timeZone: config.APP_TIMEZONE,
      encrypted: encrypt(content, encryptionContext(opensAt)),
    });
    res.status(201).json(status(record));
  } catch (error) {
    if (error.code !== 11000) throw error;
    res.status(409).json({ error: 'A year letter is already saved.' });
  }
});

yearLetterRouter.get('/content', async (_req, res) => {
  // Filter by server time before selecting the encrypted letter.
  const record = await YearLetter.findOne({ _id: letterId, opensAt: { $lte: new Date() } }).lean();
  if (!record) return await YearLetter.exists({ _id: letterId }) ? locked(res) : missing(res);
  if (!record.encrypted.startsWith('v2.')) throw new Error('Invalid year letter.');
  res.json({ ...decrypt(record.encrypted, encryptionContext(record.opensAt)), version: record.version });
});

yearLetterRouter.patch('/content', passwordLimit, async (req, res) => {
  const { password, version, ...content } = editBody.parse(req.body);
  const record = await findLetter();
  if (!record) return missing(res);
  if (record.opensAt > new Date()) return locked(res);
  if (!await verifyOwnerPassword(password)) return incorrect(res);
  const updated = await YearLetter.updateOne({ _id: letterId, opensAt: record.opensAt, version }, {
    $set: { encrypted: encrypt(content, encryptionContext(record.opensAt)) },
    $inc: { version: 1 },
  });
  if (!updated.matchedCount) return res.status(409).json({ error: 'This letter changed in another tab. Reopen it before editing again.' });
  res.json({ ...content, version: version + 1 });
});
