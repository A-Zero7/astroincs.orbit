import { supabase } from "../supabase/supabaseClient";

export type UserRole = "student" | "faculty";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  tag: string;
  bio: string;
  role: UserRole;
  avatarUrl?: string | undefined;
  avatarPreset?: string | undefined;
  createdAt: number;
}

const STORAGE_KEY_USER = "astronia_current_user";

function mapSupabaseUser(authUser: any, profileRow?: any): UserProfile {
  const email = authUser?.email || "";
  const fallbackName =
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    email.split("@")[0] ||
    "Astronics Maker";
  const name = (profileRow?.name || fallbackName).trim();
  const handleBase = (email.split("@")[0] || name).toLowerCase().replace(/[^a-z0-9_]/g, "_");
  const photo =
    profileRow?.photo_url ||
    authUser?.user_metadata?.avatar_url ||
    authUser?.user_metadata?.picture ||
    undefined;

  return {
    id: authUser.id,
    name,
    email,
    tag: profileRow?.tag || `@${handleBase}`,
    bio: profileRow?.bio || (profileRow?.role ? `${profileRow.role} on Astronics ORBIT.` : "Building circuits & firmware in ORBIT."),
    role: profileRow?.role === "faculty" ? "faculty" : "student",
    avatarUrl: photo,
    avatarPreset: "cyan",
    createdAt: authUser?.created_at ? new Date(authUser.created_at).getTime() : Date.now(),
  };
}

export function getStoredUser(): UserProfile | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveStoredUser(user: UserProfile | null): void {
  if (typeof localStorage === "undefined") return;
  try {
    if (!user) {
      localStorage.removeItem(STORAGE_KEY_USER);
    } else {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors
  }
}

export async function getCurrentSessionUser(): Promise<UserProfile | null> {
  if (!supabase) return getStoredUser();
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      saveStoredUser(null);
      return null;
    }
    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .maybeSingle();

    const mapped = mapSupabaseUser(session.user, profileRow);
    saveStoredUser(mapped);
    return mapped;
  } catch {
    return getStoredUser();
  }
}

export async function signInWithEmail(email: string, password: string): Promise<{ user?: UserProfile; error?: string }> {
  if (!supabase) return { error: "Authentication service is not configured." };
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) return { error: error.message };
  if (!data.user) return { error: "Could not sign in." };

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .maybeSingle();
  const mapped = mapSupabaseUser(data.user, profileRow);
  saveStoredUser(mapped);
  return { user: mapped };
}

export async function signUpWithEmail(params: {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}): Promise<{ user?: UserProfile; needsVerification?: boolean; error?: string }> {
  if (!supabase) return { error: "Authentication service is not configured." };
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim();

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: { name: cleanName },
    },
  });
  if (error) return { error: error.message };
  if (data.user?.identities && data.user.identities.length === 0) {
    return { error: "An account with this email already exists. Please log in instead." };
  }
  if (!data.session) {
    return { needsVerification: true };
  }
  const mapped = mapSupabaseUser(data.user, { name: cleanName, role: params.role });
  saveStoredUser(mapped);
  return { user: mapped };
}

export async function signInWithGoogle(): Promise<{ error?: string }> {
  if (!supabase) return { error: "Authentication service is not configured." };
  const redirectTo = typeof window !== "undefined" ? window.location.origin + window.location.pathname : "";
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: { access_type: "offline", prompt: "consent" },
    },
  });
  if (error) return { error: error.message };
  return {};
}

export async function updateUserProfile(updated: UserProfile): Promise<{ user: UserProfile; error?: string }> {
  saveStoredUser(updated);
  if (!supabase) return { user: updated };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: updated };

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    name: updated.name,
    role: updated.role,
    photo_url: updated.avatarUrl || null,
  });
  if (error) return { user: updated, error: error.message };
  return { user: updated };
}

export async function signOutUser(): Promise<void> {
  saveStoredUser(null);
  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore signout error
    }
  }
}
