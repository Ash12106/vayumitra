import "./globals.css";

export const metadata = {
  title: "VayuMitra · Air Quality Intelligence",
  description: "Current pollutant measurements and a clearly labelled historical air quality study.",
};
export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
