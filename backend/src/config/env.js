import dotenv from 'dotenv';
dotenv.config();

// A missing secret lets anyone forge login tokens: refuse to start.
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be set');
if (process.env.JWT_SECRET.length < 32) {
  // Warn instead of failing so a deployed instance with an older short secret keeps running.
  console.warn('JWT_SECRET is shorter than 32 characters: replace it with a long random value');
}

export const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  openAiApiKey: process.env.OPENAI_API_KEY,
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  telegramChatId: process.env.TELEGRAM_CHAT_ID,
  telegramWebhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET,
  n8nWebhookUrl: process.env.N8N_WEBHOOK_URL
};
