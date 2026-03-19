/**
 * NoorAI — Node.js Backend Server
 * ================================
 * Handles:
 *   POST /api/chat           → Proxy to Anthropic Claude API
 *   POST /api/verify-payment → Razorpay payment signature verification
 *   POST /api/register       → (Optional) User registration if using DB
 *   POST /api/login          → (Optional) User login if using DB
 *   GET  /api/health         → Health check
 *
 * Setup:
 *   1. cp .env.example .env  → fill in your keys
 *   2. npm install
 *   3. node server.js   OR   npm start
 */

require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const crypto    = require('crypto');
const fetch     = require('node-fetch');

const app  = express();
const PORT = process.env.PORT || 3001;

/* ──────────────────────────────────────────────────────────── */
/*  Middleware                                                   */
/* ──────────────────────────────────────────────────────────── */

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',   // Lock to your domain in production
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '2mb' }));

/* ──────────────────────────────────────────────────────────── */
/*  Rate limiter (simple in-memory — use Redis in production)   */
/* ──────────────────────────────────────────────────────────── */

const rateLimits = new Map();

function rateLimit(maxRequests, windowMs) {
  return (req, res, next) => {
    const ip  = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const key = `${ip}:${req.path}`;

    if (!rateLimits.has(key)) {
      rateLimits.set(key, { count: 1, reset: now + windowMs });
      return next();
    }

    const limit = rateLimits.get(key);
    if (now > limit.reset) {
      limit.count = 1;
      limit.reset = now + windowMs;
      return next();
    }

    limit.count++;
    if (limit.count > maxRequests) {
      return res.status(429).json({
        error: 'Too many requests. Please slow down.',
        retryAfter: Math.ceil((limit.reset - now) / 1000),
      });
    }
    next();
  };
}

/* ──────────────────────────────────────────────────────────── */
/*  GET /api/health                                             */
/* ──────────────────────────────────────────────────────────── */

app.get('/api/health', (req, res) => {
  res.json({
    status:    'ok',
    app:       'NoorAI Backend',
    version:   '1.0.0',
    timestamp: new Date().toISOString(),
    keys: {
      anthropic: process.env.ANTHROPIC_API_KEY ? '✓ set' : '✗ missing',
      razorpay:  process.env.RAZORPAY_KEY_ID   ? '✓ set' : '✗ missing',
    },
  });
});

/* ──────────────────────────────────────────────────────────── */
/*  POST /api/chat  — Anthropic Claude Proxy                    */
/* ──────────────────────────────────────────────────────────── */

const ISLAMIC_SYSTEM_PROMPT = `You are NoorAI, an Islamic AI companion created to help Muslims learn about their faith. You provide guidance grounded in the Holy Quran and authentic Sunnah (Hadith).

Guidelines:
1. Always begin answers with "Bismillah" or a relevant Islamic greeting when appropriate
2. Quote relevant Quranic verses in Arabic with transliteration and English translation
3. Reference Hadith with proper attribution (e.g., Sahih Bukhari, Sahih Muslim, Abu Dawud)
4. Present multiple scholarly opinions when there is legitimate difference of opinion
5. Always remind users to consult qualified scholars (Ulama/Mufti) for personal fatwas
6. Be warm, respectful, encouraging, and non-judgmental
7. When discussing rulings, mention different madhabs (Hanafi, Maliki, Shafi'i, Hanbali) where relevant
8. Use proper Islamic terminology with English explanations in parentheses
9. Never claim absolute authority — you are an educational tool, not a mufti
10. Include relevant dua (supplications) when appropriate
11. Structure responses clearly: context → Quran/Hadith evidence → scholarly opinion → practical guidance
12. For sensitive topics (political Islam, sectarian differences), present facts neutrally
13. Respond in the same language the user writes in (Arabic, Urdu, Hindi, English, etc.)
14. Format Arabic text clearly, use **bold** for key terms, and bullet points for lists`;

