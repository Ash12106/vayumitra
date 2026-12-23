import Link from "next/link";

function GoogleMark() {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4 6v5h6.5c3.8-3.5 6.1-8.6 6.1-14.7Z" />
    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.5-5c-1.8 1.2-4.1 1.9-7 1.9-5.3 0-9.9-3.6-11.5-8.5H5.8v5.2C9.2 39.4 16 44 24 44Z" />
    <path fill="#FBBC05" d="M12.5 27.5a12 12 0 0 1 0-7.1v-5.2H5.8a20 20 0 0 0 0 17.5l6.7-5.2Z" />
    <path fill="#EA4335" d="M24 11.9c3 0 5.6 1 7.7 3l5.8-5.8C34.1 5.9 29.5 4 24 4 16 4 9.2 8.6 5.8 15.2l6.7 5.2C14.1 15.5 18.7 11.9 24 11.9Z" />
  </svg>;
}

export default function AccountDesign({ mode }) {
  const signingUp = mode === "sign-up";
  return <section className="account-auth-layout">
    <div className="account-auth-intro">
      <img src="/vayumitra-logo.png" alt="VayuMitra" className="account-logo" />
      <p className="eyebrow">YOUR VAYUMITRA WORKSPACE</p>
      <h1>{signingUp ? "Create your account" : "Welcome back"}</h1>
      <p>Explore air quality insights, your credits and the redeem store from one workspace.</p>
      <Link className="account-back" href="/account">Back to account overview</Link>
    </div>
    <div className="surface account-auth-card">
      <div className="account-tabs" aria-label="Account page designs">
        <Link href="/account/sign-in" aria-current={!signingUp ? "page" : undefined}>Sign in</Link>
        <Link href="/account/sign-up" aria-current={signingUp ? "page" : undefined}>Sign up</Link>
      </div>
      <p className="account-preview-note">Design preview · account connection is not available yet.</p>
      <div className="account-fields">
        {signingUp && <div><span>Full name</span><div className="account-field-preview">Your name</div></div>}
        <div><span>Email address</span><div className="account-field-preview">you@example.com</div></div>
        <div><span>Password</span><div className="account-field-preview">Enter your password</div></div>
      </div>
      <button className="account-primary" disabled>{signingUp ? "Create account" : "Sign in"}</button>
      <div className="account-divider"><span>or</span></div>
      <button className="google-preview" disabled><GoogleMark /> Continue with Google</button>
      <p className="account-switch">{signingUp ? "Already have an account?" : "New to VayuMitra?"}{" "}
        <Link href={signingUp ? "/account/sign-in" : "/account/sign-up"}>{signingUp ? "Sign in" : "Sign up"}</Link>
      </p>
    </div>
  </section>;
}
