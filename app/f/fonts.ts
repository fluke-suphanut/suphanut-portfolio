import { IBM_Plex_Sans_Thai, Lexend } from "next/font/google";

// F · Playground: Lexend for everything, IBM Plex Sans Thai for the Thai notes of the Design system view
// (prototype F2 loaded the same two families from Google Fonts at weights 300-800 and 400-600).
export const lexend = Lexend({ subsets: ["latin"], variable: "--font-lexend", display: "swap" });
export const plexThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"], weight: ["400", "500", "600"], variable: "--font-plex-thai", display: "swap", preload: false,
});
