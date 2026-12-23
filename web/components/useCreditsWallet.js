"use client";

import { useCallback, useEffect, useState } from "react";
import { backendRequest } from "../lib/backendApi";

const WALLET_KEY = "vayumitra-credit-wallet-v1";

export function useCreditsWallet() {
  const [walletId, setWalletId] = useState("");
  const [wallet, setWallet] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const reload = useCallback(async id => {
    setStatus("loading");
    try {
      const [nextWallet, nextCatalog] = await Promise.all([
        backendRequest(`/credits/${encodeURIComponent(id)}`),
        backendRequest("/credits/catalog"),
      ]);
      setWallet(nextWallet);
      setCatalog(nextCatalog);
      setStatus("ready");
      setError("");
    } catch (reason) {
      setStatus("unavailable");
      setError(reason.message);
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
      setStatus("unavailable");
      setError("Browser storage is unavailable, so this prototype wallet cannot be identified.");
    }
  }, [reload]);

  return { walletId, wallet, catalog, status, error, reload };
}
