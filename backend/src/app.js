// Builds the Express app without starting a server, so tests can create
// their own instance. The server itself is started in index.js.
import { existsSync } from 'node:fs';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import apiRoutes from './routes/index.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind a proxy (Docker, a load balancer) so req.ip / req.secure are correct.
  app.set('trust proxy', 1);

  if (!config.isTest) app.use(requestLogger);
  // NFR-2.2: HTTPS/TLS terminates in front of this in production.
  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  // With a cross-site (SameSite=None) cookie, browsers attach it to requests
  // from any site, so reject state-changing requests from unknown origins.
  app.use('/api', (req, res, next) => {
    const origin = req.get('origin');
    if (!origin || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const self = `${req.protocol}://${req.get('host')}`;
    if (origin === self || config.clientOrigins.includes(origin)) return next();
    res.status(403).json({ error: 'Request origin not allowed.', code: 'BAD_ORIGIN' });
  });
  app.use(cookieParser());
  app.use(express.json({ limit: config.jsonLimit }));

  app.use('/api', apiRoutes);
  app.use('/api', apiNotFound);
  // Single-service deploys (e.g. Render): serve the built frontend from the same
  // origin so the SameSite=lax session cookie works. The app uses HashRouter,
  // so no SPA fallback route is needed.
  if (config.staticDir && existsSync(config.staticDir)) {
    app.use(express.static(config.staticDir));
  }
  app.use(errorHandler);
  return app;
}
