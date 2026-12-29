/**
 * Sends ApplyAlert's emails from the Gmail account that owns this script.
 * Free, up to 100 emails a day. Setup: docs/deployment.md, "Email from Gmail".
 */

/** Run this once. It creates the key, shows it in the log, and sends you a test email. */
function setup() {
  const properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty('KEY')) {
    properties.setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'ApplyAlert email works', 'This account can now send ApplyAlert emails.');
  console.log('MAIL_SCRIPT_KEY: ' + properties.getProperty('KEY'));
}

/** Called by the ApplyAlert server. */
function doPost(e) {
  let result;
  try {
    const mail = JSON.parse(e.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || mail.key !== key) throw new Error('Wrong key');
    if (!/^[^\s,;<>]+@[^\s,;<>]+$/.test(mail.to)) throw new Error('Send to one address');
    MailApp.sendEmail({ to: mail.to, subject: mail.subject, body: mail.text, name: 'ApplyAlert' });
    result = { ok: true };
  } catch (error) {
    result = { ok: false, error: error.message };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
