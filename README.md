# MedLedger Pharmacy

A pharmacy and chemist shop management system for medicine inventory, billing, purchases, expiry monitoring, and business reporting.

## Live deployment

**Production app:** https://medledger-pharmacy-jiquia.v2.appdeploy.ai/

The production application is hosted on AppDeploy. GitHub contains the project source and documentation. Changes pushed to this repository do not automatically deploy to AppDeploy; publish updates through the AppDeploy project.

## Main features

- Owner/Admin and Staff roles with role-based access
- Medicine inventory and batch tracking
- Camera-assisted medicine label scanning with review before saving
- GST point-of-sale billing
- Partial-strip/tablet sales
- Customer and supplier management
- Purchase and stock receiving
- Expiry alerts and expired-batch checks
- Profit and loss estimates and operating expense ledger
- Low-stock monitoring and reorder suggestions
- Barcode lookup with supported camera detection, handheld scanners, or manual entry
- Reports

## Tech stack

React, TypeScript, Vite, Tailwind CSS, and the AppDeploy backend/hosting platform.

## Run locally

Install Node.js, then run:

```bash
npm install
npm run dev
```

Build and preview:

```bash
npm run build
npm run preview
```

## Deployment

The current production environment is managed in AppDeploy:

1. Open the MedLedger Pharmacy project in AppDeploy.
2. Apply and verify source changes.
3. Run the build and QA checks.
4. Deploy the approved version.
5. Confirm the live application at the production URL above.

Do not commit API keys, passwords, access tokens, or private environment secrets.

## Important notes

- Reorder suggestions prepare a purchase; they do not automatically send supplier orders.
- Profit/loss values are estimates based on recorded sales and purchase prices. Confirm accounting and tax treatment with an accountant.
- Camera barcode scanning depends on browser support; a compatible USB/Bluetooth scanner or manual entry is an alternative.