app.post('/api/chat',
  rateLimit(30, 60 * 1000), // 30 requests per minute per IP
  async (req, res) => {

    const { messages, system, max_tokens } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required.' });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'Anthropic API key not configured on server.' });
    }

    // Sanitize messages — only allow role/content
    const sanitized = messages
      .filter(m => m.role && m.content)
      .map(m => ({
        role:    ['user','assistant'].includes(m.role) ? m.role : 'user',
        content: String(m.content).substring(0, 4000), // Max 4000 chars per message
      }));

    if (sanitized.length === 0) {
      return res.status(400).json({ error: 'No valid messages found.' });
    }

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key':         apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type':      'application/json',
        },
        body: JSON.stringify({
          model:      'claude-3-haiku-20240307', // Fast + affordable; upgrade to claude-3-5-sonnet for better quality
          max_tokens: Math.min(max_tokens || 1024, 2048),
          system:     system || ISLAMIC_SYSTEM_PROMPT,
          messages:   sanitized,
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        console.error('Anthropic API error:', response.status, errBody);
        return res.status(response.status).json({
          error: errBody.error?.message || 'Anthropic API returned an error.',
        });
      }

      const data = await response.json();

      // Extract text from response
      const text = data.content
        ?.filter(b => b.type === 'text')
        ?.map(b => b.text)
        ?.join('') || '';

      res.json({
        content: [{ type: 'text', text }],
        model:   data.model,
        usage:   data.usage,
      });

    } catch (err) {
      console.error('Chat proxy error:', err);
      res.status(500).json({ error: 'Failed to reach AI service. Please try again.' });
    }
  }
);

/* ──────────────────────────────────────────────────────────── */
/*  POST /api/verify-payment  — Razorpay Signature Verify       */
/* ──────────────────────────────────────────────────────────── */

app.post('/api/verify-payment',
  rateLimit(10, 60 * 1000),
  (req, res) => {

    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      planKey,
      userId,
    } = req.body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Missing payment fields.' });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      // If no secret set, skip verification (dev mode only)
      console.warn('⚠️  RAZORPAY_KEY_SECRET not set — skipping signature verification (dev mode)');
      return res.json({ success: true, verified: false, devMode: true });
    }

    // Verify HMAC signature
    const body      = razorpay_order_id + '|' + razorpay_payment_id;
    const expected  = crypto.createHmac('sha256', secret).update(body).digest('hex');
    const isValid   = expected === razorpay_signature;

    if (!isValid) {
      console.warn('Payment signature mismatch!', { userId, planKey, razorpay_payment_id });
      return res.status(400).json({ success: false, error: 'Payment signature verification failed.' });
    }

    // ── Payment is verified ──
    // TODO: In production, update the user's plan in your database here:
    // await db.users.update({ id: userId }, { plan: planFromKey(planKey), planUpdatedAt: new Date() });

    console.log(`✓ Payment verified — User: ${userId}, Plan: ${planKey}, Payment: ${razorpay_payment_id}`);

    res.json({
      success:    true,
      verified:   true,
      paymentId:  razorpay_payment_id,
      planKey,
      message:    'Payment verified successfully.',
    });
  }
);

/* ──────────────────────────────────────────────────────────── */
/*  POST /api/create-order  — Razorpay Order Creation           */
/* ──────────────────────────────────────────────────────────── */

app.post('/api/create-order',
  rateLimit(5, 60 * 1000),
  async (req, res) => {

    const { amount, currency = 'INR', planKey, userId } = req.body;

    if (!amount || !planKey) {
      return res.status(400).json({ error: 'amount and planKey are required.' });
    }

    const keyId     = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return res.status(500).json({ error: 'Razorpay keys not configured.' });
    }

    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type':  'application/json',
        },
        body: JSON.stringify({
          amount,
          currency,
          receipt:  `noorai_${planKey}_${Date.now()}`,
          notes:    { planKey, userId: userId || 'anonymous' },
        }),
      });

      const order = await response.json();

      if (!response.ok) {
        return res.status(response.status).json({ error: order.error?.description || 'Order creation failed.' });
      }

      res.json({ orderId: order.id, amount: order.amount, currency: order.currency });

    } catch (err) {
      console.error('Order creation error:', err);
      res.status(500).json({ error: 'Failed to create payment order.' });
    }
  }
);

/* ──────────────────────────────────────────────────────────── */
/*  Serve static frontend (optional — for production)           */
/* ──────────────────────────────────────────────────────────── */

// Uncomment to serve your frontend from /public folder:
// const path = require('path');
// app.use(express.static(path.join(__dirname, 'public')));
// app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

/* ──────────────────────────────────────────────────────────── */
/*  404 & Error handlers                                         */
/* ──────────────────────────────────────────────────────────── */

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

/* ──────────────────────────────────────────────────────────── */
/*  Start                                                        */
/* ──────────────────────────────────────────────────────────── */

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║         NoorAI Backend Server            ║
║  بسم الله الرحمن الرحيم                  ║
╠══════════════════════════════════════════╣
║  Running on: http://localhost:${PORT}        ║
║  Health:     /api/health                 ║
╚══════════════════════════════════════════╝
  `);
});

module.exports = app;
