# Prompts

The prompts I gave to Claude Code to build and publish OpsDesk, in order and word for word
(except where a note says something was removed).

## 1. Basic structure

*15 December 2026* · Sent twice; shown once.

```text
I want you to create a web application called "OpsDesk" for the Operations
department of a company called SwiftSupply. It will be used to manage purchase
requests, vendors and inventory.

For now, create the basic structure: a sidebar with menu items (Dashboard,
Purchase Requests, Vendors, Inventory, Reports, Settings) and a clean,
modern, professional UI with smooth animations.

Important: store all data in the browser (localStorage), with no backend server,
because I will deploy this app on Netlify later.
```

## 2. Sign Up and Login

*15 December 2026*

```text
Add Sign Up and Login pages to OpsDesk.
- Sign Up should ask for Full Name, Email, Password and Role
  (Role can be "Employee" or "Manager").
- Login with email and password.
- Show proper error messages (wrong password, email already exists, etc.).
- Users must log in before they can see the app.
- Add a Logout button and show the logged-in user's name and role at the top.
```

## 3. Purchase Requests

*15 December 2026*

```text
Add a Purchase Requests feature.
- An Employee can create a new request with: Item Name, Quantity,
  Estimated Cost, Vendor, Priority (Low / Medium / High), Reason,
  and upload documents (PDF or image, like a quotation or invoice).
- Each request gets a unique Request ID and status "Pending".
- Show all requests in a table with search and filters
  (by status, priority and date).
- Clicking a request opens its details and lets the user view
  or download the uploaded document.
```

## 4. Approval workflow

*15 December 2026*

```text
Add an approval workflow.
- Only users with the "Manager" role can Approve or Reject purchase requests.
- When rejecting, the manager must enter a reason.
- Employees can only see their own requests; Managers can see all requests.
- Show the status with colored badges: Pending (yellow),
  Approved (green), Rejected (red).
- Keep a history/timeline on each request showing who did what and when.
```

## 5. Vendors

*15 December 2026*

```text
Add a Vendors section.
- Add, edit and delete vendors with: Vendor Name, Category,
  Contact Person, Phone, Email, City, Contract End Date, Rating (1–5 stars).
- Show a warning badge on vendors whose contract ends within 60 days.
- When creating a purchase request, the Vendor field should be
  a dropdown of the vendors saved here.
```

## 6. Inventory and low-stock alerts

*15 December 2026*

```text
Add an Inventory section.
- Add items with: Item Name, Category, Current Stock, Minimum Stock Level,
  Unit, and Location (warehouse).
- Buttons to "Stock In" and "Stock Out" with quantity.
- If Current Stock goes below the Minimum Stock Level, highlight the item
  in red and show a "Low Stock" alert.
- Add a notification bell at the top showing all low-stock alerts.
- Add a "Raise Request" button on low-stock items that opens a new
  purchase request already filled in with that item.
```

## 7. Dashboard, Reports and CSV export

*15 December 2026*

```text
Build the Dashboard and Reports pages.
Dashboard should show summary cards: Total Requests, Pending Approvals,
Approved This Month, Total Spend, Low-Stock Items, Contracts Expiring Soon.

Reports page should show charts:
- Spending by vendor (bar chart)
- Requests by status (pie chart)
- Monthly spending trend (line chart)
- Requests by priority

Add a button to export purchase requests and inventory as CSV files.
```

## 8. AI Insights with Gemini

*15 December 2026*

```text
Add an "AI Insights" feature.
- In Settings, add a field where I can paste my Gemini API key
  (save it only in my browser, never inside the code).
- Use the Gemini 3.5 Flash Lite model.
- On the Reports page, add a "Generate AI Insights" button that sends a
  summary of the requests, vendors and inventory data to Gemini and shows:
  1. Key spending observations
  2. Vendors that need attention
  3. Items likely to run out soon
  4. 3 suggestions to reduce cost or delays
```

## 9. Prepare for Netlify

*15 December 2026*

```text
I want to deploy this app on Netlify. Please prepare it for deployment:
build the production version and tell me exactly which folder
I need to upload to Netlify.
```

## 10. Fix the Netlify deployment

