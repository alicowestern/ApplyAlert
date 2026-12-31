import { extractHtml } from './html-extractor';
import { isLoginPage } from './login-page';

const url = 'https://uni.example/apply/';
const check = (body: string, address = url) => isLoginPage(extractHtml(`<body>${body}</body>`, address), address);
const logIn = '<p>Returning users: <a href="/account/login?r=apply">Log in</a> to continue.</p>';

describe('isLoginPage', () => {
  it('recognizes pages that only ask to sign in', () => {
    expect(check(logIn)).toBe(true);
    expect(check('<form><p>Welcome</p><input type="password"></form>')).toBe(true);
    expect(check('<p>Welcome back</p>', 'https://uni.example/sign-in')).toBe(true);
  });

  it('keeps pages that have something to read', () => {
    expect(check('<p>A grant for artists.</p>')).toBe(false);
    expect(check(`${logIn}<p>Applications close on 15 March 2027.</p>`)).toBe(false);
    expect(check(`${logIn}<p>Apply by January 20.</p>`)).toBe(false);
    expect(check(`${logIn}<p>${'We fund research in many fields. '.repeat(40)}</p>`)).toBe(false);
  });

  it('ignores a sign-in link in the menu', () => {
    expect(check('<nav><a href="/login">Log in</a></nav><main><p>A grant for artists.</p></main>')).toBe(false);
  });
});
