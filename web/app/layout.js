import "./globals.css";
import "leaflet/dist/leaflet.css";
import DashboardShell from "../components/DashboardShell";

export const metadata = {
  title: "VayuMitra · Air Quality Intelligence",
  description: "Current pollutant measurements and a clearly labelled historical air quality study.",
};
export default function RootLayout({ children }) {
  return <html lang="en"><body><DashboardShell>{children}</DashboardShell></body></html>;
}
