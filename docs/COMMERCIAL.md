# Commercial preview

## Consultations

The six profiles are deliberately fictional roles. No names, credentials, ratings or actual provider availability are implied. Parents can inspect seven days of sample slots in India time, reserve one in their local family calendar, reschedule, cancel and add local feedback on past bookings. The UI checks the family’s existing bookings at selection time. No real provider is contacted, and no payment or video session is created. Use fictional booking notes.

A real service needs provider onboarding, credential checks and renewal tracking, server-side slot locking, privacy and consent rules, secure messaging, a video provider, cancellation terms, clinical escalation protocols and payment reconciliation.

## Subscriptions

The owner can select Free, Premium or Family and monthly or annual cycles. Annual previews use ten monthly fees. Set `NEXT_PUBLIC_PREMIUM_INR` and `NEXT_PUBLIC_FAMILY_INR` before the web build to change the defaults of ₹199 and ₹399. These public values must never hold secrets. The GROW20 coupon changes the displayed amount by 20%. A single 14-day family trial can be selected with a paid tier. It returns to Free at expiry. Choosing Free cancels the simulated plan immediately.

The backend records local plan changes and their timestamps. No card details, payment provider, store billing, receipts or commercial entitlements are used. A plan change does not limit demo functionality. Safety resources must stay free in future versions.

Before charging customers, make pricing server-authoritative, define entitlements, verify store and payment-provider requirements, validate signed events, reconcile duplicates, support refunds and test renewals and expiry. Confirm tax, trial consent, cancellation and regional disclosure obligations with qualified advisers.
