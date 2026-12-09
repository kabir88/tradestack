Redesign the entire dashboard at apps/dashboard to match 
this exact design spec. Replace all existing styles.

## PRIMARY COLOR SYSTEM
- Primary: #D97706 (amber)
- Primary light: #FEF3C7
- Primary border: #FCD34D
- Sidebar background: #1A1A1A
- Page background: #F9FAFB
- Card background: #FFFFFF
- Text primary: #111827
- Text secondary: #6B7280
- Border: #E5E7EB
- Success: #059669
- Danger: #DC2626
- Font: Inter (import from Google Fonts)
- Border radius cards: 12px
- Border radius buttons/badges: 6px
- Table row hover: #FFFBEB

## SIDEBAR
- Background #1A1A1A, width 220px
- Top logo section: amber square icon with sneaker icon, 
  "TradeStack" text in white
- Nav items: icon + label, inactive = rgba(255,255,255,0.5), 
  hover = rgba(255,255,255,0.85) with subtle bg
- Active nav item: background #D97706, text white
- Icons: use Tabler icons (ti-box for Inventory, ti-receipt 
  for Orders, ti-users for Buyers, ti-chart-bar for Analytics, 
  ti-settings for Settings)
- Bottom: user avatar circle in amber with initials, 
  name in white, business name in rgba(255,255,255,0.4)

## TOPBAR
- White background, 56px height, border-bottom
- Page title left in #111827 font-weight 500
- Right: user name · business name in gray, sign out 
  button with amber text and #FCD34D border

## INVENTORY PAGE — complete rebuild
- Header: "Pair Inventory" + count badge + amber 
  "+ Add pair" button
- Filter bar: brand, status, grade, sort — styled 
  select inputs not browser default
- Table columns: Sneaker (thumbnail + name + colorway 
  + internal ref), Size, Grade, Status, Asking, 
  Market, Profit, chevron
- Thumbnail: 40x40 amber-tinted placeholder box
- Condition badges color coded:
  DS = #D1FAE5 bg / #065F46 text
  VNDS = #A7F3D0 bg / #064E3B text
  9/10 = #CCFBF1 bg / #134E4A text
  8/10 = #FEF3C7 bg / #92400E text
  7/10 = #FFEDD5 bg / #9A3412 text
- Status badges:
  Available = #D1FAE5 / #065F46
  Reserved = #FEF3C7 / #92400E
  Consigned = #DBEAFE / #1E40AF
  Sold = #F3F4F6 / #374151
- Profit column: green if positive, red if negative
- Market column: show — if no data
- Empty state: centered message with amber "Add your 
  first pair" button when no pairs exist

## ADD PAIR WIZARD — 3 steps with progress bar
Step 1 — Identity
- Progress bar at top showing step 1 of 3 in amber
- Brand selector: large clickable cards with Nike / 
  Jordan Brand / Adidas logos or name, selected state 
  has amber border
- Model search: dropdown with search, populated from 
  API GET /v1/catalogue/models?brandId=X
- Colorway search: dropdown showing name + official SKU, 
  populated from API GET /v1/catalogue/colorways?modelId=X

## Step 2 — Condition
- Size input: US size with UK and EU shown as gray hint 
  below (UK = US - 0.5, EU = US + 33)
- Condition grade: 5 large clickable cards 
  (DS / VNDS / 9/10 / 8/10 / 7/10) with grade name, 
  one line description, selected = amber border
- Box included: toggle switch
- Extra laces: toggle switch  
- Source: dropdown from GET /v1/sources
- Cost price: ₦ input
- Asking price: ₦ input with "(suggested)" hint
- Acquisition date: date picker defaulting to today

## Step 3 — Photos
- Drag and drop upload zone with dashed amber border
- Angle selector for each uploaded photo (dropdown: 
  Box label / Tongue tag / Outsole / Midsole profile / 
  Toe box / Heel / Lace tag / UV insole / Overview)
- Auth photo toggle per photo
- "Minimum 3 photos required" indicator
- Upload progress per photo
- On submit: POST to /v1/inventory/pairs then 
  POST /v1/inventory/pairs/:id/photos
- Show success screen with generated internal ref

## PAIR DETAIL PAGE
- Back button → inventory
- Header row: internal ref (monospace) + colorway name 
  + condition badge + status badge
- Two column layout (60/40):
  Left: large main photo, thumbnail strip below, 
  auth photos marked with amber shield icon
  Right: 
    Financial card — cost, asking (editable inline 
    with pencil icon on hover), market price, 
    unrealised profit in green, days held in gray
    Details card — size US/UK/EU, official SKU, 
    source name, box ✓ / laces ✓
    Actions — "Generate certificate" (amber outline), 
    "Change status" dropdown, "Add photos" button
- Condition history timeline at bottom: each entry 
  shows grade badge, graded by, date, notes

## ORDERS PAGE
- 4 stat cards: Total orders / Pending (amber) / 
  Paid (green) / Revenue
- Orders table: order ID in monospace, buyer name + 
  city, items count, total, status badge, date, chevron
- Click row → slide-over panel from right (fixed 
  position right-0, full height, 400px wide, white bg, 
  shadow) showing order items, buyer info, 
  confirm/dispatch action buttons in amber

## BUYERS PAGE
- 4 stat cards: Total buyers / VIP / Receivables (red) 
  / Avg order value
- Buyers table: name + phone, city, tier badge 
  (VIP = amber), total purchases, balance owed 
  (red if >0, green if 0), last order date, chevron
- Click row → slide-over panel showing buyer profile, 
  credit limit + balance, order history list, 
  "Adjust credit limit" and "Send WhatsApp" buttons

## ANALYTICS PAGE
- 4 stat cards: Total revenue / Gross profit / 
  Pairs sold / Avg days to sell
- Top colorways: ranked list with name, profit amount, 
  amber progress bar showing relative performance
- Capital at risk: 4 age buckets (0-14 / 15-30 / 
  31-60 / 60+) with color dots and naira amounts, 
  60+ bucket text in red
- Use recharts for a revenue line chart (last 30 days) 
  with amber stroke color #D97706

## SETTINGS PAGE
- Business profile: business name, slug (read-only 
  with lock icon), owner name, email — save button 
  in amber
- Staff section: table of staff with role badge, 
  "Invite staff" button opens modal with email + 
  permissions checkboxes
- Subscription: current plan badge, pairs used vs 
  limit progress bar in amber, upgrade button
- WhatsApp: Twilio number, connection status dot, 
  "Send test message" button

## GLOBAL
- Toast notifications: success (green), error (red), 
  info (amber) — appear top-right, auto-dismiss 3s
- Loading skeletons on all tables while data fetches
- Empty states on every page with helpful message 
  and amber action button
- All forms validate before submit with inline 
  error messages in red below each field
- Mobile: sidebar collapses to bottom navigation 
  bar on screens below 768px, 5 icons centered
- Smooth page transitions between nav items
- All prices formatted as ₦X,XXX,XXX using 
  Intl.NumberFormat