# 🌙 NoorAI — Islamic AI Companion

> **بسم الله الرحمن الرحيم**
> *An AI-powered Islamic companion for Quran guidance, prayer times, and faith-based learning*

---

## 📁 Project Structure

```
noorai/
├── index.html          ← Landing / marketing page
├── login.html          ← Sign in
├── signup.html         ← Registration
├── dashboard.html      ← User dashboard (prayer times, hadith, habits)
├── chat.html           ← AI Islamic chat
├── quran.html          ← Full Quran reader with audio
├── subscription.html   ← Plans & Razorpay payment
├── profile.html        ← Account settings & password change
│
├── css/
│   ├── vars.css        ← CSS variables (colors, fonts, spacing)
│   ├── base.css        ← Reset, typography, global styles
│   ├── components.css  ← Buttons, forms, modals, toasts, cards
│   ├── auth.css        ← Login / signup page styles
│   ├── dashboard.css   ← Dashboard grid & widgets
│   ├── chat.css        ← Chat bubbles, history panel, input
│   ├── quran.css       ← Quran reader, ayah cards, audio
│   └── subscription.css← Pricing cards, billing toggle, FAQ
│
├── js/
│   ├── config.js       ← App config, API keys, plan definitions
│   ├── auth.js         ← Auth: register, login, logout, plan management
│   ├── ui.js           ← Toasts, modals, form helpers, scroll reveal
│   ├── chat.js         ← AI chat: conversations, API proxy call, fallback
│   ├── quran.js        ← Quran API wrapper (alquran.cloud)
│   ├── prayer.js       ← Prayer times (aladhan.com API + geolocation)
│   ├── payment.js      ← Razorpay integration & plan upgrade
│   └── dashboard.js    ← Dashboard page controller
│
├── assets/
│   ├── logo.svg        ← NoorAI logo
│   └── favicon.svg     ← Browser favicon
│
└── backend/            ← Node.js backend server
    ├── server.js       ← Express server (chat proxy + payment verify)
    ├── .env.example    ← Environment variables template
    └── package.json
```

---

## 🚀 Quick Start

### Step 1 — Open Frontend Locally

Simply open `index.html` in your browser. Or use VS Code Live Server for best results:
```
Right-click index.html → Open with Live Server
```

The app works **without a backend** — the AI falls back to a rich built-in Islamic knowledge base when the proxy is unreachable.

---

### Step 2 — Set Up Backend (for Live AI)

```bash
cd backend
cp .env.example .env
# Fill in your keys in .env (see below)
npm install
npm start
```

Backend runs on `http://localhost:3001`

---

### Step 3 — Configure Your API Keys

Edit `backend/.env`:

```env
# Claude AI (from console.anthropic.com)
ANTHROPIC_API_KEY=sk-ant-...

# Razorpay (from dashboard.razorpay.com/app/keys)
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=your_secret

# Your frontend URL
FRONTEND_URL=https://yourdomain.com
```

Also update `js/config.js` line 17:
```js
RAZORPAY_KEY: 'rzp_live_YOUR_LIVE_KEY',  // Replace test key with live
AI_PROXY_URL: 'https://your-backend.com/api/chat',  // Your backend URL
```

---

## 💳 Plans & Pricing (INR)

| Plan | Arabic | Price | AI Messages |
|------|--------|-------|-------------|
| **Nur** | نور | Free forever | 10/day |
| **Hidayah Pro** | هداية | ₹399/mo or ₹3,099/yr | Unlimited |
| **Barakah Lifetime** | بركة | ₹7,999 one-time | Unlimited |

**Test card for Razorpay:**
- Card: `4111 1111 1111 1111`
- Expiry: any future date
- CVV: any 3 digits
- OTP: `1234`

---

## 🔑 Features

### Authentication
- Register / Login / Logout with email + password
- SHA-256 password hashing (Web Crypto API)
- Session tokens in localStorage
- Plan-based access control
- **Demo mode:** Users stored in localStorage — replace with Supabase/Firebase for production

