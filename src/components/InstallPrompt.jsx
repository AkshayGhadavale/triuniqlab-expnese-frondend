import React, { useEffect, useState } from 'react';

const KEY = 'tul_install_dismissed';
const readDismissed = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const writeDismissed = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ } };

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// Shows an "Install app" bar: a real install button on Android / Chrome, and the
// "Share > Add to Home Screen" steps on iPhone / iPad (Apple has no install button).
export default function InstallPrompt() {
  const [evt, setEvt] = useState(null);
  const [hidden, setHidden] = useState(readDismissed);

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setEvt(e); };
    const onInstalled = () => { setEvt(null); setHidden(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (hidden || isStandalone()) return null;
  const ios = isIos();
  if (!evt && !ios) return null;

  const dismiss = () => { writeDismissed(); setHidden(true); };
  async function install() {
    evt.prompt();
    await evt.userChoice.catch(() => {});
    setEvt(null);
  }

  return (
    <div className="install-bar">
      <span>
        {evt
          ? 'Install Tri Unique Labs on your phone for quick access.'
          : 'To install: tap the Share button, then "Add to Home Screen".'}
      </span>
      <span className="install-actions">
        {evt && <button className="btn small" onClick={install}>Install app</button>}
        <button className="btn small ghost" onClick={dismiss}>Not now</button>
      </span>
    </div>
  );
}
