# Going live

## 1a. Free hosting for testing

Render runs the API, Neon the database, Cloudflare R2 the uploaded files and Brevo the email. Render advises against its free plan for a public launch: the server sleeps after 15 minutes without visitors and then needs about a minute to wake up.

1. **Neon:** create a project in Frankfurt. Copy the connection string with *Connection pooling* switched off, and add `&connect_timeout=15` to its end.
2. **Render:** *New → Blueprint*, choose this repository and branch. [render.yaml](../render.yaml) sets up the server; Render asks for `DATABASE_URL` and `GEMINI_API_KEY`.
3. Open `https://<name>.onrender.com/api/v1/health/ready`. It must say `ready`.
4. **R2:** create a private bucket and an API token with *Object Read & Write* for that bucket. In Render, under *Environment*, add `S3_ENDPOINT` (`https://<account id>.r2.cloudflarestorage.com`), `S3_BUCKET`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`. Without these, uploaded pictures and PDFs are lost whenever the server restarts.
5. **Email:** follow [Email from Gmail](#email-from-gmail-optional), or use an SMTP provider that offers port 2525, because free Render servers block the usual ports 465 and 587. With Brevo: `MAIL_FROM` is a verified sender, and `SMTP_URL` is `smtp://<login>:<key>@smtp-relay.brevo.com:2525?requireTLS=true`, with `@` in the login written as `%40`.

An uptime monitor on `/api/v1/health` keeps the server awake. Don't use `health/ready` for that: it would also keep the database awake and use up Neon's free hours.

## 1b. Your own server

You need a Linux server with Docker, and a domain name pointing to it (for example `api.yourdomain.com`).

```bash
git clone <repository> && cd ApplyAlert/deploy
cp .env.example .env      # fill in the values
docker compose up -d --build
curl https://api.yourdomain.com/api/v1/health/ready
```

The API applies database migrations when it starts. HTTPS certificates are automatic. To update: `git pull && docker compose up -d --build`.

- **Backups:** daily dumps go to `deploy/backups`. Copy them to another machine; they don't help if this server is lost. Uploaded files are in the `uploads` volume and are not in the dumps.
- **Restore:** `docker compose exec -T db pg_restore -U applyalert -d applyalert --clean < backups/<file>.dump`. Try it once before launch.
- **Monitoring:** point an uptime monitor at the `health/ready` address. Read logs with `docker compose logs api`.
- **One server only:** rate limits are local to one API process, and so are uploads unless the `S3_*` settings are used. Running several needs those settings and a shared rate-limit store.
- **AI import:** set `GEMINI_API_KEY` or `OPENAI_API_KEY`, and a monthly spending limit with that provider. On Gemini's free tier Google may use imported content to improve its products; the paid tier does not. Read Google's terms before using the free tier in a public app.

### Email from Gmail (optional)

Sends password reset codes from a Gmail account, free, up to 100 a day.

1. Signed in as that account, create a project at <https://script.google.com> and paste [Code.gs](../deploy/google-mail/Code.gs).
2. Choose the function `setup`, press **Run** and allow access. The log shows `MAIL_SCRIPT_KEY`, and a test email arrives.
3. **Deploy → New deployment → Web app.** Execute as: **Me**. Who has access: **Anyone**. The address is `MAIL_SCRIPT_URL`.

The key protects the address, so keep it as secret as a password.

### Google sign-in (optional)

In the Google Cloud console, set up Google Auth Platform, then create a **Web application** client with
`https://<API_DOMAIN>/api/v1/auth/google/callback` as authorized redirect URI. Put the ID and secret in `.env`.
On its Branding page, use `https://<API_DOMAIN>/` as home page and `https://<API_DOMAIN>/privacy` as privacy policy.
Until the app is published there, only the listed test users can sign in.

### LinkedIn sign-in (optional)

Create an app at <https://developer.linkedin.com>, add "Sign In with LinkedIn using OpenID Connect", register
`https://<API_DOMAIN>/api/v1/auth/linkedin/callback` as redirect URL, and put the ID and secret in `.env`.

## 2. Android release

1. In `apps/mobile/app.json`, set `apiUrl` (`https://api.yourdomain.com`), `privacyPolicyUrl` and `version`.
2. Create the upload key once. **Back it up along with its passwords.**

   ```bash
   cd apps/mobile/android
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

3. Create `apps/mobile/android/keystore.properties` (ignored by Git):

   ```properties
   storeFile=upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```

4. Build, increasing `versionCode` for every upload:

   ```bash
   ./gradlew :app:bundleRelease -PversionCode=1
   ```

   Upload `app/build/outputs/bundle/release/app-release.aab` to Google Play.

### Test releases on GitHub

Push an annotated tag. GitHub builds the app and publishes it (`.github/workflows/release.yml`):

```bash
git tag -a v1.0.0-beta.3 -m "ApplyAlert test version 3" -m "- What changed"
git push origin v1.0.0-beta.3
```

Use tags like `v1.0.0-beta.3`: installed test versions compare them and show "New version available" on Home.
The newest one is always at <https://github.com/alicowestern/ApplyAlert/releases/latest/download/ApplyAlert.apk>.

## 3. Google Play

- Privacy policy: `https://<API_DOMAIN>/privacy`. The name, email and text are in `apps/api/src/modules/site/pages.ts`; update them when the data you collect or the providers change.
- Account deletion page: `https://<API_DOMAIN>/privacy#delete`. In the app it is under Settings → Delete account.
- Fill in the Data safety form: email address, name (Google or LinkedIn), user content and files; encrypted in transit; deletion available.
- Provide a test account for the reviewers.
- Run a closed test before production.

## 4. Check on a real phone

- [ ] Create an account, sign out, sign in, reset the password
- [ ] Google and LinkedIn sign-in return to the app
- [ ] Import a link, text, a photo and a PDF; share a page from Chrome
- [ ] Set a deadline of tomorrow and a reminder hour a few minutes ahead; the notification arrives with the app closed, and opens the opportunity
- [ ] Reminders still arrive after a restart
- [ ] Add an item in airplane mode, go online, and see it after signing in on another phone
- [ ] Delete the account
