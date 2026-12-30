# OpsDesk

Operations workspace for **SwiftSupply**: purchase requests, vendors and inventory.

- Plain HTML, CSS and JavaScript. No framework, no backend. `build.py` only packages the files for deployment.
- All data is kept in the browser's `localStorage` under the key `opsdesk:v1`.
- Hash-based routing (`#/vendors`, `#/inventory`, …) so it works on any static host.

**Live site:** https://opsdesk-geeti.netlify.app (use a demo login shown on the login page)

## Run locally

Serve the folder over `http://localhost` (sign-up needs a secure context, so opening
`index.html` directly as a file won't work):

```powershell
python -m http.server 5173
```

Then open http://localhost:5173.

## Deploy to Netlify

1. Build the production version:

   ```
   python build.py
   ```

   This creates the `dist` folder with just two files: `index.html` (the whole app, with the CSS and
   all JavaScript inlined) and `_headers`. Re-run it after every change; it replaces `dist` each time.
2. (Optional) Preview the build with the same headers Netlify will send:
   `python serve_dist.py`, then open http://localhost:5174.
3. Upload **the `dist` folder** (not the project folder): drag it onto
   https://app.netlify.com/drop, or in an existing site go to **Deploys** and drag it into the
   "Drag and drop your site output folder here" box.

What the build does:
- **One self-contained page.** Drag-and-drop uploads from OneDrive-synced folders can silently
  skip sub-folders, which leaves an unstyled page (a giant black logo) with no app. With
  everything inside `index.html` there are no sub-folders to lose and no stale CSS/JS after a redeploy.
- **Security headers** in `dist/_headers`, including a Content-Security-Policy that allows only
  the app's own scripts (by hash), Google Fonts and the Gemini API (`generativelanguage.googleapis.com`).
  If you add another outside service, add its address to the policy in `build.py`.

**Git-connected site instead?** `netlify.toml` runs `python3 build.py` and publishes `dist`
automatically, so you don't build by hand.

Notes:
- Data lives in each visitor's own browser. Your local test data does not go to Netlify, and a
  new site address (e.g. `your-site.netlify.app`) starts empty, so sign up again there.
- Each person pastes their own Gemini key in Settings on the live site.

## Structure

```
index.html        App shell: sidebar, top bar, view container
css/styles.css    Design tokens, layout, components, animations, dark mode
js/storage.js     Store: localStorage persistence, CRUD, export/import/reset
js/auth.js        Auth: accounts, password hashing, session
js/auth-ui.js     Login and Sign Up screens, form validation display
js/ui.js          Shared helpers: escaping, money/date formatting, badges, modal/drawer
js/docs.js        Docs: uploaded files in IndexedDB (type/size/signature checks)
js/requests.js    Requests: create, visibility rules, approve/reject service
js/request-pdf.js Approved request as an A4 page: print and PDF download
js/companies.js   Directory of famous companies that can be picked as vendors
js/vendors.js     Vendors: validation, create/update/delete, contract status
js/inventory.js   Inventory: items, Stock In/Out with movement log, low-stock rules
js/reports.js     Dashboard figures, chart data and CSV export
js/charts.js      Small dependency-free SVG/HTML charts with tooltips and table view
js/ai.js          Gemini API key storage, data summary and the Gemini request
js/views.js       View registry and the Settings page
js/requests-view.js  Purchase Requests page: table, search, filters, form, details drawer
js/vendors-view.js   Vendors page: stats, filters, table, add/edit form, delete confirm
js/inventory-view.js Inventory page: stock table, Stock In/Out, Raise Request
js/notifications.js  Top-bar bell listing low-stock alerts
js/search.js      Global search: large bar on the dashboard, small one in the top bar
js/dashboard-view.js Dashboard: six summary cards, recent activity, quick actions
js/ai-insights-view.js AI Insights panel on the Reports page
js/reports-view.js   Reports page: period filter, four charts, CSV export buttons
js/app.js         Login gate, router, theme, mobile sidebar, toasts, logout
```

## Accounts and login

- Users sign up with full name, email, password and role (Employee or Manager),
  then log in with email and password. Every page except Login/Sign Up requires a session.
- Accounts are stored in `localStorage` under `opsdesk:users`; the session under `opsdesk:session`.
  Passwords are salted and hashed (PBKDF2-SHA256, Web Crypto) and never stored in plain text.
- Web Crypto needs a secure context: `https://` (Netlify) or `http://localhost`. Opening
  `index.html` straight from disk may block sign-in, so use a local server.
- **Limitation:** with no backend, accounts exist only in the browser where they were created,
  and someone with access to the browser's dev tools can bypass the login. Treat this as
  access control for convenience, not real security. Use a hosted auth provider
  (e.g. Netlify Identity, Supabase, Firebase) before storing anything sensitive.
- **Demo accounts:** use these details, or press *Fill in* on the login page.
  - Manager: `manager@opsdesk.example` / `OpsDesk-Demo-2026`
  - Employee: `employee@opsdesk.example` / `OpsDesk-Employee-2026`

  They work in any browser because each account is created there on first login. These details are
  public on purpose and only open that browser's own data. To try the full approval flow, raise a
  request as the employee, then log out and approve it as the manager in the same browser.
- `js/auth.js` exposes `Auth.signUp`, `Auth.login`, `Auth.logout`, `Auth.current`.

## Purchase Requests

- Anyone logged in can raise a request: Item Name, Quantity, Estimated Cost, Vendor (saved vendors or a famous company),
  Priority (Low / Medium / High), Reason, and up to 5 documents (PDF, PNG, JPG, WEBP; 5 MB each).
- Each request gets a sequential ID (`PR-0001`, `PR-0002`, …) and starts as **Pending**.
- Employees see only their own requests; Managers see everyone's (with a "Requested by" column).
- The list has search (ID, item, vendor, requester, reason) and filters for status, priority and date range.
- Click a row for details: facts, reason, history, and View / Download for each document.

### Approvals

- Only **Managers** see Approve / Reject buttons, and `Requests.approve` / `Requests.reject`
  in `js/requests.js` refuse anyone else too, so the rule isn't just hidden UI.
- Rejecting requires a reason (5–500 characters), which the requester sees. Approving takes an optional comment.
- A manager can't approve or reject a request they raised themselves (separation of duties).
  To allow it, set `BLOCK_SELF_APPROVAL = false` in `js/requests.js`.
- A request can be decided only once. If another manager decided it in another tab, you get a message instead.
- Status badges: Pending (yellow), Approved (green), Rejected (red).
- Every request keeps an append-only history (Submitted / Approved / Rejected) with who, their role,
  when, and any comment or reason, shown as a timeline in the details panel.

### Comments

- Open a request to chat about it. The employee who raised it and any manager can write, before or after
  the decision. Other employees can't see the request or its comments.
- The list shows a comment count, highlighted as "2 new" until you open the request. Comments also appear
  in the dashboard's recent activity.
- With no backend, both people must use the same browser: comments don't travel between devices.

### Print and PDF

- An **approved** request has **Print** and **Download PDF** buttons, for both the employee and managers.
- The A4 page has the request details, reason, approver, date and comment, and attachment names.
  The chat isn't included.
- The PDF is drawn as an image, so any language or currency symbol works, but its text can't be selected.

Uploaded files are stored in the browser's **IndexedDB** (database `opsdesk-files`), not
localStorage, which only holds about 5 MB in total. Files are checked by type, extension and
their first bytes, so a renamed file can't pass as a PDF. Like the rest of the data they stay in
this browser only, and they are **not** included in the JSON backup export.

## Vendors

- Add, edit and delete vendors: Vendor Name (unique), Category, Contact Person, Phone, Email,
  City, Contract End Date and Rating (1–5 stars). All fields are required in the form.
- Contracts ending within **60 days** get an amber "Ends in N days" badge; past ones a red "Expired" badge.
  Change the window with `EXPIRY_WARNING_DAYS` in `js/vendors.js`.
- Stat tiles at the top show totals; click "Contracts ending" or "Expired" to filter. There's also
  search plus Category and Contract filters.
- **Famous companies:** a built-in directory of 374 companies from 33 countries, for employees and managers.
  Open it from the Vendors page or the dashboard's quick actions, tick as many as you need and add them.
  It only holds names, categories and head-office cities (from general knowledge, so check before relying on them).
  Contact, contract and rating stay empty until you add them. Being listed doesn't mean a company supplies SwiftSupply.
  Edit the list in `js/companies.js`.
- The purchase request form's Vendor field is searchable: your vendors first (expiring/expired ones are labelled),
  then the directory. Submitting with a directory company also adds it to Vendors.
  Requests store the vendor's id plus a copy of its name, so deleting or renaming a vendor never changes past requests.

## Inventory

- Add items with Item Name, Category, Current Stock, Minimum Stock Level, Unit and Location (warehouse).
  The same item name can exist at different locations. Edit changes details and the minimum level;
  stock itself only changes through **Stock In** / **Stock Out**, which can't take stock below 0.
- Each item keeps a movement log (created / in / out, quantity, new balance, who, when, optional note)
  in its `movements` field. It isn't shown on screen yet.
- **Low Stock** means current stock is *below* the minimum (equal is fine). Low-stock rows are red,
  sorted to the top, and summarised in an alert banner.
- **Raise Request** on a low-stock item opens a pre-filled purchase request: item name, a quantity that
  brings stock to 2× the minimum, a reason, and High priority if the item is out of stock.
  You still pick the vendor and the cost. The request is linked to the item, and the row shows "PR-0008 pending" until it's decided.
- The **bell** in the top bar shows the number of low-stock items and lists them, each with Raise Request.

## Global search

- Both the employee and manager dashboards have a large search bar under the greeting. Every other page has a
  small one in the top bar (on phones, tap the search icon). **Ctrl+K** (or Cmd+K) jumps to it.
- It searches purchase requests, vendors and inventory together. Use the arrow keys and Enter, or click a result.
- Employees only find their own requests; managers find everyone's.

## Dashboard & Reports

- **Dashboard** cards: Total Requests, Pending Approvals (for a manager, how many they can decide),
  Approved This Month, Total Spend, Low-Stock Items and Contracts Expiring Soon (within 60 days).
  Each card opens the matching list, already filtered. Pending Approvals and Approved This Month are
  shown to managers only; employees see the status of their own requests on the Purchase Requests page.
- **Spend** is the estimated cost of *approved* requests, dated by when they were approved.
  Pending and rejected requests don't count.
- **Reports** has a period filter (30 days, 90 days, 12 months, this year, all time) and four charts:
  spending by vendor (bars; more than 8 vendors fold into "Other"), requests by status (donut),
  monthly spending trend (line, at least the last 6 months) and requests by priority (columns).
  Every chart has hover/keyboard tooltips and a **View as table** button.
- Employees see figures and charts for their own requests only; Managers see everything.
- **CSV export**: *Requests CSV* (the requests you can see) and *Inventory CSV*. Files are UTF-8
  with a BOM so Excel opens them correctly. Cells starting with `=`, `+`, `-` or `@` get a leading
  `'` so spreadsheet apps don't run them as formulas.

## AI Insights (Google Gemini)

- **Set up:** Settings → AI Insights → paste a Gemini API key (create one at
  https://aistudio.google.com/app/apikey) → Save key. *Test key* checks it with Google.
- The key is saved only in this browser's localStorage, per OpsDesk user
  (`opsdesk:gemini-key:<userId>`). It is not in the code, not in backups, and is sent only to
  Google's API (in the `x-goog-api-key` header). Anyone who can use this browser profile and
  open developer tools could read it, so use a key with a spending limit and don't use shared computers.
- **Use:** Reports → *Generate AI Insights*. OpsDesk sends model `gemini-3.5-flash-lite` an
  aggregated summary of the requests you can see, all vendors and all inventory. No requester names or emails
  and no vendor contact details are sent; *What was sent* shows the exact data.
  The period filter doesn't apply; the AI always gets the full picture.
- It returns: key spending observations, vendors that need attention, items likely to run out
  soon, and 3 suggestions to reduce cost or delays. The answer is displayed as plain text.
- Gemini API usage is billed to (or counts against the free tier of) the key's Google account.

## Data notes

Data lives only in the browser it was entered in. Use **Settings → Export backup**
to save a JSON file, and **Import backup** to restore it on another browser/device.

`Store` API (in `js/storage.js`): `list`, `get`, `create`, `update`, `remove`, `count`
for the collections `purchaseRequests`, `vendors`, `inventory`, plus
`getSettings` / `updateSettings`, `exportJSON` / `importJSON` and `reset`.
