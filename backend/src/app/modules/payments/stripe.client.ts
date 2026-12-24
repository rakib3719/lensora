import Stripe from 'stripe';

import { requireStripeConfig } from '../../config';
import AppError from '../../errors/AppError';

export const getStripeClient = (): { stripe: Stripe; webhookSecret: string } => {
  let stripeCfg: ReturnType<typeof requireStripeConfig>;
  try {
    stripeCfg = requireStripeConfig();
  } catch {
    throw new AppError(
      503,
      'Stripe test-mode payments are not configured yet. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in backend/.env.'
    );
  }

  if (!stripeCfg.STRIPE_SECRET_KEY.startsWith('sk_test_')) {
    throw new AppError(503, 'Lensora only permits Stripe test-mode secret keys.');
  }

  return {
    stripe: new Stripe(stripeCfg.STRIPE_SECRET_KEY),
    webhookSecret: stripeCfg.STRIPE_WEBHOOK_SECRET
  };
};
