import { useEffect, useState } from "react";

export default function IntroSplash({ onDone }) {
  const [exiting, setExiting] = useState(false);

  const triggerExit = () => {
    if (exiting) return;
    setExiting(true);
    setTimeout(() => {
      onDone();
    }, 580);
  };

  useEffect(() => {
    const t = setTimeout(triggerExit, 3300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`intro-overlay ${exiting ? "exiting" : ""}`} role="dialog" aria-label="CAMPUSLOOP Welcome">
      <div className="intro-grid" />
      <div className="intro-orb" />

      <button type="button" className="intro-skip" onClick={triggerExit}>
        Skip Intro →
      </button>

      <div className="intro-stage">
        <div className="intro-emblem">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <circle
              className="intro-ring"
              cx="32"
              cy="32"
              r="26"
              stroke="#a3e635"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="110 26"
            />
            <path
              d="M21 29a11 11 0 0 1 18.8-7.8L43 18v10H33l4.2-4.2A6.5 6.5 0 0 0 26 29h-5zm22 6a11 11 0 0 1-18.8 7.8L21 46V36h10l-4.2 4.2A6.5 6.5 0 0 0 38 35h5z"
              fill="#a3e635"
            />
          </svg>
        </div>

        <h1 className="intro-title">CAMPUSLOOP</h1>
        <p className="intro-tagline">Your campus. Your resources. One intelligent loop.</p>

        <div className="intro-pills">
          <span className="intro-pill" style={{ animationDelay: "0.85s" }}>
            Demand-First LoopMatch
          </span>
          <span className="intro-pill" style={{ animationDelay: "1.05s" }}>
            Buy &amp; LoopRent
          </span>
          <span className="intro-pill" style={{ animationDelay: "1.25s" }}>
            Campus LoopConnect
          </span>
        </div>

        <div className="intro-bar-track">
          <div className="intro-bar-fill" />
        </div>
      </div>
    </div>
  );
}
