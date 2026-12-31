import { Router } from 'express';
import { z } from 'zod';
import { SavingsChallenge } from './models.js';

export const savingsChallengeRouter = Router();
const challenge = { _id: '365-day' };
const selection = z.strictObject({ amount: z.number().int().min(1).max(365), saved: z.boolean() });

savingsChallengeRouter.get('/', async (_req, res) => {
  const record = await SavingsChallenge.findOne(challenge).lean();
  res.json({ savedAmounts: record?.savedAmounts ?? [] });
});

savingsChallengeRouter.put('/', async (req, res) => {
  const { amount, saved } = selection.parse(req.body);
  if (saved) {
    await SavingsChallenge.updateOne(challenge, { $addToSet: { savedAmounts: amount } }, { upsert: true });
  } else {
    await SavingsChallenge.updateOne(challenge, { $pull: { savedAmounts: amount } });
  }
  res.json({ amount, saved });
});
