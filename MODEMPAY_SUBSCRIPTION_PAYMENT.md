# ModemPay Subscription Payment Integration

This document describes the ModemPay subscription payment integration used by the app.

Overview

- Frontend screens:
  - `PlanSelectionScreen` — list plans and initiate payment
  - `SubscriptionPaymentScreen` — WebView-based ModemPay checkout, verification and activation
  - `PaymentWebViewScreen` — generic webview used elsewhere (kept for compatibility)

- Services:
  - `subscriptionService.initiateSubscriptionPayment()` — start payment and return `payment_url`, `reference`, `payment_id`
  - `subscriptionService.verifySubscriptionPayment(reference)` — verify server-side
  - `subscriptionService.activateSubscription()` — activate subscription after successful verify

Flow

1. User selects plan in `PlanSelectionScreen` and taps Subscribe.
2. App calls `initiateSubscriptionPayment` and receives a `payment_url` and `reference`.
3. App navigates to `SubscriptionPaymentScreen` with the payment URL.
4. `SubscriptionPaymentScreen` loads the ModemPay checkout in a `WebView` and listens for navigation changes, messages, or app-scheme redirects that indicate success/cancel.
5. On success detection, the app calls `verifySubscriptionPayment(reference)` then `activateSubscription()`.
6. On activation success, the app updates the user store and navigates to the Main Home screen.

Notes

- The backend should provide `/subscription-payments/initiate`, `/subscription-payments/verify`, and `/subscription-payments/activate` endpoints as described in the project documentation.
- The WebView injection posts messages when the page changes so that the app can detect completion even when the gateway opens new windows or uses JS navigation.
- The `SubscriptionPaymentScreen` provides a Cancel button which asks for confirmation before leaving the payment flow.

Security

- Use test keys only in development. Store real keys on server-side only.
- Webhook secrets should be validated server-side.

Troubleshooting

- If the WebView does not navigate to success, check server `payment_url` and network logs.
- If verification returns not completed, check the webhook delivery and server-side payment reconciliation.

