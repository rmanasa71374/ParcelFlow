# ParcelFlow – Package Delivery Management System (PS29)

A clean, modern, light-themed SaaS web application for package delivery management built with **HTML5**, **CSS3**, **Vanilla JavaScript**, and custom array-free data structures prepared for **LocalStorage** persistence.

## Project Structure

```text
ParcelFlow/
├── index.html          # Semantic HTML5 layout for all 6 dashboard sections
├── style.css           # Premium light-theme SaaS stylesheet & responsive rules
├── script.js           # Modular navigation, live date, and store-backed metrics
├── dataStructures.js   # Custom LinkedList, HashMap, and DispatchQueue classes
└── README.md           # Project documentation
```

## Step 1 Scope

- **Complete Light-Theme UI**: Built strictly with the `#F8F8F4` / `#FFFFFF` / `#A8BFAE` / `#DDE9DF` / `#526B58` / `#292D29` palette.
- **Six Working Navigation Sections**:
  1. **Dashboard**: Welcome header, live current date, 4 store-backed statistic cards (`Total Packages`, `Pending Deliveries`, `In Transit`, `Completed Deliveries`), Quick Actions, Recent Packages table, and Delivery Status Overview.
  2. **Register Package**: Two-column intake form (Sender, Recipient, Package Specifications) and architecture summary panel.
  3. **All Packages**: Search bar, status filter pills, and package manifest table with empty state.
  4. **Delivery Personnel**: Courier management header and empty-state roster.
  5. **Track Package**: Tracking ID lookup form and 4-stage delivery milestone timeline.
  6. **Delivery Reports**: Operational analytics cards prepared for live metrics.
- **Custom Data Structures (No Normal Arrays for Package Storage)**:
  - `PackageLinkedList` & `PackageNode` for sequential package storage.
  - `PackageHashMap` & `HashBucketNode` for $O(1)$ average-case tracking ID lookup.
  - `DispatchQueue` for FIFO dispatch queuing.
  - `ParcelFlowStore` coordinating the structures and LocalStorage hydration.

## Running Locally

Open `index.html` directly in any modern browser, or serve the folder with any static HTTP server:

```bash
python -m http.server 8080
```

Then visit `http://localhost:8080`.
