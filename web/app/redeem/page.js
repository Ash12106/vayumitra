"use client";

import Link from "next/link";
import { useState } from "react";
import { useCreditsWallet } from "../../components/useCreditsWallet";
import { backendRequest } from "../../lib/backendApi";

export default function RedeemPage() {
  const { walletId, wallet, catalog, status, error, reload } = useCreditsWallet();
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const groups = [...new Set(catalog?.rewards?.map(reward => reward.type) || [])];

  async function redeem(rewardId) {
    setBusy(rewardId);
    setMessage("");
    try {
      const result = await backendRequest("/credits/redeem", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_id: walletId, reward_id: rewardId }),
      });
      setMessage(`Prototype voucher issued: ${result.voucher.code}. This code is simulated and cannot be redeemed with a merchant.`);
      await reload(walletId);
    } catch (reason) {
      setMessage(reason.message);
    } finally { setBusy(""); }
  }

  return <>
    <section className="page-heading"><p className="eyebrow">SIMULATED INCENTIVES</p><h1>Redeem store</h1><p className="intro-copy">Browse prototype sustainability rewards and issue simulated vouchers using your VayuCredits.</p></section>
    <section className="surface credits-store-link"><div><p className="eyebrow">YOUR WALLET</p><h2>{status === "ready" ? `${wallet.balance.toLocaleString()} credits available` : status === "loading" ? "Loading balance…" : "Wallet unavailable"}</h2>{status === "unavailable" && <p className="aqi-error" role="alert">{error}</p>}</div><Link className="store-link-button" href="/credits">Earn credits</Link></section>
    {message && <p role="status" className="credit-message">{message}</p>}
    {groups.map(group => <section className="section-block" key={group}><div className="section-heading"><div><p className="eyebrow">PROTOTYPE CATALOG</p><h2>{group}</h2></div></div>
      <div className="reward-grid">{catalog.rewards.filter(reward => reward.type === group).map(reward => <article className="surface reward-card" key={reward.id}><span>{reward.type}</span><h3>{reward.title}</h3><strong>{reward.cost} credits</strong><button type="button" disabled={status !== "ready" || Boolean(busy) || wallet.balance < reward.cost} onClick={() => redeem(reward.id)}>{busy === reward.id ? "Issuing…" : wallet?.balance >= reward.cost ? "Issue mock voucher" : "Insufficient credits"}</button></article>)}</div>
    </section>)}
    {wallet?.vouchers?.length > 0 && <section className="section-block"><div className="section-heading"><div><p className="eyebrow">LOCAL LEDGER</p><h2>Issued prototype vouchers</h2></div></div><div className="voucher-list">{wallet.vouchers.map(voucher => <article key={voucher.code}><strong>{voucher.title}</strong><span>{voucher.code} · {voucher.credits_spent} credits · simulated voucher</span></article>)}</div></section>}
    <footer className="page-footer"><span>VAYUCREDITS · PROTOTYPE STORE</span><span>Rewards have no merchant value and are not audited carbon offsets.</span></footer>
  </>;
}
