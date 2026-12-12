# Technical Fix: "Refresh token required" shown on login with existing email

**Repository:** `D:\IAMARIDER` (RideTogether)
**File:** `TECHNICAL_FIX.md`

---

## Symptom

When a user attempted to log in with an existing email address on the Login page, the form surfaced:

```
Refresh token required
```

instead of the real authentication result (session established, or `"Invalid email or password"` if credentials were wrong).

---

## Root Cause

The error string `"Refresh token required"` originates **only** in `server/src/services/authService.js:81`, inside `refreshTokens()` — invoked by `POST /auth/refresh`. It is **never** produced by `/auth/login`. So the misleading message was being generated on the client, not the server.

Two client-side defects combined to produce it:

### Defect 1 — Axios interceptor retried unauthenticated 401s with `/auth/refresh` (`client/src/lib/api.js`)

The axios response interceptor automatically retried **every** HTTP 401 by calling `/auth/refresh`:

```js
if (error.response?.status === 401 && !original._retry) {
  original._retry = true;
  try {
    const { data } = await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
    ...
  } catch (refreshErr) {
    return Promise.reject(refreshErr); // <-- "Refresh token required" surfaced here
  }
}
```

When login failed (wrong password / wrong email), the server returned `401 Invalid email or password`. The interceptor then treated that as an expired access token and called `/auth/refresh`. Because there was no refresh cookie yet on the login page, refresh failed with `"Refresh token required"`, which replaced the real login error shown to the user.

### Defect 2 — Mount-time init refresh clobbered a just-established session (`client/src/App.jsx`)

On every app load, `App.jsx` ran:

```js
refresh().catch(() => authStore.clear());
```

This runs even on `/login` where no session exists yet. If a user submitted the login form while this initialization refresh was still in flight, the pending rejection ran `authStore.clear()` **after** login had already stored the new access token + user — logging the user out immediately after signing in with an existing account.

---

## Changes Made

### 1. `client/src/lib/api.js` — Skip refresh for unauthenticated 401s

Added a guard so the interceptor only attempts token refresh when the original request carried an `Authorization` header (a bearer token). Login/register requests have no bearer token, so a 401 there means invalid credentials — not an expired access token — and the original error is now propagated unchanged.

```ts
if (error.response?.status === 401 && !original._retry) {
  // Only attempt a token refresh when the original request carried an
  // access token (Authorization header). Login/register requests have no
  // bearer token, so a 401 there means invalid credentials — not an expired
  // access token. Retrying refresh on them masks the real error with
  // "Refresh token required", which is misleading on the login page.
  if (!original.headers?.Authorization) {
    return Promise.reject(error);
  }
  original._retry = true;
  try {
    const { data } = await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
    setAccessToken(data.accessToken);
    return api(original);
  } catch (refreshErr) {
    return Promise.reject(refreshErr);
  }
}
```

**Effect:** A failed login now returns `"Invalid email or password"` to the Login page instead of `"Refresh token required"`.

### 2. `client/src/App.jsx` — Don't clear an established session during init refresh

The mount-time `refresh()` catch now checks whether a session is already authenticated before clearing:

```tsx
refresh().catch(() => {
  // Restore the session from the refresh cookie on first load. If there is
  // no refresh session yet (for example a first-time visitor on /login),
  // the refresh fails and we clear the store so the login page is shown.
  //
  // Do NOT clear the store when a session has already been established — a
  // pending initialization refresh must not log out a user who just signed
  // in with an existing account while the refresh was still in flight.
  if (!authStore.getState().isAuthenticated) {
    authStore.clear();
  }
});
```

**Effect:** A pending initialization refresh that fails (no refresh cookie) no longer clears a session that was just established by login. First-time visitors on `/login` still get the store cleared so the login page is shown.

### 3. `client/src/App.initRefresh.test.jsx` — Regression tests (new file)

Added two tests covering the race between the mount-time initialization refresh and user login:

1. **"keeps the session when login completes while the init refresh is pending"** — Logs in while `refresh()` is still pending, then rejects the refresh with `"Refresh token required"`. Asserts `isAuthenticated === true` and `accessToken` is preserved.
2. **"still clears the store when there is no session and refresh fails"** — Rejects the init refresh with no session. Asserts `isAuthenticated === false` and `accessToken === null`.

---

## Verification

| Suite | Result |
|-------|--------|
| Client tests (`npm test`) | 7 passed (3 files) |
| Client lint (`npm run lint`) | Clean |
| Server tests (`npm test`) | 36 passed (3 suites) |
| Server lint (`npm run lint`) | Clean |

---

## Files Changed

| File | Change |
|------|--------|
| `client/src/lib/api.js` | Guard refresh retry behind `Authorization` header check |
| `client/src/App.jsx` | Only `authStore.clear()` on init-refresh failure when no session exists |
| `client/src/App.initRefresh.test.jsx` | New regression tests for the init-refresh/login race |
| `TECHNICAL_FIX.md` | This document |
