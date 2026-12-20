import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/fraunces/index.css";
import "@fontsource-variable/fraunces/wght-italic.css";
import "./style.css";
import "../library.css";
export const metadata = {
  title: "Nurtora • Growing together",
  description: "Daily care, activities and family routines in one place.",
  manifest: "/app.webmanifest",
  icons: { icon: "/mark.svg", apple: "/icon-192.png" },
};
export const viewport = {
  themeColor: "#f9f9f5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import "../care.css";
import "../health.css";
