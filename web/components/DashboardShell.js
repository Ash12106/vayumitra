"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/", number: "01", label: "Live readings" },
  { href: "/models", number: "02", label: "Model details" },
  { href: "/explorer", number: "03", label: "CO explorer" },
  { href: "/eva", number: "04", label: "E.V.A" },
  { href: "/air-quality", number: "05", label: "Live AQI" },
  { href: "/heatmap", number: "06", label: "AQI map & trend" },
  { href: "/credits", number: "07", label: "VayuCredits" },
  { href: "/redeem", number: "08", label: "Redeem store" },
  { href: "/account", number: "09", label: "Account" },
];

export default function DashboardShell({ children }) {
  const pathname = usePathname();
  const current = navigation.find(item => item.href === pathname || (item.href !== "/" && pathname.startsWith(item.href + "/"))) || navigation[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="VayuMitra home">
          <picture>
            <source media="(max-width: 820px)" srcSet="/vayumitra-mark.png" />
            <img className="brand-logo" src="/vayumitra-logo.png" alt="" />
          </picture>
          <span className="brand-mobile-name" aria-hidden="true">VayuMitra</span>
        </Link>
        <p className="sidebar-kicker">AIR QUALITY WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(item => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} className={active ? "nav-active" : undefined} aria-current={active ? "page" : undefined}>
              <span>{item.number}</span>{item.label}
            </Link>;
          })}
        </nav>
        <div className="sidebar-note"><span className="note-rule" /><p>Live measurements and historical model results stay clearly separated.</p></div>
        <div className="sidebar-foot">VAYUMITRA<br />ENVIRONMENTAL ANALYSIS</div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb"><Link href="/">Dashboard</Link><span>/</span>{current.label}</div>
          <div className="topbar-meta"><span className="brand-dot" /> VAYUMITRA AIR QUALITY</div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
