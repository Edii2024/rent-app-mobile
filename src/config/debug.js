// Dev-only debug configuration. Safe to commit — change or remove as needed.
// Set `DEBUG_PAYMENT_URL` to automatically open the PaymentScreen on app start when __DEV__ === true.
// Enable debug payment only in dev and when an explicit env var is provided.
// Set `EXPO_PUBLIC_DEBUG_PAYMENT_URL` / `EXPO_PUBLIC_DEBUG_PAYMENT_REFERENCE` to enable.
export const DEBUG_PAYMENT_URL = (__DEV__ && process.env.EXPO_PUBLIC_DEBUG_PAYMENT_URL)
	? process.env.EXPO_PUBLIC_DEBUG_PAYMENT_URL
	: '';

export const DEBUG_PAYMENT_REFERENCE = (__DEV__ && process.env.EXPO_PUBLIC_DEBUG_PAYMENT_REFERENCE)
	? process.env.EXPO_PUBLIC_DEBUG_PAYMENT_REFERENCE
	: '';
