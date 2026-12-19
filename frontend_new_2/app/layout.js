import "./globals.css";

export const metadata = {
  title: "Dharaneesh20 — Home Lab Workstation",
  description: "Self-hosted developer portfolio and homelab infrastructure, built with Next.js.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
