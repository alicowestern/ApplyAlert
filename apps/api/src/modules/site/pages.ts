/** The public home page and privacy policy, which Google sign-in and Google Play link to. */

const OPERATOR = 'Alem Desta';
const COUNTRY = 'Ethiopia';
const EMAIL = 'applyalert.help@gmail.com';
const UPDATED = '30 December 2026';

const mail = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;

const page = (title: string, body: string) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="ApplyAlert finds application deadlines and reminds you before they close.">
<title>${title}</title>
<style>
:root{color-scheme:light dark;--bg:#EDF3F1;--card:#fff;--text:#10231F;--muted:#48605A;--link:#0B7462}
@media(prefers-color-scheme:dark){:root{--bg:#071A17;--card:#142E29;--text:#F2F7F5;--muted:#A9BDB7;--link:#7FE0C8}}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 system-ui,sans-serif}
main{max-width:680px;margin:0 auto;padding:40px 20px}
h1{font-size:34px;line-height:1.2;margin:16px 0 8px}
h2{font-size:21px;margin:32px 0 8px}
a{color:var(--link)}
ul{padding-left:22px}
li{margin:6px 0}
.muted{color:var(--muted)}
.card{background:var(--card);border-radius:20px;padding:8px 24px;margin:28px 0}
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;

const LOGO = `<svg width="72" height="72" viewBox="18 18 72 72" aria-hidden="true">
<rect x="18" y="18" width="72" height="72" rx="22" fill="#0A3A33"/>
<path fill="#fff" d="M54 26C41.8 26 34.5 34.9 34.5 46.5V65L29.5 72a1.2 1.2 0 0 0 1 1.9H77.5a1.2 1.2 0 0 0 1-1.9L73.5 65V46.5C73.5 34.9 66.2 26 54 26zM46.8 78.5h14.4a7.2 7.2 0 0 1-14.4 0z"/>
<path d="M44.5 54l6.8 6.8L63.5 47.5" fill="none" stroke="#0B7462" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="71.5" cy="31.5" r="11" fill="#0A3A33"/><circle cx="71.5" cy="31.5" r="7.6" fill="#FFC23C"/>
</svg>`;

export const HOME_PAGE = page(
  'ApplyAlert',
  `${LOGO}
<h1>ApplyAlert</h1>
<p>See it. Save it. Apply on time.</p>
<p>ApplyAlert is an Android app for people who apply for scholarships, jobs, grants and other opportunities.</p>
<div class="card">
<ul>
<li><strong>Save</strong> a link, a text, a picture or a PDF.</li>
<li><strong>AI finds the deadline</strong> and the documents you need. You check them before saving.</li>
<li><strong>Your phone reminds you</strong> before the deadline.</li>
</ul>
</div>
<p>You sign in with an email address or a Google account, so your list is saved and only you can see it. From your Google account we keep only its identifier, your name and your email address.</p>
<p><a href="/privacy">Privacy policy</a> · Contact: ${mail}</p>`,
);

export const PRIVACY_PAGE = page(
  'ApplyAlert privacy policy',
  `<h1>Privacy policy</h1>
<p class="muted">Last updated: ${UPDATED}</p>
<p>ApplyAlert is run by ${OPERATOR}, ${COUNTRY}. Contact: ${mail}.</p>

<h2>What we store</h2>
<ul>
<li><strong>Your account:</strong> your email address and a one-way hash of your password, which cannot be read back. If you sign in with Google: your Google identifier, name and email address.</li>
<li><strong>Your content:</strong> opportunities, deadlines, notes, and the links, texts, pictures and PDFs you import.</li>
<li><strong>Technical data:</strong> our servers process your IP address to run the service and stop abuse.</li>
</ul>
<p>Checklist ticks and reminder choices stay on your phone. We don't show ads, sell your data or use analytics trackers. Test versions of the app ask GitHub whether there is a newer version, and GitHub then sees your IP address.</p>

<h2>How we use it</h2>
<ul>
<li>To sign you in, save your opportunities and show them on your phones.</li>
<li>To find deadlines: what you import is sent to Google's Gemini AI. We use its free service, so Google may use this content to improve its products, and people at Google may read it. <strong>Don't import passports, bank papers or other private documents.</strong></li>
<li>To email you a code when you ask to reset your password.</li>
</ul>
<p>We use your Google name and email address only for your ApplyAlert account. We don't send them to the AI, use them for advertising or sell them.</p>

<h2>Who processes it for us</h2>
<ul>
<li>Render runs our server, in Frankfurt, Germany.</li>
<li>Neon hosts our database.</li>
<li>Google provides the AI and Google sign-in, and sends our emails.</li>
</ul>
<p>The connection between the app and our server is encrypted.</p>

<h2 id="delete">Deleting your data</h2>
<p>In the app, open <strong>Settings → Delete account</strong>. This deletes your account, opportunities and imported files from our server right away. Copies kept for recovery are removed within 14 days. If you can't open the app, write to ${mail} from your account's email address.</p>
<p>We otherwise keep your data for as long as you have an account.</p>

<h2>Your rights</h2>
<p>You can ask us for a copy of your data, or to correct or delete it, at ${mail}. You can also complain to the data protection authority of your country.</p>

<h2>Age</h2>
<p>ApplyAlert is for people aged 18 or older.</p>

<h2>Changes</h2>
<p>If this policy changes, we update this page and its date.</p>
<p><a href="/">About ApplyAlert</a></p>`,
);
