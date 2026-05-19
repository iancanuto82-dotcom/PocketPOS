# PocketPOS

PocketPOS is a mobile-first point-of-sale app. The first milestone is the
product catalog: add, edit, delete, search, and track stock for products before
we build checkout.

## Current Features

- Product form with name, SKU, barcode, category, price, stock, and low-stock alert
- Camera barcode scanning from the product form, with manual barcode entry as fallback
- Editable catalog list with search by name, SKU, barcode, or category
- Checkout screen with searchable product tiles
- Checkout barcode scanner that adds matching products directly to the cart
- Cart with add, remove, quantity controls, and subtotal
- Cash payment panel with quick tender buttons, balance, and change calculation
- Low-stock indicators and inventory value summary
- Local browser persistence with `localStorage`
- Responsive layout for phone, tablet, and laptop screens

## Commands

```bash
npm install
npm run dev
npm run build
npm run lint
```

The dev server usually opens at `http://127.0.0.1:5173/`.
