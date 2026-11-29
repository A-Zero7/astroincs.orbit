import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { UserProfile, UserRole } from "../../core/auth/userAuthStore";
import { signInWithEmail, signUpWithEmail, signInWithGoogle } from "../../core/auth/userAuthStore";

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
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

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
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

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
      setNotice(null);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const strength = getPasswordStrength(password);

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
          onClose();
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
          onClose();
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="ORBIT account authentication"
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: "460px",
          background: "linear-gradient(145deg, rgba(17,17,17,0.97), rgba(10,10,10,0.99))",
          border: "1px solid rgba(255, 255, 255, 0.10)",
          borderRadius: "16px",
          padding: "28px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.75)",
          color: "#f8fafc",
          overflow: "hidden",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            width: "32px",
            height: "32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "8px",
            background: "#111111",
            border: "1px solid rgba(255,255,255,0.09)",
            color: "#94a3b8",
            cursor: "pointer",
          }}
        >
          ✕
        </button>

        {/* Hexagonal ORBIT Brand Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "18px" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <polygon
              points="12,2 21,7 21,17 12,22 3,17 3,7"
              stroke="#ffffff"
              strokeWidth="1.7"
              fill="rgba(249,115,22,0.10)"
            />
            <circle cx="12" cy="12" r="3" stroke="#f97316" strokeWidth="1.6" />
          </svg>
          <span style={{ fontWeight: 700, fontSize: "14px", letterSpacing: "0.08em", color: "#f8fafc" }}>
            ORBIT
          </span>
          <span style={{ fontFamily: "monospace", fontSize: "10.5px", color: "#f97316", letterSpacing: "0.1em" }}>
            · ASTRONICS
          </span>
        </div>

        {/* Buttery-Smooth Sliding Tab Switcher */}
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
            marginBottom: "20px",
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
                    layoutId="orbit-auth-tab-indicator"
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

        {/* Smooth Animated Form Transition */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, x: mode === "login" ? -14 : 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: mode === "login" ? 14 : -14 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 style={{ margin: "0 0 4px", fontSize: "1.3rem", fontWeight: 700, color: "#f8fafc" }}>
              {mode === "login" ? "Welcome back" : "Create your account"}
            </h2>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#94a3b8" }}>
              {mode === "login"
                ? "Sign in to access your saved ORBIT workspaces."
                : "Start wiring, simulating, and flashing Astronics Alpha boards."}
            </p>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "13px" }}>
              {mode === "signup" && (
                <>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Full name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full h-10 px-3 rounded-lg bg-black border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                      Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full h-10 px-3 rounded-lg bg-black border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500 transition-colors"
                    >
                      <option value="student">Student / Maker</option>
                      <option value="faculty">Faculty / Mentor</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 500, color: "#94a3b8", marginBottom: "6px" }}>
                  Email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
                    placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"}
                    className="w-full h-10 pl-3 pr-16 rounded-lg bg-black border border-white/10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 transition-colors"
                  />
                  <button
                    type="button"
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

                {mode === "signup" && (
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
                )}
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                  {error}
                </div>
              )}

              {notice && (
                <div className="p-2.5 rounded-lg bg-orange-950/50 border border-orange-500/40 text-xs text-orange-200">
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 mt-1 rounded-lg bg-white text-black font-semibold text-sm hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
                style={{ boxShadow: "0 2px 6px rgba(0, 0, 0, 0.35)" }}
              >
                {submitting
                  ? "Please wait…"
                  : mode === "login"
                  ? "Sign in to Studio →"
                  : "Create ORBIT account →"}
              </button>
            </form>
          </motion.div>
        </AnimatePresence>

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
      </motion.div>
    </div>
  );
};
