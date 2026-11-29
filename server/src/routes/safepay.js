const express = require('express');
const pool = require('../db/pool');
const { requireAuth, requireRole } = require('../middleware/auth');
const SafepayCore = require('@sfpy/node-core');
const { createNotification } = require('./notifications');

const router = express.Router();

// This is Safepay's CURRENT official Express Checkout flow (@sfpy/node-core).
// The previous @sfpy/node-sdk package used here was deprecated and used a
// different, incompatible checkout mechanism - that's why the redirect
// never fired no matter what config we tried.
const SAFEPAY_HOST = 'https://sandbox.api.getsafepay.com'; // switch to https://api.getsafepay.com when going live
const safepay = SafepayCore(process.env.SAFEPAY_SECRET_KEY, {
  authType: 'secret',
  host: SAFEPAY_HOST,
});

const BACKEND_PUBLIC_URL = process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000';

// Short-lived in-memory map: Safepay tracker token -> pending purchase info.
// We set this ourselves right after creating the session, rather than
// relying on Safepay to echo back custom metadata (undocumented whether
// it round-trips), so we always know which credit/buyer a tracker is for.
const pendingCheckouts = new Map();

// Buyer: start a Safepay checkout for a listed credit.
router.post('/checkout/:creditId', requireAuth, requireRole('buyer'), async (req, res) => {
  const { creditId } = req.params;
  try {
    const check = await pool.query(
      `SELECT c.*, lp.bamboo_species FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       WHERE c.id = $1 AND c.status = 'listed'`,
      [creditId]
    );
    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Credit not found or no longer listed' });
    }
    const credit = check.rows[0];
    // Safepay expects amounts in the lowest currency denomination (paisas for PKR).
    const amountInPaisas = Math.round(parseFloat(credit.listed_price) * 100);

    // 1. Open a payment session with Safepay.
    const sessionResponse = await safepay.payments.session.setup({
      merchant_api_key: process.env.SAFEPAY_SANDBOX_KEY,
      intent: 'CYBERSOURCE',
      mode: 'payment',
      entry_mode: 'raw',
      currency: 'PKR',
      amount: amountInPaisas,
    });
    const trackerToken = sessionResponse.data.tracker.token;

    pendingCheckouts.set(trackerToken, { creditId, buyerId: req.user.id });

    // 2. Get a short-lived auth token needed to build the Checkout URL.
    //    NOTE: despite what Safepay's own docs show, this actually lives at
    //    client.passport, not auth.passport - verified against the
    //    package's real type definitions after auth.passport.create()
    //    threw "Cannot read properties of undefined".
    const authResponse = await safepay.client.passport.create();
    const authToken = authResponse.data;

    // 3. Build the hosted Checkout URL and send the buyer there directly -
    //    this is a real redirect to Safepay's own page, never embedded.
    //    NOTE: the real method is checkout.createCheckoutUrl (not
    //    checkouts.payment.create as the docs page shows), it takes `env`
    //    not `environment`, and it returns a plain string synchronously.
    const checkoutUrl = safepay.checkout.createCheckoutUrl({
      tracker: trackerToken,
      tbt: authToken,
      env: 'sandbox',
      source: 'hosted',
      redirect_url: `${BACKEND_PUBLIC_URL}/api/safepay/return`,
      cancel_url: `${BACKEND_PUBLIC_URL}/api/safepay/cancelled`,
    });

    res.json({ checkout_page_url: checkoutUrl, tracker: trackerToken });
  } catch (err) {
    console.error('Safepay checkout init error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Internal server error starting checkout' });
  }
});

