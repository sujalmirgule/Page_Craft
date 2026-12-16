import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { Portfolio } from '../models/Portfolio.js';
import { PaymentTransaction } from '../models/PaymentTransaction.js';
import { DesignPurchase } from '../models/DesignPurchase.js';
import { createUserNotification } from '../services/notifications.js';
import {
  PLAN_ENTITLEMENTS,
  getPlanEntitlements,
  ProviderNotConfiguredError,
} from '../services/entitlements.js';
import {
  createRazorpayOrder,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpay.js';

const CheckoutSchema = z.object({
  plan: z.enum(['pro', 'business']),
});

const VerifySubscriptionPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export function createBillingRouter(jwtAccessSecret: string): Router {
  const router = Router();

  // GET /api/v1/billing/plans — Official Free / Pro / Business plans & caller usage
  router.get('/plans', authenticate(jwtAccessSecret), async (req: Request, res: Response): Promise<void> => {
    try {
      const user = await User.findById(req.user!.id);
      const entitlements = getPlanEntitlements(user?.plan);
      const [portfoliosCount, transactions, creatorSales] = await Promise.all([
        Portfolio.countDocuments({ ownerId: new mongoose.Types.ObjectId(req.user!.id) }),
        PaymentTransaction.find({ userId: new mongoose.Types.ObjectId(req.user!.id) }).sort({ createdAt: -1 }).limit(20),
        DesignPurchase.find({ creatorId: new mongoose.Types.ObjectId(req.user!.id), status: 'paid' }),
      ]);

      const creatorEarningsInr = creatorSales.reduce((acc, item) => acc + (item.creatorShareInr || 0), 0);

      res.status(200).json({
        success: true,
        data: {
          currentPlan: user?.plan || 'free',
          entitlements,
          allPlans: PLAN_ENTITLEMENTS,
          usage: {
            portfoliosCount,
            aiRequestsThisMonth: user?.aiRequestsThisMonth ?? 0,
            aiLimit: entitlements.aiRequestsPerMonth,
          },
          creatorRevenue: {
            salesCount: creatorSales.length,
            creatorEarningsInr,
            platformSplitPercent: 30,
            creatorSplitPercent: 70,
          },
          transactions,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'BILLING_PLANS_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/billing/checkout-order — Create Razorpay checkout order for Pro / Business plan
  router.post(
    '/checkout-order',
    authenticate(jwtAccessSecret),
    validateBody(CheckoutSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const targetPlan = req.body.plan as 'pro' | 'business';
        const planSpec = PLAN_ENTITLEMENTS[targetPlan];

        const order = await createRazorpayOrder({
          amountInr: planSpec.priceMonthlyInr,
          receipt: `plan_${targetPlan}_${Date.now().toString(36)}`,
          notes: { userId: req.user!.id, targetPlan },
        });

        const tx = new PaymentTransaction({
          userId: new mongoose.Types.ObjectId(req.user!.id),
          purpose: 'subscription',
          targetPlan,
          amountInr: planSpec.priceMonthlyInr,
          razorpayOrderId: order.id,
          status: 'created',
        });
        await tx.save();

        res.status(201).json({
          success: true,
          data: {
            order,
            transactionId: tx._id.toString(),
            keyId: process.env.RAZORPAY_KEY_ID,
          },
        });
      } catch (err: any) {
        if (err instanceof ProviderNotConfiguredError) {
          res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
          return;
        }
        res.status(502).json({ success: false, error: { code: 'RAZORPAY_ORDER_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/billing/verify-payment — Strictly verify HMAC-SHA256 Razorpay payment before upgrading plan
  router.post(
    '/verify-payment',
    authenticate(jwtAccessSecret),
    validateBody(VerifySubscriptionPaymentSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

        const valid = verifyRazorpayPaymentSignature({
          orderId: razorpayOrderId,
          paymentId: razorpayPaymentId,
          signature: razorpaySignature,
        });
        if (!valid) {
          res.status(400).json({
            success: false,
            error: { code: 'INVALID_PAYMENT_SIGNATURE', message: 'Razorpay signature verification failed' },
          });
          return;
        }

        const tx = await PaymentTransaction.findOne({
          razorpayOrderId,
          userId: new mongoose.Types.ObjectId(req.user!.id),
        });
        if (!tx) {
          res.status(404).json({ success: false, error: { code: 'TRANSACTION_NOT_FOUND', message: 'Order transaction not found' } });
          return;
        }

        if (tx.status !== 'captured') {
          tx.status = 'captured';
          tx.razorpayPaymentId = razorpayPaymentId;
          await tx.save();

          if (tx.purpose === 'subscription' && tx.targetPlan) {
            const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            await User.findByIdAndUpdate(req.user!.id, {
              $set: { plan: tx.targetPlan, subscriptionExpiresAt: expires },
            });
            await createUserNotification({
              userId: req.user!.id,
              type: 'billing_update',
              title: `Upgraded to ${PLAN_ENTITLEMENTS[tx.targetPlan].name}`,
              message: `Your Razorpay payment was verified and your plan is active until ${expires.toISOString().slice(0, 10)}.`,
              linkUrl: '/billing',
            });
          }
        }

        const updatedUser = await User.findById(req.user!.id);
        res.status(200).json({
          success: true,
          data: { transaction: tx, plan: updatedUser?.plan, subscriptionExpiresAt: updatedUser?.subscriptionExpiresAt },
        });
      } catch (err: any) {
        if (err instanceof ProviderNotConfiguredError) {
          res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
          return;
        }
        res.status(500).json({ success: false, error: { code: 'PAYMENT_VERIFY_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/billing/webhook — Idempotent Razorpay webhook receiver
  router.post('/webhook', async (req: Request, res: Response): Promise<void> => {
    try {
      const sig = String(req.headers['x-razorpay-signature'] || '');
      const eventId = String(req.headers['x-razorpay-event-id'] || '');
      const rawBody = JSON.stringify(req.body);

      const valid = verifyRazorpayWebhookSignature(rawBody, sig);
      if (!valid) {
        res.status(401).json({ success: false, error: { code: 'INVALID_WEBHOOK_SIGNATURE', message: 'Invalid Razorpay webhook signature' } });
        return;
      }

      if (eventId) {
        const duplicate = await PaymentTransaction.findOne({ razorpayEventId: eventId });
        if (duplicate) {
          res.status(200).json({ success: true, deduplicated: true });
          return;
        }
      }

      const eventType = req.body?.event;
      const paymentEntity = req.body?.payload?.payment?.entity;
      if (eventType === 'payment.captured' && paymentEntity?.order_id) {
        const tx = await PaymentTransaction.findOne({ razorpayOrderId: paymentEntity.order_id });
        if (tx && tx.status !== 'captured') {
          tx.status = 'captured';
          tx.razorpayPaymentId = paymentEntity.id;
          if (eventId) tx.razorpayEventId = eventId;
          await tx.save();
          if (tx.purpose === 'subscription' && tx.targetPlan) {
            await User.findByIdAndUpdate(tx.userId, {
              $set: { plan: tx.targetPlan, subscriptionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
            });
          }
        }
      }

      res.status(200).json({ success: true, received: true });
    } catch (err: any) {
      if (err instanceof ProviderNotConfiguredError) {
        res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({ success: false, error: { code: 'WEBHOOK_ERROR', message: err.message } });
    }
  });

  return router;
}