### AI Chat (`chat.html`)
- Sends to your `/api/chat` backend → Claude Haiku
- Rich fallback responses for: Salah, Quran, Zakat, Fasting, Hajj, Dua, Halal/Haram
- Conversation history saved per user
- Usage limits enforced per plan
- Arabic text rendering

### Quran Reader (`quran.html`)
- All 114 Surahs via [alquran.cloud](https://alquran.cloud/api) API
- Uthmani Arabic script + English (Sahih International) + Urdu
- Audio recitation by Al-Afasy, Abdul Basit, Al-Hussary, Al-Minshawi
- Ayah-by-ayah bookmark & copy
- Search across Quran text
- Caches responses in sessionStorage

### Prayer Times (`dashboard.html`)
- Auto-detect via browser geolocation
- Falls back to Mumbai, Maharashtra, India
- Powered by [aladhan.com](https://aladhan.com/prayer-times-api)
- Countdown to next prayer
- Multiple calculation methods

### Payments (`subscription.html`)
- Razorpay checkout integration
- Monthly / Annual billing toggle
- Payment history with payment IDs
- Backend signature verification endpoint

---

## 🌐 Deployment

### Frontend — Netlify / Vercel (Free)
1. Drag-and-drop the `noorai/` folder to [netlify.com/drop](https://netlify.com/drop)
2. Or push to GitHub and connect to Vercel

### Backend — Railway / Render (Free tier)
```bash
# Railway (recommended)
npm install -g @railway/cli
railway login
railway init
railway up
```

Or deploy to **Render.com**:
1. New Web Service → Connect your GitHub repo
2. Build command: `npm install`
3. Start command: `npm start`
4. Add environment variables in dashboard

---

## 🔒 Production Checklist

- [ ] Replace `rzp_test_*` with live Razorpay keys
- [ ] Set `RAZORPAY_KEY_SECRET` in backend `.env`
- [ ] Replace localStorage auth with Supabase or Firebase
- [ ] Set `FRONTEND_URL` in backend to your domain (CORS)
- [ ] Upgrade Claude model to `claude-3-5-sonnet-20241022` for better responses
- [ ] Add HTTPS (auto with Netlify/Vercel/Railway)
- [ ] Configure custom domain
- [ ] Set up email (Resend.com or SendGrid) for welcome/reset emails
- [ ] Add Google Analytics or Umami for privacy-first analytics

---

## 🛠️ Customisation

### Change AI Model
In `backend/server.js` line ~80:
```js
model: 'claude-3-5-sonnet-20241022',  // Better quality, slightly higher cost
// or
model: 'claude-3-haiku-20240307',     // Faster, cheaper (default)
```

### Add More Languages
In `js/config.js`, add to `QURAN_EDITIONS`:
```js
hindi: 'hi.hindi',
bengali: 'bn.bengali',
turkish: 'tr.diyanet',
```

### Change Prayer Calculation Method
In `js/config.js` → `PRAYER_METHODS`, the default is method `1` (Karachi).
Update `js/prayer.js` line ~15: `method: 2` for ISNA, `4` for Umm al-Qura.

---

## 📚 External APIs Used

| Service | Purpose | Free Tier |
|---------|---------|-----------|
| [alquran.cloud](https://alquran.cloud/api) | Quran text & audio | Unlimited |
| [aladhan.com](https://aladhan.com/prayer-times-api) | Prayer times | Unlimited |
| [Anthropic](https://anthropic.com) | Claude AI responses | Pay per use |
| [Razorpay](https://razorpay.com) | Payments | Free (2% fee) |

---

## 🤲 JazakAllah Khair

May this project be a sadaqah jariyah — a source of continuous benefit.
*"Whoever guides to goodness will have a reward similar to the one who does it."*
— Sahih Muslim 1893

---

**Support:** support@noorai.app  
**Version:** 1.0.0
