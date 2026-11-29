import React, { useState, useMemo, useRef, useLayoutEffect } from "react";
import { motion } from "framer-motion";
import type { UserProfile, UserRole } from "../../core/auth/userAuthStore";
import { signInWithEmail, signUpWithEmail, signInWithGoogle } from "../../core/auth/userAuthStore";
import { CursorStarTrail } from "../common/CursorStarTrail";

export interface AuthPageProps {
  onBack: () => void;
  onSuccess: (user: UserProfile) => void;
  initialMode?: "login" | "signup";
}

function getPasswordStrength(pw: string): { score: number; label: string } {
  if (!pw) return { score: 0, label: "Enter password" };
  let score = 0;
  if (pw.length >= 4) score++;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ["Enter password", "Weak", "Fair", "Moderate", "Good", "Strong", "Maximum"];
  return { score, label: labels[score] ?? "Weak" };
}

export const AuthPage: React.FC<AuthPageProps> = ({
  onBack,
  onSuccess,
  initialMode = "login",
}) => {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loginPanelRef = useRef<HTMLDivElement>(null);
  const signupPanelRef = useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const activeEl = mode === "login" ? loginPanelRef.current : signupPanelRef.current;
    if (!activeEl) return;
    const update = () => setViewportHeight(activeEl.scrollHeight);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [mode, error, notice]);

  const strength = getPasswordStrength(password);

  const stars = useMemo(
    () =>
      Array.from({ length: 65 }, (_, i) => ({
        id: i,
        orange: i % 7 === 0,
        size: i % 4 === 0 ? 2.2 : 1.4,
        left: `${((i * 37.3) % 100).toFixed(2)}%`,
        top: `${((i * 53.7) % 100).toFixed(2)}%`,
        delay: `${((i * 0.41) % 5).toFixed(2)}s`,
        dur: `${(3 + (i % 4)).toFixed(2)}s`,
      })),
    []
  );

  const shootingStars = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        id: i,
        left: `${(8 + i * 15) % 70}%`,
        top: `${(6 + i * 11) % 55}%`,
        delay: `${(i * 2.5).toFixed(2)}s`,
        dur: `${(7.5 + (i % 3) * 1.8).toFixed(2)}s`,
      })),
    []
  );

  const switchMode = (next: "login" | "signup") => {
    setError(null);
    setNotice(null);
    setMode(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password.trim()) {
      setError("Please enter both email and password.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await signInWithEmail(email, password);
        if (res.error) {
          setError(res.error);
          return;
        }
        if (res.user) {
          onSuccess(res.user);
        }
      } else {
        if (!name.trim()) {
          setError("Please enter your full name.");
          return;
        }
        if (password.length < 8) {
          setError("Password must be at least 8 characters.");
          return;
        }
        const res = await signUpWithEmail({ name, email, password, role });
        if (res.error) {
          setError(res.error);
          return;
        }
        if (res.needsVerification) {
          setNotice("Check your email for the 8-digit verification link/code, then log in.");
          setMode("login");
          return;
        }
        if (res.user) {
          onSuccess(res.user);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setError(res.error);
      setSubmitting(false);
    }
  };

  return (
    <div className="orbit-auth-page">
      <CursorStarTrail />
      <style>{`
        .orbit-auth-page {
          min-height: 100vh;
          background-color: #000000;
          color: #f8fafc;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background-image:
            linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
          background-size: 64px 64px;
          display: flex;
          flex-direction: column;
          position: relative;
          overflow-x: clip;
        }
        .orbit-auth-page *, .orbit-auth-page *::before, .orbit-auth-page *::after { box-sizing: border-box; }
        .orbit-auth-page .starfield {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .orbit-auth-page .bg-star { position: absolute; border-radius: 1px; background: #ffffff; opacity: 0.25; }
        .orbit-auth-page .bg-star.orange { background: #fb923c; }
        .orbit-auth-page .shooting-star {
          position: absolute;
          width: 110px;
          height: 1.5px;
          background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.75) 70%, #fb923c);
          opacity: 0;
          transform: rotate(32deg);
          transform-origin: left center;
        }
        @media (prefers-reduced-motion: no-preference) {
          @keyframes oa-twinkle { 0%, 100% { opacity: 0.14; transform: scale(1); } 50% { opacity: 0.65; transform: scale(1.25); } }
          @keyframes oa-shoot { 0% { transform: translate3d(0,0,0) rotate(32deg); opacity: 0; } 6% { opacity: 0.9; } 28% { transform: translate3d(420px,260px,0) rotate(32deg); opacity: 0; } 100% { transform: translate3d(420px,260px,0) rotate(32deg); opacity: 0; } }
          @keyframes oa-trace { to { stroke-dashoffset: -48; } }
          @keyframes oa-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
          .orbit-auth-page .bg-star { animation: oa-twinkle 4s ease-in-out infinite; }
          .orbit-auth-page .shooting-star { animation: oa-shoot 9s cubic-bezier(0.2,0.6,0.4,1) infinite; }
          .orbit-auth-page .hex-trace-anim { stroke-dasharray: 8 8; animation: oa-trace 2.2s linear infinite; }
          .orbit-auth-page .hex-board-float { animation: oa-float 6s ease-in-out infinite; }
        }
        .orbit-auth-page .site-header {
          position: sticky;
          top: 0;
          z-index: 50;
          height: 60px;
          background: rgba(0, 0, 0, 0.86);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border-bottom: 1px solid rgba(255,255,255,0.09);
        }
        .orbit-auth-page .header-inner {
          max-width: 1160px;
          height: 100%;
          margin: 0 auto;
          padding: 0 28px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .orbit-auth-page .auth-shell {
          width: 100%;
          max-width: 1120px;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 460px);
          gap: 48px;
          align-items: start;
        }
        .orbit-auth-page .auth-showcase-col {
          padding-top: 32px;
        }
        .orbit-auth-page .auth-panels-viewport {
          position: relative;
          overflow: hidden;
          transition: height 380ms cubic-bezier(0.22, 1, 0.36, 1);
          will-change: height;
        }
        .orbit-auth-page .auth-panel {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          opacity: 0;
          pointer-events: none;
          transition: opacity 260ms ease, transform 380ms cubic-bezier(0.22, 1, 0.36, 1);
          will-change: opacity, transform;
        }
        .orbit-auth-page .auth-panel.is-login { transform: translate3d(-20px, 0, 0); }
        .orbit-auth-page .auth-panel.is-signup { transform: translate3d(20px, 0, 0); }
        .orbit-auth-page .auth-panel.is-active {
          opacity: 1;
          transform: translate3d(0, 0, 0);
          pointer-events: auto;
        }
        .orbit-auth-page .hex-schematic-box {
          position: relative;
          padding: 20px;
          background: linear-gradient(145deg, rgba(17,17,17,0.9), rgba(10,10,10,0.96));
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: 16px;
          display: grid;
          grid-template-columns: 180px minmax(0, 1fr);
          gap: 20px;
          align-items: center;
        }
        .orbit-auth-page .auth-card {
          background: linear-gradient(145deg, rgba(17,17,17,0.96), rgba(10,10,10,0.99));
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: 16px;
          padding: 28px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
        }
        @media (max-width: 960px) {
          .orbit-auth-page .auth-shell { grid-template-columns: 1fr; max-width: 480px; gap: 28px; }
          .orbit-auth-page .hex-schematic-box { grid-template-columns: 1fr; text-align: center; justify-items: center; }
        }
      `}</style>

      <div className="starfield" aria-hidden="true">
        {stars.map((s) => (
          <div
            key={s.id}
            className={s.orange ? "bg-star orange" : "bg-star"}
            style={{
              width: `${s.size}px`,
              height: `${s.size}px`,
              left: s.left,
              top: s.top,
              animationDelay: s.delay,
              animationDuration: s.dur,
            }}
          />
        ))}
        {shootingStars.map((sh) => (
          <div
            key={sh.id}
            className="shooting-star"
            style={{
              left: sh.left,
              top: sh.top,
              animationDelay: sh.delay,
              animationDuration: sh.dur,
            }}
          />
        ))}
      </div>

      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            onClick={onBack}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              background: "none",
              border: "none",
              padding: 0,
              color: "#f8fafc",
              fontWeight: 700,
              fontSize: "15px",
              letterSpacing: "0.08em",
              cursor: "pointer",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="currentColor" strokeWidth="1.7" fill="rgba(249,115,22,0.08)" />
              <circle cx="12" cy="12" r="3.2" stroke="#f97316" strokeWidth="1.6" />
              <circle cx="17" cy="8.5" r="1.4" fill="#f97316" />
            </svg>
            <span>ORBIT</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              height: "32px",
              padding: "0 12px",
              background: "#111111",
              border: "1px solid rgba(255,255,255,0.09)",
              borderRadius: "8px",
              color: "#94a3b8",
              fontSize: "12.5px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            &larr; Back to ORBIT
          </button>
        </div>
      </header>

      <main style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "52px 28px 56px" }}>
        <div className="auth-shell">
          {/* Left Column: Hexagonal Showcase (locked position) */}
          <section className="auth-showcase-col" style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontFamily: "monospace", fontSize: "11px", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: "#f97316" }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="currentColor" strokeWidth="2.2" />
              </svg>
              ASTRONICS CLOUD BENCH
            </span>

            <h1 style={{ margin: 0, fontSize: "clamp(2.1rem, 3.6vw, 3rem)", fontWeight: 700, lineHeight: 1.06, letterSpacing: "-0.03em", color: "#f8fafc" }}>
              Prototype in one tab.<br />
              <span style={{ color: "#f97316" }}>Sync your bench.</span>
            </h1>

            <p style={{ margin: 0, maxWidth: "46ch", color: "#94a3b8", fontSize: "14.5px", lineHeight: 1.65 }}>
              Save your 2D circuits, AVR C++ firmware, and 3D Astronics Alpha builds across devices, or publish verified starters to the community showcase.
            </p>

            <div className="hex-schematic-box">
              <svg className="hex-board-float" width="176" height="176" viewBox="0 0 180 180" fill="none" aria-hidden="true">
                <polygon points="90,12 158,51 158,129 90,168 22,129 22,51" fill="#080808" stroke="rgba(255,255,255,0.22)" strokeWidth="1.8" strokeLinejoin="round" />
                <polygon points="90,22 149,56 149,124 90,158 31,124 31,56" fill="none" stroke="rgba(249,115,22,0.22)" strokeWidth="1" strokeDasharray="4 4" />
                <path d="M50,65 L74,65 L82,76" stroke="#f97316" strokeWidth="1.6" className="hex-trace-anim" />
                <path d="M130,65 L106,65 L98,76" stroke="rgba(255,255,255,0.4)" strokeWidth="1.4" className="hex-trace-anim" />
                <path d="M50,115 L74,115 L82,104" stroke="rgba(255,255,255,0.4)" strokeWidth="1.4" className="hex-trace-anim" />
                <path d="M130,115 L106,115 L98,104" stroke="#f97316" strokeWidth="1.6" className="hex-trace-anim" />
                <polygon points="90,64 112,77 112,103 90,116 68,103 68,77" fill="#141414" stroke="#ffffff" strokeWidth="1.6" />
                <text x="90" y="93" fill="#ffffff" fontFamily="monospace" fontSize="9" fontWeight="600" textAnchor="middle">ALPHA</text>
                <circle cx="90" cy="22" r="3" fill="#f97316" />
                <circle cx="149" cy="56" r="2.5" fill="#94a3b8" />
                <circle cx="149" cy="124" r="3" fill="#f97316" />
                <circle cx="90" cy="158" r="2.5" fill="#94a3b8" />
                <circle cx="31" cy="124" r="2.5" fill="#94a3b8" />
                <circle cx="31" cy="56" r="3" fill="#f97316" />
              </svg>

              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
                {[
                  "Cloud sync for your last circuits, breadboard wiring, and custom sketches",
                  "Direct Web Serial STK500v1 flashing to physical Astronics Alpha boards",
                  "Local-first storage — your projects stay accessible even offline",
                ].map((txt) => (
                  <li key={txt} style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "13px", color: "#94a3b8", lineHeight: 1.45 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0, marginTop: "1px", color: "#f97316" }} aria-hidden="true">
                      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" stroke="currentColor" strokeWidth="2" fill="rgba(249,115,22,0.12)" />
                    </svg>
                    <span>{txt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Right Column: Auth Card */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="auth-card"
            aria-label="Account authentication"
          >
            <div
              role="tablist"
              aria-label="Authentication mode"
              style={{
                position: "relative",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "6px",
                padding: "4px",
                background: "#000000",
                border: "1px solid rgba(255,255,255,0.09)",
                borderRadius: "12px",
                marginBottom: "22px",
              }}
            >
              {(["login", "signup"] as const).map((tabKey) => {
                const active = mode === tabKey;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchMode(tabKey)}
                    style={{
                      position: "relative",
                      height: "36px",
                      border: "none",
                      background: "transparent",
                      color: active ? "#000000" : "#94a3b8",
                      fontSize: "13px",
                      fontWeight: 600,
                      borderRadius: "8px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "7px",
                      transition: "color 220ms ease",
                      zIndex: 1,
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="orbit-auth-page-tab-indicator"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: "#f97316",
                          borderRadius: "8px",
                          zIndex: -1,
                        }}
                      />
                    )}
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="currentColor" strokeWidth="2" />
                      {tabKey === "signup" && <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="2" />}
                    </svg>
                    {tabKey === "login" ? "Log in" : "Sign up"}
                  </button>
                );
              })}
            </div>

            <div
              className="auth-panels-viewport"
              style={{ height: viewportHeight !== undefined ? `${viewportHeight}px` : "auto" }}
            >
              {/* Panel 1: Log In */}
              <div
                ref={loginPanelRef}
                role="tabpanel"
                aria-hidden={mode !== "login"}
                className={`auth-panel is-login ${mode === "login" ? "is-active" : ""}`}
              >
                <h2 style={{ margin: "0 0 6px", fontSize: "1.35rem", fontWeight: 700, color: "#f8fafc" }}>
                  Welcome back
                </h2>
                <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#94a3b8" }}>
                  Sign in to access your saved ORBIT workspaces.
                </p>

                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Email address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      tabIndex={mode === "login" ? 0 : -1}
                      placeholder="engineer@astronics.io"
                      className="w-full h-10 px-3 rounded-lg bg-black border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Password
                    </label>
                    <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        tabIndex={mode === "login" ? 0 : -1}
                        placeholder="Enter your password"
                        className="w-full h-10 pl-3 pr-16 rounded-lg bg-black border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                      <button
                        type="button"
                        tabIndex={mode === "login" ? 0 : -1}
                        onClick={() => setShowPassword((v) => !v)}
                        style={{
                          position: "absolute",
                          right: "8px",
                          height: "26px",
                          padding: "0 8px",
                          background: "#111111",
                          border: "1px solid rgba(255,255,255,0.09)",
                          borderRadius: "6px",
                          color: "#94a3b8",
                          fontFamily: "monospace",
                          fontSize: "10.5px",
                          cursor: "pointer",
                        }}
                      >
                        {showPassword ? "HIDE" : "SHOW"}
                      </button>
                    </div>
                  </div>

                  {error && mode === "login" && (
                    <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                      {error}
                    </div>
                  )}

                  {notice && mode === "login" && (
                    <div className="p-2.5 rounded-lg bg-orange-950/50 border border-orange-500/40 text-xs text-orange-200">
                      {notice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    tabIndex={mode === "login" ? 0 : -1}
                    className="w-full h-10 mt-1 rounded-lg bg-white text-black font-semibold text-sm hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
                    style={{ boxShadow: "0 2px 6px rgba(0, 0, 0, 0.35)" }}
                  >
                    {submitting ? "Please wait…" : "Sign in to Studio →"}
                  </button>
                </form>
              </div>

              {/* Panel 2: Sign Up */}
              <div
                ref={signupPanelRef}
                role="tabpanel"
                aria-hidden={mode !== "signup"}
                className={`auth-panel is-signup ${mode === "signup" ? "is-active" : ""}`}
              >
                <h2 style={{ margin: "0 0 6px", fontSize: "1.35rem", fontWeight: 700, color: "#f8fafc" }}>
                  Create your account
                </h2>
                <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#94a3b8" }}>
                  Start wiring, simulating, and flashing Astronics Alpha boards.
                </p>

                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Full name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      tabIndex={mode === "signup" ? 0 : -1}
                      placeholder="Your name"
                      className="w-full h-10 px-3 rounded-lg bg-black border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Primary focus
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      tabIndex={mode === "signup" ? 0 : -1}
                      className="w-full h-10 px-3 rounded-lg bg-black border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500 transition-colors"
                    >
                      <option value="student">Student / Maker</option>
                      <option value="faculty">Faculty / Mentor</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Email address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      tabIndex={mode === "signup" ? 0 : -1}
                      placeholder="engineer@astronics.io"
                      className="w-full h-10 px-3 rounded-lg bg-black border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Password
                    </label>
                    <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        tabIndex={mode === "signup" ? 0 : -1}
                        placeholder="At least 8 characters"
                        className="w-full h-10 pl-3 pr-16 rounded-lg bg-black border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                      <button
                        type="button"
                        tabIndex={mode === "signup" ? 0 : -1}
                        onClick={() => setShowPassword((v) => !v)}
                        style={{
                          position: "absolute",
                          right: "8px",
                          height: "26px",
                          padding: "0 8px",
                          background: "#111111",
                          border: "1px solid rgba(255,255,255,0.09)",
                          borderRadius: "6px",
                          color: "#94a3b8",
                          fontFamily: "monospace",
                          fontSize: "10.5px",
                          cursor: "pointer",
                        }}
                      >
                        {showPassword ? "HIDE" : "SHOW"}
                      </button>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "8px" }}>
                      <div style={{ display: "inline-flex", gap: "5px", alignItems: "center" }} aria-hidden="true">
                        {Array.from({ length: 6 }, (_, i) => (
                          <svg
                            key={i}
                            width="12"
                            height="12"
                            viewBox="0 0 16 16"
                            style={{
                              color: i < strength.score ? "#f97316" : "rgba(255,255,255,0.14)",
                              transform: i < strength.score ? "scale(1.08)" : "scale(1)",
                              transition: "color 180ms ease, transform 180ms ease",
                            }}
                          >
                            <polygon points="8,1 14,4.5 14,11.5 8,15 2,11.5 2,4.5" fill="currentColor" />
                          </svg>
                        ))}
                      </div>
                      <span style={{ fontFamily: "monospace", fontSize: "10.5px", color: "#64748b" }}>
                        {strength.label}
                      </span>
                    </div>
                  </div>

                  {error && mode === "signup" && (
                    <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    tabIndex={mode === "signup" ? 0 : -1}
                    className="w-full h-10 mt-1 rounded-lg bg-white text-black font-semibold text-sm hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
                    style={{ boxShadow: "0 2px 6px rgba(0, 0, 0, 0.35)" }}
                  >
                    {submitting ? "Please wait…" : "Create ORBIT account →"}
                  </button>
                </form>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "18px 0", fontFamily: "monospace", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b" }}>
              <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.09)" }} />
              <span>or continue with</span>
              <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.09)" }} />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={submitting}
              className="w-full h-9 rounded-lg bg-black hover:bg-white/5 border border-white/10 text-xs font-medium text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
              </svg>
              <span>Continue with Google</span>
            </button>
          </motion.section>
        </div>
      </main>
    </div>
  );
};
