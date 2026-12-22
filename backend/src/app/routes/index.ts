import { Router, type Request, type Response } from 'express';

import config from '../config';
import sendResponse from '../utils/sendResponse';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Lensora API v1 is running.',
    data: {
      service: 'lensora-backend',
      version: 'v1',
      timezone: config.app.timezone,
      currency: config.app.defaultCurrency
    }
  });
});

export default router;