// Buyer: check on a payment after returning from the checkout page. We
// don't rely on Safepay's redirect actually firing (it hasn't reliably,
// in testing) - instead the app calls this once it's back in control,
// and we ask Safepay directly for the tracker's real status. Safe to
// call more than once: the UPDATE is a no-op once status is no longer
// 'listed'.
router.get('/status/:tracker', requireAuth, requireRole('buyer'), async (req, res) => {
  const trackerToken = req.params.tracker;
  const pending = pendingCheckouts.get(trackerToken);

  if (!pending) {
    return res.status(404).json({ error: 'Unknown or already-resolved checkout' });
  }

  try {
    const statusResponse = await safepay.reporter.payments.fetch(trackerToken);
    console.log('SAFEPAY STATUS RAW RESPONSE:', JSON.stringify(statusResponse));

    // Defensive: their docs and actual response shape have disagreed before,
    // so try the documented shape first, then fall back to flatter shapes.
    const state = statusResponse?.data?.tracker?.state
      || statusResponse?.data?.state
      || statusResponse?.tracker?.state;

    if (state !== 'TRACKER_ENDED') {
      return res.json({ status: 'pending', tracker_state: state || 'unknown' });
    }

    pendingCheckouts.delete(trackerToken);

    const result = await pool.query(
      `UPDATE credits
       SET status = 'sold',
           buyer_id = $1,
           sold_at = now(),
           updated_at = now(),
           farmer_amount = ROUND(listed_price * 0.80, 2),
           admin_amount  = ROUND(listed_price * 0.20, 2),
           payout_status = 'pending'
       WHERE id = $2 AND status = 'listed' RETURNING *`,
      [pending.buyerId, pending.creditId]
    );

    const soldCredit = result.rows[0];
    if (soldCredit) {
      // Notify farmer their credit was sold
      await createNotification(
        soldCredit.farmer_id,
        '🎉 Credit Sold!',
        `Your carbon credit has been purchased for $${soldCredit.listed_price}. Your earnings of $${soldCredit.farmer_amount} are pending payout.`,
        'success',
        {},
        {
          titleKey: '🎉 Credit Sold!',
          bodyKey: 'Your carbon credit has been purchased for ${{price}}. Your earnings of ${{earnings}} are pending payout.',
          params: { price: soldCredit.listed_price, earnings: soldCredit.farmer_amount },
        }
      );
      // Notify buyer purchase confirmed
      await createNotification(
        pending.buyerId,
        '✅ Purchase Confirmed!',
        `You have successfully purchased a carbon credit for $${soldCredit.listed_price}. View it in My Purchases.`,
        'info',
        {},
        {
          titleKey: '✅ Purchase Confirmed!',
          bodyKey: 'You have successfully purchased a carbon credit for ${{price}}. View it in My Purchases.',
          params: { price: soldCredit.listed_price },
        }
      );
    }

    res.json({ status: 'sold', credit: soldCredit || null });
  } catch (err) {
    console.error('Safepay status check error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Could not check payment status' });
  }
});

// Safepay redirects the buyer's browser here as ?tracker=track_xxx once
// they finish on the hosted page. Left in place in case it ever fires,
// but the app no longer depends on it - /status/:tracker (above) is the
// reliable path since this redirect has not fired consistently in testing.
router.get('/return', async (req, res) => {
  const trackerToken = req.query.tracker;
  console.log('SAFEPAY RETURN HIT:', trackerToken);

  const pending = trackerToken ? pendingCheckouts.get(trackerToken) : null;
  if (trackerToken) pendingCheckouts.delete(trackerToken);

  if (!pending) {
    return res.redirect('greentrade://payment-cancelled');
  }

  try {
    const statusResponse = await safepay.reporter.payments.fetch(trackerToken);
    const state = statusResponse?.data?.tracker?.state
      || statusResponse?.data?.state
      || statusResponse?.tracker?.state;

    if (state !== 'TRACKER_ENDED') {
      console.warn('Safepay return - tracker not ended, state:', state);
      return res.redirect('greentrade://payment-cancelled');
    }

    await pool.query(
      `UPDATE credits
       SET status = 'sold',
           buyer_id = $1,
           sold_at = now(),
           updated_at = now(),
           farmer_amount = ROUND(listed_price * 0.80, 2),
           admin_amount  = ROUND(listed_price * 0.20, 2),
           payout_status = 'pending'
       WHERE id = $2 AND status = 'listed'`,
      [pending.buyerId, pending.creditId]
    );

    res.redirect(`greentrade://payment-success?credit_id=${pending.creditId}`);
  } catch (err) {
    console.error('Safepay return - error:', err.response?.data || err.message);
    res.redirect('greentrade://payment-cancelled');
  }
});

router.get('/cancelled', (req, res) => {
  res.redirect('greentrade://payment-cancelled');
});

module.exports = router;