*16 December 2026* · Sent with a screenshot of the live site showing only a large black hexagon.

```text
“My app shows this error after deploying on Netlify, please fix it.” Then rebuild and upload again.
```

## 11. Set up the GitHub CLI

*29 December 2026*

```text
I want you to set up the GitHub CLI here.
```

## 12. Confirm GitHub sign-in

*29 December 2026*

```text
Yes, signed in
```

## 13. Create the GitHub repository

*29 December 2026*

```text
I have done my project in the same folder. And I want you to create a GitHub repo. And put all the codes. And later I will submit GitHub link.
```

## 14. Continue after a pause

*29 December 2026*

```text
continue4
```

## 15. Make the repository public

*29 December 2026*

```text
Yes, make it public
```

## 16. Add this prompts file

*29 December 2026*

```text
In the assignment instructions, it was also mentioned that you have to keep all the prompts in prompts.md files and save that files in the repo.
```

## 17. Ask for the deploy link

*29 December 2026*

```text
give me the deploy link
```

## 18. Fix a login error

*29 December 2026* · Email and password removed because this repository is public.

```text
i want to log in with this info

Email: [removed]

Password: [removed]

to opsDesk it gives me an error
```

## 19. Create a manager account

*29 December 2026*

```text
create an account for mnager and share the credinatol
```

## 20. Push the demo account

*29 December 2026*

```text
Yes, push it
```

## 21. Deploy with the Netlify CLI

*29 December 2026*

```text
you do it using netlify cli
```

## 22. Fix a Netlify CLI error

*29 December 2026* · Windows username removed.

```text
& : The term 'C:\Users\[removed]\AppData\Roaming\npm\netlify.cmd' is not recognized as the name of a 
cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was 
included, verify that the path is correct and try again.
At line:1 char:3
+ & "$env:APPDATA\npm\netlify.cmd" login
+   ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : ObjectNotFound: (C:\Users\[removed]\...npm\netlify.cmd:String) [], Command 
   NotFoundException
    + FullyQualifiedErrorId : CommandNotFoundException
```

## 23. Create a demo employee account

*29 December 2026*

```text
create an account for a employee and share the credential
```

## 24. Report the employee login error

*30 December 2026*

```text
still can log in as an employee

Email
employee@opsdesk.example
No account found with this email. Check the spelling or sign up.

Password
OpsDesk-Employee-2026
```

## 25. Share the login details

*30 December 2026*

```text
share the credential
```

## 26. Deploy the employee account

*30 December 2026*

```text
deploy it to your live Netlify site?
```

## 27. Push the employee account

*30 December 2026*

```text
Yes, push it
```

## 28. Comments, Print / PDF and global search

*30 December 2026*

```text
add these features Comments on purchase requests (manager and employee can chat) and  Print / Download as PDF for an approved purchase request and  Global search bar that searches across requests, vendors and inventory on both dashboards for manager and employee dashborads
```

## 29. Publish the new features

*30 December 2026*

```text
Yes, publish both
```

## 30. Famous companies as vendors

*30 December 2026*

```text
add most of the famous companies worldwide on the vendor section to select on both dashboards for manager and employee
```

## 31. Publish the famous companies feature

*30 December 2026*

```text
Yes, publish both
```

## 32. Ask how to print or download a PDF

*30 December 2026*

```text
how can I print or download as PDF for an approved purchase request on both dashboards manger and employee
```

## 33. Remove approval status from the employee dashboard

*30 December 2026*

```text
remove status section for approve and reject from employee dashboard just keep it for manager dashboard
```

## 34. Publish the dashboard change

*30 December 2026*

```text
Yes, publish both
```

## 35. Remove approve and reject from the employee dashboard

*30 December 2026*

```text
remove the approve and reject option from employee dashbord
```

## 36. Ask for global search on both dashboards

*30 December 2026*

```text
add  this feature Global search bar that searches across requests, vendors and inventory on both dashboard manager and employee
```

## 37. Make the search bar bigger

*30 December 2026*

```text
Yes, make it bigger
```

## 38. Publish the bigger search bar

*30 December 2026*

```text
Yes, publish both
```
