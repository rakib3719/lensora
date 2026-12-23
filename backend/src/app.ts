import cookieParser from 'cookie-parser';
import cors, { type CorsOptions } from 'cors';
import express, { type Application, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

import { checkDatabaseConnection } from './lib/prisma';
import config from './app/config';
import { API_PREFIX } from './app/constants';
import globalErrorHandler from './app/middlewares/globalErrorHandler';
import notFound from './app/middlewares/notFound';
import requestLogger from './app/middlewares/requestLogger';
import { stripeWebhook } from './app/modules/payments/payments.controller';
import router from './app/routes';
import sendResponse from './app/utils/sendResponse';

const app: Application = express();

if (config.app.nodeEnv === 'production') {
  app.set('trust proxy', 1);
}

const corsOptions: CorsOptions = {
  origin: config.app.corsOrigins.includes('*') ? '*' : [...config.app.corsOrigins],
  credentials: true
};

app.use(helmet());
app.use(cors(corsOptions));
app.use(cookieParser());

app.post(
  `${API_PREFIX}/payments/stripe/webhook`,
  express.raw({ type: 'application/json' }),
  stripeWebhook
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(requestLogger);

app.use(
  '/api',
  rateLimit({
    windowMs: config.app.rateLimit.windowMs,
    limit: config.app.rateLimit.max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests. Please try again later.'
    }
  })
);

app.get('/health', (_req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Server is healthy.',
    data: {
      status: 'ok',
      environment: config.app.nodeEnv,
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    }
  });
});

app.get('/health/ready', async (_req: Request, res: Response) => {
  const dbCheck = await checkDatabaseConnection();

  if (!dbCheck.ok) {
    sendResponse(res, {
      statusCode: 503,
      success: false,
      message: 'Database connection is not ready.',
      data: {
        status: 'not_ready',
        database: 'disconnected',
        reason: dbCheck.reason ?? 'CONNECTION_ERROR'
      }
    });
    return;
  }

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Database connection is ready.',
    data: {
      status: 'ready',
      database: 'connected',
      latencyMs: dbCheck.latencyMs
    }
  });
});

app.use(API_PREFIX, router);
app.use(notFound);
app.use(globalErrorHandler);

export default app;
