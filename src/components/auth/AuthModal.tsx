import React, { useState } from "react";
import type { UserProfile, UserRole } from "../../core/auth/userAuthStore";
import { signInWithEmail, signUpWithEmail, signInWithGoogle } from "../../core/auth/userAuthStore";
import { AstroniaLogo } from "../common/AstroniaLogo";

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
  initialMode?: "login" | "signup";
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
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-[#0c121f] border border-[#1e2c44] rounded-md p-6 sm:p-8 shadow-2xl text-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          aria-label="Close dialog"
        >
          ✕
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <AstroniaLogo size="md" showWordmark={true} />
          <h2 className="mt-4 text-xl font-bold text-white">
            {mode === "login" ? "Sign in to Astronics ORBIT" : "Create your Astronics account"}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Same account as astronics.net — sync circuits and community builds.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={submitting}
          className="w-full py-2.5 px-4 rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-sm font-medium text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
        >
          <span>Continue with Google</span>
        </button>

        <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-500">
          <div className="h-px flex-1 bg-white/10" />
          <span>or</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "signup" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3 py-2 rounded-md bg-black/40 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-md bg-[#0c121f] border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="student">Student / Maker</option>
                  <option value="faculty">Faculty / Mentor</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full px-3 py-2 rounded-md bg-black/40 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "Min. 8 characters" : "Your password"}
              className="w-full px-3 py-2 rounded-md bg-black/40 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-md bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
              {error}
            </div>
          )}

          {notice && (
            <div className="p-2.5 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-md bg-white text-slate-950 font-semibold text-sm hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-400">
          {mode === "login" ? "New to Astronics?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setNotice(null);
              setMode(mode === "login" ? "signup" : "login");
            }}
            className="text-cyan-400 hover:underline cursor-pointer"
          >
            {mode === "login" ? "Create an account" : "Log in"}
          </button>
        </p>
      </div>
    </div>
  );
};
