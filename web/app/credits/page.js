"use client";

import { useCallback, useEffect, useState } from "react";
import LiveAirQuality from "../../components/LiveAirQuality";
import { aqiCategory, formatValue } from "../../lib/openMeteoAir";
import { backendRequest } from "../../lib/backendApi";

const WALLET_KEY = "vayumitra-credit-wallet-v1";

export default function CreditsPage() {
  const [walletId, setWalletId] = useState("");
  const [wallet, setWallet] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [walletStatus, setWalletStatus] = useState("loading");
  const [walletError, setWalletError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [liveContext, setLiveContext] = useState({ status: "idle", data: null });
  const onReadingChange = useCallback(context => setLiveContext(context), []);

  const reload = useCallback(async id => {
    setWalletStatus("loading");
    try {
      const [nextWallet, nextCatalog] = await Promise.all([
        backendRequest(`/credits/${encodeURIComponent(id)}`),
        backendRequest("/credits/catalog"),
      ]);
      setWallet(nextWallet);
      setCatalog(nextCatalog);
      setWalletStatus("ready");
      setWalletError("");
    } catch (error) {
      setWalletStatus("unavailable");
      setWalletError(error.message);
    }
  }, []);

  useEffect(() => {
    try {
      const savedId = window.localStorage.getItem(WALLET_KEY);
      const id = savedId || window.crypto.randomUUID();
      if (!savedId) window.localStorage.setItem(WALLET_KEY, id);
      setWalletId(id);
      reload(id);
    } catch {
      setWalletStatus("unavailable");
      setWalletError("Browser storage is unavailable, so this prototype wallet cannot be identified.");
    }
  }, [reload]);

  const current = liveContext.data?.current;
  const category = aqiCategory(current?.us_aqi);
  const canClaim = walletStatus === "ready" && liveContext.status === "ready" && category !== "Unavailable" && category !== "Beyond displayed US AQI scale" && wallet?.claimed_today < wallet?.daily_task_cap;

  async function claimTask(taskId) {
    if (!canClaim) return;
    setBusy(taskId);
    setMessage("");
    try {
      await backendRequest("/credits/tasks", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_id: walletId, task_id: taskId, latitude: liveContext.place.latitude, longitude: liveContext.place.longitude }),
      });
      setMessage("Task recorded. Prototype credits were added to this wallet.");
      await reload(walletId);
    } catch (error) {
      setMessage(error.message);
      await reload(walletId);
    } finally { setBusy(""); }
  }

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
    } catch (error) {
      setMessage(error.message);
    } finally { setBusy(""); }
  }

  return <>
    <section className="page-heading"><p className="eyebrow">PROTOTYPE REWARDS · LOCAL JSON WALLET</p><h1>VayuCredits</h1><p className="intro-copy">Record clean-air actions and explore simulated rewards. Credits and voucher codes are prototype data, not audited carbon offsets or merchant offers.</p></section>
    <div className="credits-grid">
      <section className="surface wallet-card"><div className="card-heading"><div><p className="eyebrow">YOUR WALLET</p><h2>VayuCredits balance</h2></div><span className="card-index">LOCAL PROTOTYPE</span></div>
        {walletStatus === "loading" && <p role="status">Loading wallet…</p>}
        {walletStatus === "unavailable" && <p className="aqi-error" role="alert">Wallet service unavailable: {walletError}</p>}
        {walletStatus === "ready" && <><strong className="wallet-balance">{wallet.balance.toLocaleString()}</strong><span className="wallet-balance-label">Prototype credits</span><div className="wallet-progress"><span>Daily task cap</span><strong>{wallet.claimed_today} / {wallet.daily_task_cap}</strong></div><p className="wallet-note">Wallet ID is saved in this browser. The JSON service file is local prototype storage and can reset when the API host is redeployed.</p></>}
        {message && <p role="status" className="credit-message">{message}</p>}
      </section>
      <section className="surface earn-card"><p className="eyebrow">EARNING RULE</p><h2>Multiplier from current live US AQI</h2>
        {liveContext.status === "ready" && <div className="earning-context"><strong>{formatValue(current?.us_aqi, 0)} · {category}</strong><span>{category === "Good" || category === "Moderate" ? "1.0×" : category === "Unavailable" ? "Multiplier unavailable" : "2.0×"} current-air multiplier</span></div>}
        {liveContext.status !== "ready" && <p className="card-description">Select a location below to load a verified current US AQI category before earning.</p>}
        <p className="card-description">Each task is worth 10 base credits. A compatible live anomaly result adds 0.5×; no live-compatible anomaly flag is available, so this bonus is not applied.</p>
        <div className="task-list">{catalog?.tasks?.map(task => <div className="credit-task" key={task.id}><span>{task.title}</span><button type="button" disabled={!canClaim || Boolean(busy) || wallet?.claimed_task_ids?.includes(task.id)} onClick={() => claimTask(task.id)}>{busy === task.id ? "Saving…" : wallet?.claimed_task_ids?.includes(task.id) ? "Claimed today" : canClaim ? "Complete task" : "Live AQI required"}</button></div>)}</div>
      </section>
    </div>

    <section className="credits-live-context"><div className="section-heading"><div><p className="eyebrow">LIVE MULTIPLIER SOURCE</p><h2>Choose a current reading</h2></div><span className="section-aside">Fetched from Open-Meteo · not historical ML output</span></div><LiveAirQuality onReadingChange={onReadingChange} /></section>
    <section className="section-block"><div className="section-heading"><div><p className="eyebrow">SIMULATED INCENTIVES</p><h2>Redeem store</h2></div><span className="section-aside">Prototype credit prices · no real merchant integrations</span></div>
      <div className="reward-grid">{catalog?.rewards?.map(reward => <article className="surface reward-card" key={reward.id}><span>{reward.type}</span><h3>{reward.title}</h3><strong>{reward.cost} credits</strong><button type="button" disabled={walletStatus !== "ready" || Boolean(busy) || wallet.balance < reward.cost} onClick={() => redeem(reward.id)}>{busy === reward.id ? "Issuing…" : wallet?.balance >= reward.cost ? "Issue mock voucher" : "Insufficient credits"}</button></article>)}</div>
    </section>
    {wallet?.vouchers?.length > 0 && <section className="section-block"><div className="section-heading"><div><p className="eyebrow">LOCAL LEDGER</p><h2>Issued prototype vouchers</h2></div></div><div className="voucher-list">{wallet.vouchers.slice(0, 8).map(voucher => <article key={voucher.code}><strong>{voucher.title}</strong><span>{voucher.code} · {voucher.credits_spent} credits · simulated voucher</span></article>)}</div></section>}
    <footer className="page-footer"><span>VAYUCREDITS · NON-COMMERCIAL PROTOTYPE</span><span>Rewards are not audited offsets, redeemable coupons, or financial value.</span></footer>
  </>;
}
