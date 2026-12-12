# New Features: RideTogether

## 1. Trip Invitation System

Trip leaders can invite riders by email with secure, time-limited invitation links (7-day TTL, auto-expires via MongoDB TTL index).

### Server (new files)
| File | Purpose |
|------|---------|
| `server/src/models/Invitation.js` | Mongoose model: token, email, status (pending/accepted/expired/revoked), expiresAt TTL index |
| `server/src/services/invitationService.js` | `inviteMember()`, `listTripInvitations()`, `revokeInvitation()`, `acceptInvitation()`, `getInvitationByToken()` |
| `server/src/controllers/invitationController.js` | REST handlers |
| `server/src/routes/invitations.js` | Routes |

### Routes
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/v1/trips/:tripId/invite` | Leader | Invite a rider by email |
| `GET` | `/api/v1/trips/:tripId/invitations` | Leader | List pending invitations |
| `DELETE` | `/api/v1/trips/:tripId/invitations/:invitationId` | Leader | Revoke a pending invitation |
| `POST` | `/api/v1/trips/invitations/:token/accept` | User | Accept an invitation (joins trip) |
| `GET` | `/api/v1/trips/invitations/:token` | Public | Preview invitation info (unauthenticated) |

### Client (new files)
| File | Purpose |
|------|---------|
| `client/src/components/trip/InviteDialog.jsx` | Invite by email modal + pending invitation list with revoke |
| `client/src/lib/api.js` | Added `inviteMember()`, `listTripInvitations()`, `revokeInvitation()`, `acceptInvitation()`, `getPublicInvitation()` |

### Modified
- `client/src/pages/TripMembers.jsx` — Leaders see "Invite riders" button; members show online/away status based on `lastSeenAt` heartbeat (90s threshold)

---

## 2. Trip Analytics

Computes ride statistics from GPS `LocationHistory` samples: distance, duration, average/peak speed, fuel estimate, and cost.

### Server (new files)
| File | Purpose |
|------|---------|
| `server/src/services/analyticsService.js` | Haversine distance, speed/duration/fuel estimates from `LocationHistory` |
| `server/src/controllers/analyticsController.js` | `getAnalyticsHandler` |
| `server/src/routes/analytics.js` | Route: `GET /api/v1/trips/:tripId/analytics` |

### Client (new files)
| File | Purpose |
|------|---------|
| `client/src/pages/TripAnalytics.jsx` | Stats cards: distance, duration, avg speed, peak speed, fuel est., participants, samples, start/end times |

### Modified
- `client/src/App.jsx` — Added `/trips/:tripId/analytics` route
- `client/src/components/layout/Layout.jsx` — Added "Analytics" to trip navigation

---

## 3. Dark Mode

Full dark/light theme toggle with `localStorage` persistence and system preference detection (Tailwind `darkMode: 'class'`).

### New files
| File | Purpose |
|------|---------|
| `client/src/lib/theme.jsx` | `ThemeProvider` + `useTheme()` hook |
| `client/src/components/common/ThemeToggle.jsx` | Sun/Moon toggle button |

### Modified
| File | Change |
|------|--------|
| `client/src/main.jsx` | App wrapped in `ThemeProvider` |
| `client/tailwind.config.js` | `darkMode: 'class'` |
| `client/src/index.css` | CSS variables (`--bg`, `--fg`, `--card`, `--border`, `--muted`) with `.dark` overrides |
| `client/src/components/layout/Layout.jsx` | ThemeToggle in public and authenticated headers |

---

## 4. Proper Driving Route (not a straight line)

The map now draws a real driving path that follows roads instead of a straight line from start to destination.

### Server (new files)
| File | Purpose |
|------|---------|
| `server/src/services/routeService.js` | Calls OSRM (Open Source Routing Machine) to compute driving directions between two points |
| `server/src/models/Trip.js` | Added `route` (GeoJSON LineString), `routeDistanceMeters`, `routeDurationSeconds` fields |

### Server (modified)
| File | Change |
|------|--------|
| `server/src/services/tripService.js` | `createTrip()` auto-computes and stores the route; new `computeTripRoute()` for leader-initiated recompute |
| `server/src/controllers/tripController.js` | Added `getRouteHandler`, `computeRouteHandler` |
| `server/src/routes/trips.js` | Added `GET /:tripId/route` and `POST /:tripId/route` |

### Client (modified)
| File | Change |
|------|--------|
| `client/src/lib/api.js` | Added `getTripRoute()`, `computeTripRoute()` |
| `client/src/pages/LiveTrip.jsx` | Fetches route from API, displays distance/duration, leader can recompute route |
| `client/src/components/map/LiveMap.jsx` | Already supported Polyline route rendering (no change needed) |

### How it works
1. Trip creation calls OSRM `route/v1/driving` with start/destination coordinates
2. OSRM returns a polyline of coordinates that follow actual roads
3. The route is stored on the Trip document and sent to the client
4. `LiveMap` renders it as a `Polyline` (converting GeoJSON `[lon, lat]` to Leaflet `[lat, lon]`)

OSRM is free, requires no API key, and works with OpenStreetMap. For production traffic, self-host OSRM via `OSRM_BASE_URL` env var.

---

## 5. Same-Destination Rider Visibility (opt-in)

Users can see other riders heading to the same destination who have chosen to share their location. Users control their own visibility via a toggle in Profile Settings.

### Server (new files)
| File | Purpose |
|------|---------|
| `server/src/models/User.js` | Added `visibilityPreferences.shareWithSameDestinationRiders` (default: true) |
| `server/src/services/sameDestinationService.js` | Finds riders going to nearby destinations (within 2km) who are actively sharing location and opted in |
| `server/src/controllers/sameDestinationController.js` | `getSameDestinationRidersHandler` |
| `server/src/routes/sameDestination.js` | Route: `GET /api/v1/users/same-destination-riders` |

### Server (modified)
| File | Change |
|------|--------|
| `server/src/validators/user.js` | Added `visibilityPreferences` to `updateProfileSchema` |
| `server/src/services/authService.js` | Added `visibilityPreferences` to updatable fields in `updateProfile()` |
| `server/src/app.js` | Registered same-destination routes |

### Client (new files)
| File | Purpose |
|------|---------|
| `client/src/pages/SameDestinationRiders.jsx` | Page listing riders going to the same destination, with distance, last shared time, and map coordinates |
| `client/src/lib/api.js` | Added `getSameDestinationRiders()` helper |

### Client (modified)
| File | Change |
|------|--------|
| `client/src/pages/ProfileSettings.jsx` | Added "Show me to riders going to the same destination" toggle with explanation |
| `client/src/App.jsx` | Added `/riders/same-destination` route |
| `client/src/components/layout/Layout.jsx` | Added "Same destination riders" to sidebar navigation |

### How it works
1. User goes to Profile Settings and toggles "Show me to riders going to the same destination" (default: on)
2. The user's active trip destination is compared against other opted-in riders' destinations using the Haversine formula (~2km proximity threshold)
3. Matching riders appear on the `/riders/same-destination` page with distance, trip code, and last location-share time
4. Users can turn the toggle off at any time to hide their location from same-destination riders

---

## 6. Same-Route Rider Visibility (opt-in, integrated into live map)

Users can see other riders going to the **same or almost same route** (not just same destination). User C going to Kolkata on a completely different route will NOT be shown — only riders whose actual driving path passes within ~500 meters of your route.

**No separate tab** — the feature is integrated directly into the live map page with a toggle button beside the map.

### How it works on the live map
1. Click **"Show same-route riders"** (eye icon) beside the live map
2. Same-route riders appear as **amber "R" markers** on the map
3. Click a marker to see the rider's name, trip code, and distance away
4. Click again ("Hide same-route riders") to remove them from the map
5. A rider count badge appears when matches are found
6. A message appears if no riders are on the same route

### How route matching works
1. Trip creation computes a driving polyline via OSRM (follows real roads)
2. The backend compares your route polyline against all opted-in riders' routes
3. A rider is shown only if their route passes within 500m of any point on your route
4. Results are sorted by closest route proximity

### Opt-in/opt-out control
- Profile Settings → "Show me to riders going to the same destination" toggle (default: on)
- Turn it off anytime to hide your location from same-route riders

### Server (new files)
| File | Purpose |
|------|---------|
| `server/src/services/sameDestinationService.js` | Route-proximity matching using polyline-to-polyline distance |
| `server/src/controllers/sameDestinationController.js` | `getSameDestinationRidersHandler` |
| `server/src/routes/sameDestination.js` | Route: `GET /api/v1/users/same-destination-riders` |
| `server/src/services/placeService.js` | Place search via OpenStreetMap Nominatim |
| `server/src/controllers/placeController.js` | `searchPlacesHandler` |
| `server/src/routes/places.js` | Route: `GET /api/v1/places/search` |

### Server (modified)
| File | Change |
|------|--------|
| `server/src/models/User.js` | Added `visibilityPreferences.shareWithSameDestinationRiders` |
| `server/src/validators/user.js` | Added `visibilityPreferences` to `updateProfileSchema` |
| `server/src/services/authService.js` | Added `visibilityPreferences` to updatable fields |
| `server/src/app.js` | Registered same-destination and places routes |

### Client (modified)
| File | Change |
|------|--------|
| `client/src/pages/LiveTrip.jsx` | "Show same-route riders" toggle beside the live map with loading state, count badge, error toasts, and empty-state message |
| `client/src/components/map/LiveMap.jsx` | Accepts `sameRouteRiders` prop, renders amber markers with popups, fits bounds to include them |
| `client/src/pages/CreateTrip.jsx` | Place search by name for start/destination (Nominatim) alongside map tapping |
| `client/src/lib/api.js` | Added `searchPlaces()` and `getSameDestinationRiders()` helpers |
| `client/src/pages/ProfileSettings.jsx` | Added visibility toggle |
| `client/src/App.jsx` | Removed separate `/riders/same-destination` route |
| `client/src/components/layout/Layout.jsx` | Removed "Same destination riders" from sidebar |

---

## 7. Bug Fix: "Refresh token required" on login

**File:** `client/src/lib/api.js`

The axios 401 response interceptor previously retried **every** 401 with `/auth/refresh`. When login failed (wrong credentials → 401), the interceptor called `/auth/refresh`, found no refresh cookie, and surfaced `"Refresh token required"` instead of the real `"Invalid email or password"` error.

**Fix:** The interceptor now only attempts token refresh when the original request carried an `Authorization` header. Login/register requests (no bearer token) propagate the original 401 error unchanged.

---

## Test Results

| Suite | Passed | Failed |
|-------|--------|--------|
| Server (3 suites) | 36 | 0 |
| Client (3 files) | 7 | 0 |
| Lint (client) | Clean | — |
| Lint (server) | Clean | — |
| Client build | Success | — |
