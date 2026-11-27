# U-KNOW CART — Frontend

Pakistan's multi-vendor online marketplace built with **Angular 22** and **Tailwind CSS 4**.

## Tech Stack

- Angular 22 (Standalone Components)
- Tailwind CSS 4 + PostCSS
- Socket.IO Client (real-time notifications)
- Motion (animations)
- Canvas Confetti (celebration effects)

## Setup

```bash
npm install
```

## Development

```bash
npm run dev
```

Runs on `https://127.0.0.1:3000` with API proxy to backend at `http://127.0.0.1:4100`.

## Production Build

```bash
npm run build
```

Output goes to `dist/` — minified, tree-shaken, no source maps.

## Project Structure

```
src/
├── app/
│   ├── components/      # UI components (admin + storefront)
│   ├── guards/          # Route guards
│   ├── interceptors/    # HTTP interceptors
│   ├── models/          # TypeScript interfaces
│   ├── services/        # API and state services
│   └── utils/           # Helper utilities
├── index.html
├── main.ts
└── styles.css
public/                  # Static assets (logos, icons, manifest)
```
