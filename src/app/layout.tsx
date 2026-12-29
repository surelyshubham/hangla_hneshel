import type { Metadata } from "next";
import "./globals.css";
import "./experience.css";
import "./popups.css";
import "./editorial.css";

export const metadata: Metadata = {
  title: "হ্যাংলা হেঁশেল — রান্না, গল্প আর ঘরের স্বাদ",
  description: "বাংলার রান্না, সংস্কৃতি ও মানুষের গল্প নিয়ে ডিজিটাল ম্যাগাজিন।",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="bn"><body>{children}</body></html>;
}
