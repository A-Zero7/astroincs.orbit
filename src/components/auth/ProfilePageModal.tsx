import React, { useState } from "react";
import type { UserProfile, UserRole } from "../../core/auth/userAuthStore";
import { AstroniaLogo } from "../common/AstroniaLogo";

export interface ProfilePageModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateUser: (updated: UserProfile) => void;
  onLogout: () => void;
  savedProjectCount?: number;
}

const AVATAR_PRESETS = [
  { id: "cyan", label: "Cyan Circuit", bg: "from-cyan-500 to-blue-600", emoji: "⚡" },
  { id: "purple", label: "Quantum Violet", bg: "from-purple-500 to-indigo-600", emoji: "🔬" },
  { id: "emerald", label: "Silicon Green", bg: "from-emerald-500 to-teal-600", emoji: "🌿" },
  { id: "amber", label: "Copper Amber", bg: "from-amber-500 to-orange-600", emoji: "🚀" },
  { id: "rose", label: "Laser Rose", bg: "from-rose-500 to-pink-600", emoji: "✨" },
];

export const ProfilePageModal: React.FC<ProfilePageModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateUser,
  onLogout,
  savedProjectCount = 2,
}) => {
  const [name, setName] = useState(user.name);
  const [tag, setTag] = useState(user.tag);
  const [bio, setBio] = useState(user.bio);
  const [role, setRole] = useState<UserRole>(user.role);
  const [avatarPreset, setAvatarPreset] = useState(user.avatarPreset || "cyan");
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || "");
  const [isSavedNotification, setIsSavedNotification] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = tag.trim().startsWith("@") ? tag.trim() : `@${tag.trim() || "maker"}`;
    const updated: UserProfile = {
      ...user,
      name: name.trim() || user.name,
      tag: cleanTag,
      bio: bio.trim(),
      role,
      avatarPreset,
      avatarUrl: avatarUrl.trim() || undefined,
    };
    onUpdateUser(updated);
    setIsSavedNotification(true);
    setTimeout(() => setIsSavedNotification(false), 2500);
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setAvatarUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const currentPresetObj = AVATAR_PRESETS.find((p) => p.id === avatarPreset) || AVATAR_PRESETS[0]!;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#0b111e] border border-[#1b283f] rounded-3xl p-6 sm:p-8 shadow-2xl text-slate-100 my-auto"
        onClick={(e) => e.stopPropagation()}
        style={{
          boxShadow: "0 30px 80px -20px rgba(0, 0, 0, 0.95), 0 0 50px rgba(14, 165, 233, 0.15)",
        }}
      >
        {/* Decorative ambient gradients */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
          aria-label="Close profile settings"
        >
          ✕
        </button>

        {/* Header with Astronia Logo & Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#18243b]">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <AstroniaLogo size="sm" showWordmark={true} />
              <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 uppercase">
                Profile Settings
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              User Profile & Academic Credentials
            </h1>
            <p className="text-xs text-slate-400">
              Manage your identity, academic status, and system avatar across Astronia workspaces.
            </p>
          </div>
        </div>

        {/* Success toast message */}
        {isSavedNotification && (
          <div className="mt-4 px-4 py-2.5 bg-emerald-950/70 border border-emerald-500/60 rounded-xl text-xs font-semibold text-emerald-300 flex items-center gap-2 shadow-lg">
            <span>✓</span> Profile settings successfully saved and synced to your workspace!
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-6">
          {/* Top Profile Card / Avatar Banner */}
          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-[#0f1728] border border-[#1d2c47]">
            {/* Avatar Circle Display */}
            <div className="relative group flex-shrink-0">
              <div
                className={`w-20 h-20 rounded-2xl overflow-hidden flex items-center justify-center text-3xl font-bold shadow-xl border-2 border-white/20 bg-gradient-to-br ${
                  avatarUrl ? "bg-black" : currentPresetObj.bg
                }`}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{currentPresetObj.emoji}</span>
                )}
              </div>
            </div>

            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h3 className="text-lg font-bold text-white">{name || "Unnamed Maker"}</h3>
                <span className="text-xs font-mono text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded-md border border-cyan-800/40">
                  {tag || "@maker"}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-md line-clamp-2">
                {bio || "No biography entered yet."}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-2 text-[11px] text-slate-400">
                <span className="flex items-center gap-1 font-semibold text-slate-300">
                  <span>{role === "student" ? "🎓 Student" : "👨‍🏫 Teaching Faculty"}</span>
                </span>
                <span>•</span>
                <span>📁 {savedProjectCount} Saved Projects</span>
                <span>•</span>
                <span>✉️ {user.email}</span>
              </div>
            </div>

            {/* Change Avatar Button */}
            <label className="flex-shrink-0 px-3.5 py-1.5 bg-[#172338] hover:bg-[#20304c] border border-[#273b5d] rounded-xl text-xs font-medium text-cyan-300 cursor-pointer transition">
              Upload Photo
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarFile}
                className="hidden"
              />
            </label>
          </div>

          {/* Avatar Preset Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Select Avatar Theme
            </label>
            <div className="flex flex-wrap gap-2.5">
              {AVATAR_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setAvatarPreset(p.id);
                    setAvatarUrl("");
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition cursor-pointer ${
                    avatarPreset === p.id && !avatarUrl
                      ? "border-cyan-400 bg-cyan-950/60 text-white font-semibold ring-1 ring-cyan-400"
                      : "border-[#1c2940] bg-[#101828] text-slate-400 hover:text-white"
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-gradient-to-br ${p.bg} inline-block`}
                  />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Academic Role Selector Bar (Student vs Teaching Faculty) */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Academic Role Selector
            </label>
            <div className="grid grid-cols-2 gap-3 p-1.5 bg-[#0e1626] rounded-2xl border border-[#1b283f]">
              <button
                type="button"
                onClick={() => setRole("student")}
                className={`py-3 px-4 rounded-xl text-left transition cursor-pointer ${
                  role === "student"
                    ? "bg-gradient-to-r from-cyan-600/90 to-blue-600/90 text-white shadow-lg shadow-cyan-950 border border-cyan-400/50"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  <span>🎓</span>
                  <span>Student</span>
                </div>
                <p className="text-[11px] opacity-80 mt-1 leading-snug">
                  Learner & developer designing circuits, robot firmware, and completing course projects.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRole("faculty")}
                className={`py-3 px-4 rounded-xl text-left transition cursor-pointer ${
                  role === "faculty"
                    ? "bg-gradient-to-r from-indigo-600/90 to-purple-600/90 text-white shadow-lg shadow-indigo-950 border border-indigo-400/50"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  <span>👨‍🏫</span>
                  <span>Teaching Faculty</span>
                </div>
                <p className="text-[11px] opacity-80 mt-1 leading-snug">
                  Instructor & professor crafting course starter kits, lab assignments, and reviewing circuits.
                </p>
              </button>
            </div>
          </div>

          {/* Name & Tag Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 bg-[#121c2e] border border-[#1e2c45] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                User Tag / Handle
              </label>
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="@username"
                className="w-full px-3.5 py-2.5 bg-[#121c2e] border border-[#1e2c45] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition"
              />
            </div>
          </div>

          {/* Bio Input */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Biography & Lab Focus
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell others about your robotics projects, academic lab, or hardware interests..."
              className="w-full px-3.5 py-2.5 bg-[#121c2e] border border-[#1e2c45] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition resize-none"
            />
          </div>

          {/* Actions Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#18243b]">
            <button
              type="button"
              onClick={onLogout}
              className="w-full sm:w-auto px-4 py-2.5 bg-red-950/40 hover:bg-red-900/60 border border-red-700/50 text-red-300 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Log Out of Workspace
            </button>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 sm:flex-none px-6 py-2.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold rounded-xl text-xs transition shadow-lg shadow-cyan-950/60 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
