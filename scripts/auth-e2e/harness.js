const assert = require('assert');
const api = require('./services/apiClient');
const { authApi } = require('./services/authApi');
const { validateMobile, validatePassword, validateIdentifier, normalizeMobile } = require('./utils/validation');

const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name, e.message]); }
};

// Mirrors useAuth's wiring: refresh with the stored refresh token, rotate, and track expiry.
let stored = null;
let refreshCalls = 0;
let expiredCount = 0;
const refreshHandler = async () => {
  refreshCalls++;
  if (!stored) return false;
  try {
    const next = await authApi.refresh(stored);
    api.setAccessToken(next.access_token, next.expires_in);
    stored = next.refresh_token;
    return true;
  } catch (e) {
    if (['UNAUTHORIZED', 'TOKEN_EXPIRED', 'INVALID_TOKEN'].includes(e.code)) { stored = null; api.setAccessToken(null); }
    return false;
  }
};
api.configureSessionHandlers({ refresh: refreshHandler });

const email = `e2e${Date.now()}@example.in`;
const mobile = '98' + String(Date.now()).slice(-8);
const pw = 'Secure123';
let reg, rotatedOld;

(async () => {
  await check('client validators mirror server (mobile normalise)', async () => {
    assert.strictEqual(normalizeMobile('+91 98765-43210'), '9876543210');
    assert.strictEqual(validateMobile('12345'), 'Enter a valid 10-digit mobile number starting with 6-9.');
    assert.strictEqual(validatePassword('abcdefgh'), 'Include at least one letter and one number.');
    assert.strictEqual(validateIdentifier('bad'), 'Enter a valid email or 10-digit mobile number.');
  });

  await check('register creates account and returns session (no password echoed)', async () => {
    reg = await authApi.register({ full_name: 'Asha Tester', email, mobile, password: pw, state: 'Maharashtra', district: 'Pune', accept_terms: true, accept_privacy: true });
    assert.ok(reg.access_token && reg.refresh_token);
    assert.strictEqual(reg.user.onboarding_completed, false);
    assert.ok(!JSON.stringify(reg).includes(pw));
    stored = reg.refresh_token; api.setAccessToken(reg.access_token, reg.expires_in);
  });

  await check('register with same email → CONFLICT', async () => {
    await assert.rejects(authApi.register({ full_name: 'Asha Tester', email, mobile: '90000' + String(Date.now()).slice(-5), password: pw, state: 'Goa', district: 'Panaji', accept_terms: true, accept_privacy: true }),
      (e) => e.code === 'CONFLICT' && e.status === 409);
  });

  await check('register with bad mobile → VALIDATION_ERROR with server message + field details', async () => {
    await assert.rejects(authApi.register({ full_name: 'Asha Tester', email: 'x' + email, mobile: '1234', password: pw, state: 'Goa', district: 'Panaji', accept_terms: true, accept_privacy: true }),
      (e) => e.code === 'VALIDATION_ERROR' && /mobile/i.test(e.message) && !!(e.details && e.details.mobile));
  });

  await check('register without consent is rejected', async () => {
    await assert.rejects(authApi.register({ full_name: 'Asha Tester', email: 'y' + email, mobile: '91' + String(Date.now()).slice(-8), password: pw, state: 'Goa', district: 'Panaji', accept_terms: true, accept_privacy: false }),
      (e) => e.code === 'VALIDATION_ERROR' && /Privacy/.test(e.message));
  });

  await check('protected /me works with access token', async () => {
    const me = await authApi.me();
    assert.strictEqual(me.email, email);
  });

  await check('wrong password → INVALID_CREDENTIALS', async () => {
    await assert.rejects(authApi.login(email, 'Wrong1234'), (e) => e.code === 'INVALID_CREDENTIALS' && e.status === 401);
  });

  await check('login by mobile number succeeds', async () => {
    const res = await authApi.login(mobile, pw);
    assert.strictEqual(res.user.email, email);
  });

  await check('access token expired locally → transparently refreshed before call', async () => {
    api.setAccessToken('expired.or.garbage', 0);  // expiresIn 0 → treated as needing refresh
    const before = refreshCalls;
    const me = await authApi.me();
    assert.strictEqual(me.email, email);
    assert.ok(refreshCalls > before);
  });

  await check('server rejects access token → 401 → single refresh → retry succeeds', async () => {
    api.setAccessToken('forged.token.value', 3600);
    const before = refreshCalls;
    const me = await authApi.me();
    assert.strictEqual(me.email, email);
    assert.strictEqual(refreshCalls, before + 1);
  });

  await check('concurrent protected calls share ONE refresh (rotation-safe)', async () => {
    api.setAccessToken(null, 0);
    const before = refreshCalls;
    const [a, b, c] = await Promise.all([authApi.me(), authApi.me(), authApi.me()]);
    assert.strictEqual(a.id, b.id); assert.strictEqual(b.id, c.id);
    assert.strictEqual(refreshCalls, before + 1, `expected 1 refresh, got ${refreshCalls - before}`);
  });

  await check('session persistence: fresh launch (no memory) resumes from stored refresh token', async () => {
    rotatedOld = stored;
    api.setAccessToken(null, 0);           // simulate app restart
    const ok = await refreshHandler();
    assert.ok(ok);
    const me = await authApi.me();
    assert.strictEqual(me.email, email);
  });

  await check('refresh token reuse revokes all sessions (theft detection)', async () => {
    await assert.rejects(authApi.refresh(rotatedOld), (e) => e.code === 'INVALID_TOKEN');
    // the newer token issued after rotation must now be dead too
    await assert.rejects(authApi.refresh(stored), (e) => e.code === 'INVALID_TOKEN');
    stored = null;
  });

  await check('logout revokes session; later protected call ends the session via handler', async () => {
    const res2 = await authApi.login(email, pw);
    stored = res2.refresh_token; api.setAccessToken(res2.access_token, res2.expires_in);
    await authApi.logout(stored);
    stored = null;
    api.setAccessToken(null, 0);
    await assert.rejects(authApi.me(), (e) => e.code === 'UNAUTHORIZED' && e.status === 401);
  });

  await check('network drop during renewal surfaces error but does NOT end the session', async () => {
    const s = await authApi.login(email, pw);
    stored = s.refresh_token; api.setAccessToken(null, 0);
    const env = require('./config/env').env; const original = env.apiBaseUrl;
    env.apiBaseUrl = 'http://127.0.0.1:9';
    const err = await authApi.me().catch((e) => e);
    env.apiBaseUrl = original;
    assert.strictEqual(err.code, 'NETWORK_ERROR');
    assert.ok(stored, 'stored refresh token must survive a network failure');
    const me = await authApi.me();
    assert.ok(me.email);
    await authApi.logout(stored); stored = null;
  });

  await check('logout is idempotent and works with no token', async () => {
    await authApi.logout(null);
    await authApi.logout('garbage');
  });

  await check('forgot password is generic for unknown accounts', async () => {
    const r = await authApi.forgotPassword('nobody@example.in');
    assert.strictEqual(r.dev_reset_code, null);
    assert.ok(/If an account exists/.test(r.message));
  });

  await check('reset password with wrong code → INVALID_RESET_CODE', async () => {
    await assert.rejects(authApi.resetPassword(email, '000000', 'NewPass999'), (e) => e.code === 'INVALID_RESET_CODE');
  });

  await check('full reset flow: code → new password → old fails, new works, reuse fails', async () => {
    const { dev_reset_code: code } = await authApi.forgotPassword(email);
    assert.ok(/^\d{6}$/.test(code));
    const done = await authApi.resetPassword(mobile, code, 'NewPass999');
    assert.ok(/reset/i.test(done.message));
    await assert.rejects(authApi.login(email, pw), (e) => e.code === 'INVALID_CREDENTIALS');
    const ok = await authApi.login(email, 'NewPass999');
    assert.ok(ok.access_token);
    await assert.rejects(authApi.resetPassword(email, code, 'Another123'), (e) => e.code === 'INVALID_RESET_CODE');
  });

  await check('reset invalidated pre-existing sessions on other devices', async () => {
    const s = await authApi.login(email, 'NewPass999');
    const { dev_reset_code: code } = await authApi.forgotPassword(email);
    await authApi.resetPassword(email, code, 'Third12345');
    await assert.rejects(authApi.refresh(s.refresh_token), (e) => e.code === 'INVALID_TOKEN');
  });

  await check('onboarding completion persists on server', async () => {
    const s = await authApi.login(email, 'Third12345');
    api.setAccessToken(s.access_token, s.expires_in);
    await authApi.completeOnboarding();
    const me = await authApi.me();
    assert.strictEqual(me.onboarding_completed, true);
  });

  for (const [status, name, msg] of results) console.log(status, '-', name, msg ? `\n    ${msg}` : '');
  const failed = results.filter((r) => r[0] === 'FAIL').length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
