# MODEMPAY_IMPLEMENTATION_CHECKLIST.md

Purpose: Pre-launch checklist for ModemPay integration.

Frontend

- `SubscriptionPaymentScreen` present and wired
- Payment initiation includes required `phone` param
- Navigation returns user to verification flow

Backend

- Endpoints implemented and protected
- `ModemPayService` uses `/v1/payments` and `data` payload
- Webhook endpoint validates HMAC signature

Config & Data

- `.env` contains test & production keys
- Migration for `subscription_payments` exists and seeded plans

Testing

- End-to-end tests for happy path
- Webhook replay tool verified

Go-live criteria

- All checklist items completed
- Monitoring/logging in place for webhooks
