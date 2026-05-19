DATA WIRING — connect every page to the real API

## INVENTORY PAGE
- On load: fetch GET /v1/inventory/pairs and render 
  real pairs from the database
- Filters actually filter: brand/status/grade dropdowns 
  send query params to the API and re-render results
- Sort dropdown sends sort param to API
- Pair count badge shows real count from API response
- Clicking a row navigates to /inventory/[id]

## ADD PAIR WIZARD
- Step 1 brand cards: on brand select fetch 
  GET /v1/catalogue/models?brandId=X and populate 
  model dropdown with real data
- Model select: fetch GET /v1/catalogue/colorways?modelId=X 
  and populate colorway dropdown with real data
- Step 2 source dropdown: fetch GET /v1/sources and 
  populate with real sources
- Step 3 submit: POST /v1/inventory/pairs with all 
  form data, then POST /v1/inventory/pairs/:id/photos 
  for each uploaded photo
- On success: show internal ref, redirect to 
  /inventory/[newPairId]

## PAIR DETAIL PAGE
- On load: fetch GET /v1/inventory/pairs/:id and 
  render all real data
- Asking price inline edit: on save PATCH 
  /v1/inventory/pairs/:id with new askingPrice
- Change status dropdown: PATCH 
  /v1/inventory/pairs/:id with new status, 
  optimistic update in UI
- Add photos button: opens photo upload modal, 
  POST /v1/inventory/pairs/:id/photos
- Generate certificate button: POST 
  /v1/certificates/generate/:pairId
- Market price: fetch GET /v1/pricing/market-price
  ?colorwayId=X&sizeUs=Y and display, show — if null

## ORDERS PAGE
- On load: fetch GET /v1/orders and render real orders
- Stat cards pull real counts from API response
- Status filter tabs (All / Pending / Paid / Dispatched) 
  filter real data
- Slide-over panel: fetch GET /v1/orders/:id for 
  full order detail
- Confirm button: PATCH /v1/orders/:id/confirm, 
  updates order status in UI
- Dispatch button: PATCH /v1/orders/:id/dispatch, 
  updates order status in UI
- Payment link button: POST /v1/orders/:id/payment-link, 
  opens returned URL in new tab

## BUYERS PAGE
- On load: fetch GET /v1/buyers and render real buyers
- Stat cards: total count, VIP count, total receivables 
  all from real API data
- Slide-over: fetch GET /v1/buyers/:id for full profile
- Buyer order history in slide-over: fetch 
  GET /v1/buyers/:id/orders
- Adjust credit limit: PATCH /v1/buyers/:id with 
  new creditLimit, show confirmation toast
- Send WhatsApp button: opens 
  https://wa.me/[whatsappNumber] in new tab

## ANALYTICS PAGE
- All 4 KPI cards fetch from GET /v1/analytics/summary
  with current month date range
- Top colorways list from analytics summary response
- Capital at risk from GET /v1/analytics/inventory-aging
- Revenue chart: fetch daily revenue data from 
  GET /v1/analytics/summary?from=30daysago&to=today 
  and render with recharts

## SETTINGS PAGE
- Business profile form: on load fetch current tenant 
  data from auth context, on save PATCH tenant
- Staff table: fetch GET /v1/users (staff only) 
  and render real staff list
- Invite staff modal: POST /v1/auth/invite-staff, 
  show success toast, refresh staff list
- Subscription section: show real plan from tenant 
  data, show real pair count vs plan limit
- WhatsApp test button: POST /v1/settings/test-whatsapp

## AUTH AND SESSION
- Auth token stored in localStorage on login
- Every API call includes Authorization: Bearer [token] 
  header via the lib/api.ts client
- If any API call returns 401, redirect to /login 
  and clear token
- User name and business name in topbar and sidebar 
  pulled from auth context, not hardcoded

## ERROR HANDLING
- Every API call has loading state (skeleton), 
  success state (render data), and error state 
  (error message with retry button)
- Failed form submissions show specific field errors 
  from API response
- Network errors show a toast "Connection error — 
  please try again"

## NAVIGATION
- Browser back/forward buttons work correctly 
  on all pages
- After adding a pair, redirect to that pair's 
  detail page
- After confirming an order, status updates 
  immediately without page refresh