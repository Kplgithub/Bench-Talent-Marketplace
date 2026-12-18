import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { sessionMiddleware } from './lib/auth';
import { errorHandler } from './lib/errors';
import { authRouter } from './routes/auth';
import { oauthRouter } from './routes/oauth';
import { publicRouter } from './routes/public';
import { companyRouter } from './routes/company';
import { clientRouter } from './routes/client';
import { chatRouter } from './routes/chat';
import { notificationsRouter } from './routes/notifications';
import { paymentsRouter, webhookBodyParser, webhookHandler } from './routes/payments';
import { adminRouter } from './routes/admin';
import { blogPublicRouter } from './routes/blog-public';
import { supportRouter } from './routes/support';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  app.use(cookieParser());

  // The Razorpay webhook needs the raw body, so it is mounted before the JSON parser.
  app.post('/api/payments/webhook', webhookBodyParser, (req, res, next) => webhookHandler(req, res).catch(next));

  app.use(express.json({ limit: '2mb' }));
  app.use(sessionMiddleware);

  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT) || 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please wait a few minutes and try again.' } });
  const searchLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many searches. Please slow down.' } });

  app.get('/api/health', (_req, res) => res.json({ ok: true, name: config.brandName }));
  // Only credential endpoints are rate-limited; /me and /logout are called on every page render.
  app.use(['/api/auth/login', '/api/auth/signup', '/api/auth/forgot-password', '/api/auth/reset-password'], authLimiter);
  app.use('/api/auth/oauth', oauthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/public/search', searchLimiter);
  app.use('/api/public/contact', authLimiter);
  app.post(['/api/public/requirement-leads', '/api/public/alerts/set'], authLimiter);
  app.use('/api/public/blog', blogPublicRouter);
  app.use('/api/public', publicRouter);
  app.use('/api/company', companyRouter);
  app.use('/api/client', clientRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/support', supportRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/admin', adminRouter);

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);
  return app;
}
