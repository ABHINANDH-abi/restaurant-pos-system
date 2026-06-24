# Persian Darbar POS: App Architecture & Presentation Walkthrough

This presentation guide details the technical implementation and design decisions behind the Persian Darbar POS and Billing System.

---

## 1. POS System Overview & Tech Stack

The POS is built as a lightweight, low-latency, multi-tenant billing system suitable for local networks and remote access.

### Core Stack
- **Frontend**: React (Vite) + Tailwind CSS + Lucide Icons.
- **Backend**: Node.js + Express.
- **Database Layer**: Prisma ORM with PostgreSQL.
- **State Management**: React state synced with a PostgreSQL instance.
- **Hardware Integration**: Window printing subsystem targeted at standard `80mm` and `58mm` Thermal Receipt/KOT Printers.

---

## 2. Multi-Store SaaS Partition & Context Isolation

The application functions as a multi-outlet SaaS service running on a single centralized database schema. Data separation is enforced through header interception.

```mermaid
graph TD
    Client[React Client] -- "x-store-name header" --> Server[Express Server]
    Server -- "req.storeName middleware" --> Database[(PostgreSQL db)]
    Database -- "Where store_name = req.storeName" --> Server
    Server --> Client
```

### Key Components

1. **Header Interceptor (`client/src/api.js`)**:
   An Axios request interceptor pulls the active outlet selection from `localStorage` (`pd_store`) and injects it as `x-store-name` on every API dispatch.
   
2. **Context Binding (`server/server.js`)**:
   Global Express middleware captures the `x-store-name` header and binds it as a property on the incoming request (`req.storeName`). If empty, it defaults to the main branch (`Persian Darbar - Kochi (HQ)`).

3. **Backend Partition Filters (`server/routes/`)**:
   All Prisma query contexts (`orders`, `products`, `dashboard`) restrict data scopes using the `store_name: req.storeName` boundary:
   - **Menu / Products**: Fetches active branch products or global seeded items.
   - **Active Shifts & EOD Reports**: Resets, EOD shifts, and financial metrics are calculated independently per store.
   - **Archive Snapshots**: Dynamics-splits active orders on close, appending a store-filtered snapshot to archived day tables.

---

## 3. Interactive Seating Floor Map (AC vs General Room)

To streamline waitstaff efficiency, the dashboard supports toggling between a list-grid view and an **Interactive Floor Plan**.

### Architectural Layouts
- **❄️ AC Prestige Lounge**:
  Features a distinct glassmorphic panel representing VIP Premium Rooms, a bartender station, waiter buffer area, and entrance doors. Includes 12 tables mapped in circular and squared seating nodes.
- **🍽️ General Dining Hall (Non-AC)**:
  Includes family booth alignments, center table aisles, cashier counters, and the kitchen prep pass hatch.

### Real-Time Color Coding
Tables transition dynamically using state queries:
- **Green (Vacant)**: No pending orders. Clicking redirects waitstaff to place a new Dine-In order.
- **Orange (Engaged)**: Food order sent to kitchen and currently preparing. Clicking opens the inspector side-panel to edit quantities or merge order sheets.
- **Blue (Printed Bill)**: Guest receipt printed, awaiting cash/UPI settlement.

---

## 4. Kitchen Order Ticket (KOT) Kitchen Printer Integration

When waitstaff click **"Send to Kitchen"**, a physical print instruction is triggered on the kitchen's thermal receipt printer.

```
+------------------------------------------+
|  *** KITCHEN ORDER TICKET (KOT) ***      |
|                                          |
|  KOT No: #1042           Date: 20/06/2026|
|  Time: 11:32 AM          Server: Waiter A|
|  --------------------------------------- |
|  Type: Dine In           Table: AC-3     |
|  ======================================= |
|  1 X Chicken Mandhi / Half               |
|  2 X Alfahm Chicken / Qtr                |
|  3 X Fresh Lime Juice / 500ml            |
|  ======================================= |
|  *** INSTRUCTIONS ***                    |
|  - EXTRA GRAVY, EXTRA MAYO               |
|  --------------------------------------- |
|         *** End of KOT Ticket ***        |
+------------------------------------------+
```

### Implementation Highlights
- **Conditional Thermal Slips**: If the order status is `"pending"`, the thermal engine loads the KOT slip template (waiter name, table ID, and portion sizes formatted as `[Qty] X [Product Name] / [Size]`). If `"completed"`, it loads the guest receipt.
- **Reliable Web-to-Print Engine**: CSS media query overrides (`@media print`) isolate target elements using class configurations, setting print widths exactly to `80mm` and styling fonts specifically for thermal print readability.

---

## 5. Advanced Sales Analytics & Graphs

All analytics reporting widgets are generated entirely using lightweight, responsive, vector-based SVG paths:

1. **Daily Revenue Trend Line Chart**:
   Coordinates are computed dynamically:
   \[
   x = padding\_left + \left(i \times \frac{chart\_width}{N-1}\right)
   \]
   \[
   y = padding\_top + chart\_height - \left(\frac{sales_i}{max\_sales} \times chart\_height\right)
   \]
   Includes grid lines, data dots, gradient fills underneath, and custom HTML hover tooltips.

2. **Payment Method Share Donut Chart**:
   Calculated dynamically using vector arc strokes:
   - Circumference is \(2\pi r \approx 219.9\).
   - Segments for Cash, UPI, and Card are mapped relative to percentage ratios.

3. **Peak Business Rush Heatmap**:
   Charts hourly order frequencies into five segments: Morning, Lunch, Afternoon, Dinner, and Late Night. Color scales dynamically transition from cool cyan (low) to hot red (peak periods).
