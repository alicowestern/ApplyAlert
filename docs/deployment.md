# Going live

## 1. Server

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
- **One server only:** uploads and rate limits are local to one API process. Running several needs shared file storage and a shared rate-limit store.
- **AI import:** set `GEMINI_API_KEY` or `OPENAI_API_KEY`, and a monthly spending limit with that provider. On Gemini's free tier Google may use imported content to improve its products; the paid tier does not. Read Google's terms before using the free tier in a public app.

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

## 3. Google Play

- Host the privacy policy (draft: [privacy-policy.md](privacy-policy.md)) on a public page.
- Give Google a web page explaining how to request account deletion. It can be a section of the privacy policy. In the app it is under Settings → Delete account.
- Fill in the Data safety form: email address, name (LinkedIn), user content and files; encrypted in transit; deletion available.
- Provide a test account for the reviewers.
- Run a closed test before production.

## 4. Check on a real phone

- [ ] Create an account, sign out, sign in, reset the password
- [ ] LinkedIn sign-in returns to the app
- [ ] Import a link, text, a photo and a PDF; share a page from Chrome
- [ ] Set a deadline of tomorrow and a reminder hour a few minutes ahead; the notification arrives with the app closed, and opens the opportunity
- [ ] Reminders still arrive after a restart
- [ ] Add an item in airplane mode, go online, and see it after signing in on another phone
- [ ] Delete the account
