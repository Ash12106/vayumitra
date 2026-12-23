import Link from "next/link";

export default function AccountPage() {
  return <>
    <section className="page-heading"><p className="eyebrow">YOUR WORKSPACE</p><h1>Account overview</h1><p className="intro-copy">Manage your workspace entry points and explore VayuCredits.</p></section>
    <div className="account-overview">
      <section className="surface account-profile">
        <div className="account-avatar" aria-hidden="true">VM</div>
        <div><p className="eyebrow">PROFILE</p><h2>Guest workspace</h2><p>No account is connected.</p></div>
        <div className="account-actions"><Link className="account-primary" href="/account/sign-in">Sign in</Link><Link className="account-secondary" href="/account/sign-up">Sign up</Link></div>
      </section>
      <section className="surface account-shortcut">
        <p className="eyebrow">CREDITS</p><h2>VayuCredits wallet</h2>
        <p>View the current browser wallet and available earning tasks.</p>
        <Link className="account-secondary" href="/credits">Open credits dashboard</Link>
      </section>
      <section className="surface account-shortcut">
        <p className="eyebrow">REWARDS</p><h2>Redeem store</h2>
        <p>Browse the prototype reward catalog and issued vouchers.</p>
        <Link className="account-secondary" href="/redeem">Open redeem store</Link>
      </section>
    </div>
  </>;
}
