# Admin security setup

Code support for two-factor authentication (TOTP) is built in: admins enrol
from **Admin → Settings → Security**, and sign-in asks for the 6-digit code
after the password when a verified factor exists. The Supabase project
settings below must be switched on once by the project owner — they cannot be
set from this codebase.

## 1. Enable MFA (TOTP) in Supabase

1. Open the Supabase dashboard → your project → **Authentication → Sign In / Providers**
   (older dashboards: **Authentication → Settings**).
2. Under **Multi-Factor Authentication**, enable **TOTP (Authenticator app)**.
3. Each admin then enrols themselves in **Admin → Settings → Security →
   Set up authenticator app**, scans the QR code, and confirms with a code.
   Keep a backup: save the secret shown during enrolment somewhere safe, or
   enrol a second device, so a lost phone does not lock you out.
4. Optional hardening: require AAL2 for admin writes by adding
   `(auth.jwt() ->> 'aal') = 'aal2'` to the admin RLS policies once every
   admin has enrolled. Do not enable this before enrolment or admins will be
   locked out of writes.

## 2. Leaked-password protection

1. Supabase dashboard → **Authentication → Sign In / Providers → Email**.
2. Turn on **Leaked password protection** (checks new passwords against
   HaveIBeenPwned). Note: on some plans this is a Pro-plan feature; if the
   toggle is unavailable, set a strong minimum password length (12+) in the
   same section instead.
3. Existing passwords are not re-checked until changed, so admins should
   change their password once after enabling it.

## 3. Disable public sign-up

Admin accounts are created by invitation/bootstrap only; the public must not
be able to register.

1. Supabase dashboard → **Authentication → Sign In / Providers → Email**.
2. Turn **off** "Allow new users to sign up".
3. New team members are added by an existing admin via
   **Authentication → Users → Add user / Invite**, then given a role in
   **Admin → Users**.

## 4. Sensitive-change confirmations (built in)

Changing bank transfer details, order-notification destinations, or a team
member's role requires typing `CONFIRM` in the admin UI. This guards against
accidental edits; it is not a substitute for MFA.

## 5. If an admin is locked out

- Lost authenticator: another admin (or the project owner in the Supabase
  dashboard → Authentication → Users → the user → MFA factors) can remove the
  factor, after which the admin signs in with password only and re-enrols.
- Never share the service-role key or database password to "fix" a lockout;
  use the dashboard.
