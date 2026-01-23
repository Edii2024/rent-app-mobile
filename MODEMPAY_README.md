# MODEMPAY_README.md

Quick Start

- Purpose: Overview and quick start for ModemPay integration.
# MODEMPAY_README.md

Purpose

- Quick overview and hands-on quickstart for the ModemPay subscription flow.
- Read time: ~5 minutes

What this doc contains

- High-level summary of the integration
- Minimal setup and quick test steps
- Important environment variables and endpoints
- Links to implementation, testing, and architecture docs

Prerequisites

- Local copy of the repository
- PHP / Composer and Node.js installed
- `.env` configured for the Laravel backend
- Expo/React Native environment for the mobile app

Environment variables (important)

- `MODEMPAY_API_KEY` (public)
- `MODEMPAY_SECRET_KEY` (private)
- `MODEMPAY_WEBHOOK_SECRET` (for verifying webhooks)
- `MODEMPAY_ENV` (`test` or `live`)
- `MODEMPAY_BASE_URL_TEST` / `MODEMPAY_BASE_URL_LIVE`

Quickstart (local)

1. Start the backend

```bash
cd laravel-backend
php artisan serve --port=8000
```

2. Start the mobile app (Expo)

```bash
cd react-native-app
npx expo start -c
```

3. Create or use a test user

- Test credentials: tenant@test.com / password

4. Initiate a subscription payment (example using curl)

```bash
curl -X POST http://localhost:8000/api/subscription-payments/initiate \\
	-H "Accept: application/json" \\
	-H "Authorization: Bearer <token>" \\
	-d '{"plan_id":12,"payment_method":"modempay","phone":"7012345","amount":500.00}'
```

Expected provider response (trimmed)

```
{
	"data": {
		"payment_intent_id": "pi_...",
		"intent_secret": "sec_...",
		"payment_url": "https://checkout.modempay.com/..."
	}
}
```

5. Complete checkout

- Open `payment_url` returned by the backend in a browser or WebView and complete the test card flow.

6. Verify and activate

- After returning to the app, call `POST /api/subscription-payments/verify` with `{ reference }` (reference from the backend response) to verify payment status.
- If verified, call `POST /api/subscription-payments/activate` (or backend will auto-activate on webhook).

Helpful developer scripts

- `laravel-backend/scripts/send_signed_webhook_clean.php <payment_reference>` — post a signed webhook locally using `MODEMPAY_WEBHOOK_SECRET` from `.env`.

Key endpoints

- `POST /api/subscription-payments/initiate` — create payment intent
- `POST /api/subscription-payments/verify` — verify provider status
- `POST /api/subscription-payments/activate` — activate subscription
- `POST /api/subscription-payments/webhook` — provider webhook receiver

Where to read next

- UI flow: `MODEMPAY_UI_FLOW.md`
- Technical/Backend: `MODEMPAY_SUBSCRIPTION_PAYMENT.md`
- Testing: `MODEMPAY_SUBSCRIPTION_TESTING.md`
- Architecture: `ARCHITECTURE_DIAGRAM.md`

Troubleshooting

- If webhook verification fails, check `MODEMPAY_WEBHOOK_SECRET` and the `X-ModemPay-Signature` handling in the webhook controller.
- Inspect `storage/logs/laravel.log` for provider errors.

Quick checklist

- Backend running: `php artisan serve`
- Mobile app running: `npx expo start`
- `.env` contains test keys
- Use `send_signed_webhook_clean.php` to simulate webhooks

Support

- For implementation details, see `MODEMPAY_SUBSCRIPTION_PAYMENT.md`.
- For testing steps, see `MODEMPAY_SUBSCRIPTION_TESTING.md`.

Happy testing! 🚀
