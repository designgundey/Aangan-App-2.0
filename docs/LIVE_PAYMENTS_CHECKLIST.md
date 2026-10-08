# Live Razorpay payments checklist

Use this checklist only when 1 Darjeeling is ready to accept real money. Until then, keep the
backend in mock-payment mode. The mobile app already supports both modes; no mobile code change
is required when switching.

## Temporary safe mode

In the production backend environment file:

```env
MOCK_PAYMENTS=true
```

Do not add a partial set of live Razorpay variables. If a backend release validates a payment
configuration at startup, either supply every required live value below or remain in mock mode.
After an environment change, recreate only the backend service:

```bash
cd /var/www/1darjeeling-in
docker compose -f docker-compose.in.yml up -d --force-recreate backend
docker compose -f docker-compose.in.yml ps
curl -i https://aanganerp.in/api/health
```

`/api/health` must return `200` before mobile testing.

## Before enabling live payments

- [ ] Razorpay business account is activated and bank settlement details are approved.
- [ ] Dashboard is switched to **Live Mode** (not Test Mode).
- [ ] A live API key pair is generated under **Accounts & Settings → API Keys**.
- [ ] The backend production environment has the live key ID and key secret using the exact
      variable names required by `1darjeelingvv1`.
- [ ] `MOCK_PAYMENTS=false` is set only after the live key pair is present.
- [ ] The Razorpay key secret is stored only on the server; it is never added to this mobile
      repository, an APK/AAB, or an `EXPO_PUBLIC_*` variable.
- [ ] The mobile release is a development/production native build, not Expo Go. Razorpay Checkout
      is a native module and cannot run in Expo Go.

## Webhook setup

- [ ] Find the payment webhook route in the backend repository before creating the dashboard
      webhook. Do not guess the URL.
- [ ] In Razorpay Dashboard Live Mode, open **Accounts & Settings → Webhooks** and add the public
      HTTPS backend URL.
- [ ] Create a new long random webhook secret in the Razorpay webhook form.
- [ ] Put that exact value into the server-only backend variable
      `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Enable the payment events the backend actually consumes (at minimum, the events documented
      by its payment webhook handler).
- [ ] Configure a webhook alert email and verify delivery/retry status in the Razorpay Dashboard.
- [ ] Never expose the webhook secret in the mobile app, Git, logs, screenshots, or chat.

## Launch verification

- [ ] Deploy the backend configuration to staging first.
- [ ] Make one small real/test-mode payment through the native app.
- [ ] Confirm that the Razorpay sheet uses the server-created order and correct amount.
- [ ] Confirm the backend verifies the Razorpay signature before marking the pass, provider plan,
      or booking payment as settled.
- [ ] Confirm the webhook is accepted and a duplicate delivery is safe (idempotent).
- [ ] Confirm payment appears as **captured** in Razorpay Dashboard.
- [ ] Confirm the corresponding app state updates after relaunch: pass active, provider plan
      active, or booking confirmed.
- [ ] Test cancellation, failure, and an interrupted connection; none may grant access or mark a
      payment successful.
- [ ] Only then repeat the same checks in production with a low-value transaction and document the
      reconciliation/refund process.

## Related production work still deferred

- [ ] Configure SMTP when ready for email receipts and booking confirmations.
- [ ] Configure Interakt templates and set `NOTIFY_BOOKINGS=true` when booking WhatsApp
      notifications are ready.
- [ ] Add monitoring (for example, Sentry) so payment and webhook failures are visible promptly.

## Remote push notifications

- [ ] Link the Expo/EAS project, then set `EXPO_PUBLIC_EAS_PROJECT_ID` for the native build.
- [ ] Build and install a native APK/AAB or iOS build; Expo Go cannot provide this app's push
      notifications.
- [ ] Confirm that sign-in asks for notification permission and that the backend receives the
      Expo token at `POST /api/users/me/push-token`.
- [ ] Implement and deploy the backend sender worker in `1darjeelingvv1`. It must send an Expo
      push message when a booking/event notification is created and safely handle invalid tokens.
- [ ] Test a closed-app booking update, notification tap handling, sign-out token removal, and a
      second device on the same account.
