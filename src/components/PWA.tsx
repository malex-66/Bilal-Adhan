"use client";

import { useEffect, useState } from "react";

/** Registers the offline service worker and surfaces an install prompt. */
export function PWA() {
  const [installEvt, setInstallEvt] = useState<{ prompt: () => void } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => setReady(true))
        .catch(() => setReady(false));
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as unknown as { prompt: () => void });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!installEvt) return null;
  return (
    <button
      type="button"
      onClick={() => {
        installEvt.prompt();
        setInstallEvt(null);
      }}
      className="fixed bottom-4 right-4 z-50 rounded-full border border-[rgb(var(--glow)/0.5)] bg-[var(--overlay)] px-4 py-2 text-[12.5px] font-semibold text-brass shadow-[0_18px_40px_-20px_rgb(var(--scrim)/0.9)] transition-transform hover:scale-[1.03]"
      title={ready ? "Offline cache ready" : "Install"}
    >
      ⤓ Install Mīqāt
    </button>
  );
}