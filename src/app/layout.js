import localFont from "next/font/local";
import { Providers } from "@/components/providers";
import "./globals.css";

const aeonik = localFont({
  src: "./fonts/aeonik-regular.otf",
  variable: "--font-aeonik",
  display: "swap",
  weight: "400",
});

const manrope = localFont({
  src: "./fonts/manrope-regular.ttf",
  variable: "--font-manrope",
  display: "swap",
  weight: "400",
});

export const metadata = {
  title: {
    default: "Nexarrow Remit",
    template: "%s · Nexarrow Remit",
  },
  description: "Track INR → EUR → USDT → INR remittance arbitrage, TDS and LRS limits.",
};

// Applies the saved (or system) theme before first paint so there's no flash.
const themeScript = `(function(){try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${aeonik.variable} ${manrope.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
