import localFont from "next/font/local";

// Self-hosted fonts (no Google Fonts request at build or run time).
//
// Padauk is the primary Myanmar typeface. It ships static weights only
// (400 and 700) and is split into `myanmar` and `latin` subsets; we load
// exactly those four files so the page stays light. Inter (Latin) and
// Noto Sans Myanmar (Myanmar fallback) are variable fonts and are loaded as
// a single subset file each, matching the previous next/font/google setup.
//
// `next/font/local` is used instead of the Fontsource CSS imports because it
// bundles and preloads the woff2 files as static assets, exposes a CSS
// variable for the font stack, and never contacts a font CDN at runtime.

export const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const notoSansMyanmar = localFont({
  src: "../../node_modules/@fontsource-variable/noto-sans-myanmar/files/noto-sans-myanmar-myanmar-wght-normal.woff2",
  variable: "--font-noto-sans-myanmar",
  weight: "100 900",
  display: "swap",
});

export const padauk = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/padauk/files/padauk-myanmar-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/padauk/files/padauk-myanmar-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/padauk/files/padauk-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/padauk/files/padauk-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-padauk",
  display: "swap",
  // Arial has no Myanmar glyphs, so a metric-adjusted fallback is not useful
  // here; the system Myanmar fallback is used while Padauk loads.
  adjustFontFallback: false,
});