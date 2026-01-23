# MODEMPAY_UI_FLOW.md

Purpose: Visual and interaction walkthrough of payment screens.

Contents

- Screen transitions (Plan selection → Checkout → Return)
- User interactions and fields
- Error states and recovery
- Mobile responsiveness and accessibility notes

Screens (short)

- `PlanSelectionScreen` — choose plan
- `SubscriptionPaymentScreen` — enter phone, start payment, open payment_url

Notes

- Open provider `payment_url` in external browser or WebView
- Provide clear success/failure flows and retry options
