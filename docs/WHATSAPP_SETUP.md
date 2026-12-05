# NEXORA on WhatsApp — setup guide

WhatsApp is a second channel over the **same** learning engine, sessions, mastery records and Mastery Passport as the web app. No separate WhatsApp tutor exists.

## How it works

1. A signed-in learner opens **Settings → WhatsApp linking**, ticks the consent box and taps **Get a link code**. The code is single-use and expires after 15 minutes.
2. They send `LINK <code>` to the NEXORA WhatsApp number. Their account is now linked. A phone number alone never links an account.
3. On WhatsApp the learner can use these commands:
   - `LEARN`: start or resume the lesson.
   - A letter or a number: answer the question.
   - `NEXT`, or the *Continue* button: go on to the next step.
   - `HINT`: show a hint.
   - `PROGRESS`: show their mastery.
   - `UNLINK`: disconnect this WhatsApp from the account.
4. Every answer is saved through the shared engine with `channel = whatsapp`. Learners can switch between WhatsApp and the web app in the middle of a lesson.

## Privacy and security

- Incoming webhooks are verified with `X-Hub-Signature-256`, an HMAC-SHA256 of the raw body using the App Secret. Unsigned or wrongly signed requests get `401` and are never processed.
- **Sandbox fallback without the App Secret:** if `WHATSAPP_APP_SECRET` is not set, sandbox mode accepts a secret key in the callback URL instead (`WHATSAPP_WEBHOOK_URL_KEY`, at least 32 characters). The key-bearing URL is registered with Meta through the Subscribed Apps API (`override_callback_uri` on the WhatsApp Business Account), and requests without the key get `401`. This is weaker than a signature, because anyone who learns the URL could post to it. Live mode always requires the App Secret, and as soon as `WHATSAPP_APP_SECRET` is set, signatures are required again.
- Every WhatsApp message id is recorded in `integration_events` under a unique key. Meta retries webhooks for up to 7 days, and a retried message is ignored. Answers use the message id as their idempotency key.
- **Phone numbers are not stored.** `channel_links` holds only keyed HMACs (`WHATSAPP_ID_HASH_KEY`) of the business-scoped user ID and, when WhatsApp shares it, the number.
- Business-scoped user IDs (BSUIDs) are supported. Users who have a WhatsApp username, so their number is hidden, are still recognised.
- Linking and unlinking are recorded in `consent_records` and `audit_events`. Under-16 learners see a guardian reminder before they link.
- Rate limits are 60 messages per 10 minutes per sender, 8 link attempts per hour, and 6 codes per hour per learner.
- All credentials are server-side Vercel environment variables. `WHATSAPP_MODE=disabled` switches the channel off.

## Current state (2026-12-05)

- Test mode is on (`WHATSAPP_MODE=sandbox`); the Meta test number **+1 555 185 9850** is registered for the Cloud API.
- Meta delivers webhooks to the callback URL with the secret `?k=` key (set with the Subscribed Apps API override), because the App Secret was not available.
- `WHATSAPP_ACCESS_TOKEN` is a 60-day user token that expires on **2027-02-03**. Replace it with a system-user token (step 3 below) before then, and rotate it after the Expo because it was shared in a chat.
- Learners on the test number: open the chat that Meta's *hello_world* message started (or message the number after it has messaged you), then send `LINK <code>`. Messaging the test number cold from a `wa.me` link can show "isn't on WhatsApp".

## One-time setup (Meta test number, free)

1. Go to https://developers.facebook.com → **My Apps → Create app**. Choose the use case **Connect with customers through WhatsApp**, then link or create a business portfolio.
2. Open **WhatsApp → API Setup**. Meta gives the app a **test business number**.
   - Copy the **Phone number ID**.
   - Add your own phone, and those of anyone else demoing, as allowed **To** numbers. Each one must confirm a code sent to their WhatsApp.
3. Create a **permanent token**, because the temporary token expires quickly:
   - Go to **Business Settings → System users → Add** (Admin).
   - Choose **Generate token**, pick the app, and add the permissions `whatsapp_business_messaging` and `whatsapp_business_management`.
   - Under **Assign assets**, give the system user the app and the WhatsApp account.
4. Copy the **App secret** from **App settings → Basic**.
5. Add these in **Vercel → nexora → Settings → Environment Variables** (Production, type *Sensitive*). Never paste them into chat, code or GitHub.
   - `WHATSAPP_ACCESS_TOKEN`: the system-user token.
   - `WHATSAPP_APP_SECRET`: the App secret.
   - `WHATSAPP_PHONE_NUMBER_ID`: the Phone number ID.
   - `WHATSAPP_DISPLAY_NUMBER` (optional): the test number in digits only, which turns on the "Open WhatsApp" button.
   - These are already set: `WHATSAPP_MODE=sandbox`, `WHATSAPP_VERIFY_TOKEN` and `WHATSAPP_ID_HASH_KEY`.
6. Redeploy: **Deployments → … → Redeploy**.
7. Back in Meta, go to **WhatsApp → Configuration → Webhook → Edit**:
   - Callback URL: `https://nexora-three-delta-37.vercel.app/api/whatsapp/webhook`
   - Verify token: the value of `WHATSAPP_VERIFY_TOKEN`.
   - Click **Verify and save**, then **subscribe to the `messages` field**.
8. Register the number for the Cloud API if Meta shows it as `PENDING` (error 133010 "Account not registered" on send): `POST /<PHONE_NUMBER_ID>/register` with a 6-digit two-step PIN.
9. Test it: from an allowed phone, send `hi` to the test number. You should get the NEXORA welcome. Then link from Settings.

## Limits of the test number (sandbox)

- It can only message the recipient numbers you added in API Setup. Good for the Expo demo, not for the public.
- Free-form replies are allowed within 24 hours of the learner's last message. NEXORA only replies to learners, so no message templates are needed. Proactive reminders would need approved templates, which are not built.
- A public launch (`WHATSAPP_MODE=live`) needs Meta business verification and a registered business number.
