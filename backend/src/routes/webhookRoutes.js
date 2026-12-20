import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { telegramWebhookController } from './telegramController.js';

// Telegram sends the secret_token given to setWebhook in this header; without it anyone could post fake updates.
export function validTelegramSecret(header, secret = env.telegramWebhookSecret) {
  if (!secret) return true; // not configured yet: see README "Telegram webhook secret"
  const a = Buffer.from(String(header || ''));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const router = express.Router();

router.post('/telegram', async (req, res) => {
  if (!validTelegramSecret(req.get('X-Telegram-Bot-Api-Secret-Token'))) return res.sendStatus(401);
  try {
    await telegramWebhookController(req, res);
  } catch (error) {
    console.error('Webhook error:', error);
    return res.sendStatus(200);
  }
});

export default router;
