# ModemPay Subscription Payment - Testing Guide

Pre-test setup

- Backend running at `http://localhost:8000` with ModemPay test keys configured.
- Run migrations and seed test plans.
- Expo app running (`npx expo start -c`).
- Use test credentials:
  - Tenant: tenant@test.com / password
  - Landlord: landlord@test.com / password

Test steps

1. Login with test credentials.
2. From the Home screen, open `View Subscription Plans` (PlanSelectionScreen).
3. Select a plan and tap `Subscribe`.
4. The app opens the ModemPay checkout in `SubscriptionPaymentScreen` WebView.
5. Complete the test payment using ModemPay test card/mobile money credentials.
6. Wait for the app to show "Verifying payment" then a success alert.
7. Confirm you’re returned to the Main Home screen and properties are visible.

Database checks

- Verify a payment row in `subscription_payments` with `status = confirmed` or `completed`.
- Verify a subscription row in `subscriptions` with `status = active` and `user_id` set.

Common issues

- "Payment URL missing": check the `/subscription-payments/initiate` response for `payment_url`.
- "WebView not loading": ensure mobile device has network and `payment_url` is reachable.
- "Verification failed": confirm backend webhook or verify endpoint works and uses ModemPay secret.

Test ModemPay card (example)

- Card: 4532111111111111
- Expiry: 12/25
- CVC: 123

