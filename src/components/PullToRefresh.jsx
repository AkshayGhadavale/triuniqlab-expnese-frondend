import React, { useEffect, useRef, useState } from 'react';

const THRESHOLD = 64;
const MAX = 96;

// Pull down from the top of the page (touch screens) to reload the data on the current page.
export default function PullToRefresh({ onRefresh, disabled, children }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const s = useRef({ y: null, x: 0, pull: 0, busy: false, disabled: false, onRefresh });
  s.current.disabled = disabled;
  s.current.onRefresh = onRefresh;

  useEffect(() => {
    const st = s.current;
    const reset = () => { st.y = null; st.pull = 0; setPull(0); setDragging(false); };

    const start = (e) => {
      if (st.disabled || st.busy || window.scrollY > 0 || e.touches.length !== 1) { st.y = null; return; }
      st.y = e.touches[0].clientY;
      st.x = e.touches[0].clientX;
    };
    const move = (e) => {
      if (st.y === null) return;
      const dy = e.touches[0].clientY - st.y;
      const dx = Math.abs(e.touches[0].clientX - st.x);
      if (dy <= 0) { if (st.pull) { st.pull = 0; setPull(0); } return; }   // scrolling up: leave alone
      if (dx > dy || window.scrollY > 0) { reset(); return; }               // sideways swipe / page moved
      if (e.cancelable) e.preventDefault();
      st.pull = Math.min(dy * 0.5, MAX);
      setDragging(true);
      setPull(st.pull);
    };
    const end = async () => {
      if (st.y === null) return;
      const go = st.pull >= THRESHOLD;
      st.y = null;
      setDragging(false);
      if (!go) { st.pull = 0; setPull(0); return; }
      st.busy = true;
      setBusy(true);
      setPull(52);
      try { await st.onRefresh(); } finally { st.busy = false; st.pull = 0; setBusy(false); setPull(0); }
    };

    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', reset);
    return () => {
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', reset);
    };
  }, []);

  return (
    <div
      className="ptr-wrap"
      style={{
        transform: pull ? `translateY(${pull}px)` : undefined,
        transition: dragging ? 'none' : 'transform .2s ease',
      }}
    >
      <div className="ptr" style={{ opacity: busy ? 1 : Math.min(pull / THRESHOLD, 1) }}>
        {busy ? 'Refreshing...' : pull >= THRESHOLD ? 'Release to refresh' : 'Pull down to refresh'}
      </div>
      {children}
    </div>
  );
}
