// ==============================================================================
// ORBIT CLOUD PERSISTENCE & SUPABASE CONNECTOR (orbitClient.ts)
// Strict Three-Workspace Architecture: Design • Develop • Explore
// ==============================================================================
import { supabase } from "../supabase/supabaseClient";

export const orbitApi = {
  // ─── Cloud Project Management (Supabase RLS) ───────────────────────────────
  listProjects: async () => {
    if (!supabase) return { projects: [] };
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { projects: [] };
    const { data, error } = await supabase
      .from("orbit_projects")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { projects: data || [] };
  },

  createProject: async (payload: {
    name: string;
    description?: string;
    activeWorkspace?: "DESIGN" | "DEVELOP" | "EXPLORE";
    visibility?: "PRIVATE" | "SHARED" | "PUBLIC";
    circuitGraph?: unknown;
    workspaceData?: unknown;
    initialCode?: string;
  }) => {
    if (!supabase) throw new Error("Cloud sync is not configured.");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Sign in to save projects to the cloud.");

    const { data, error } = await supabase
      .from("orbit_projects")
      .insert({
        user_id: user.id,
        name: payload.name,
        description: payload.description || "",
        active_workspace: payload.activeWorkspace || "DESIGN",
        visibility: payload.visibility || "PRIVATE",
        circuit_graph: payload.circuitGraph || {},
        workspace_data: payload.workspaceData || {},
        code: payload.initialCode || "",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { project: data };
  },

  getProject: async (projectId: string) => {
    if (!supabase) throw new Error("Cloud sync is not configured.");
    const { data, error } = await supabase
      .from("orbit_projects")
      .select("*")
      .eq("id", projectId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Workspace not found or not accessible.");
    return { project: data };
  },

  updateProject: async (
    projectId: string,
    payload: {
      name?: string;
      activeWorkspace?: "DESIGN" | "DEVELOP" | "EXPLORE";
      visibility?: "PRIVATE" | "SHARED" | "PUBLIC";
      circuitGraph?: unknown;
      workspaceData?: unknown;
      code?: string;
    }
  ) => {
    if (!supabase) throw new Error("Cloud sync is not configured.");
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (payload.name !== undefined) patch.name = payload.name;
    if (payload.activeWorkspace !== undefined) patch.active_workspace = payload.activeWorkspace;
    if (payload.visibility !== undefined) patch.visibility = payload.visibility;
    if (payload.circuitGraph !== undefined) patch.circuit_graph = payload.circuitGraph;
    if (payload.workspaceData !== undefined) patch.workspace_data = payload.workspaceData;
    if (payload.code !== undefined) patch.code = payload.code;

    const { data, error } = await supabase
      .from("orbit_projects")
      .update(patch)
      .eq("id", projectId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { project: data, message: "Project synced to Astronics Cloud." };
  },

  publishToCommunity: async (
    projectId: string,
    payload: { title?: string; category?: string; summary?: string; bom?: string[]; codeSnippet?: string }
  ) => {
    if (!supabase) throw new Error("Cloud sync is not configured.");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Sign in to publish to the Astronics Community.");

    const { data, error } = await supabase
      .from("builds")
      .insert({
        user_id: user.id,
        orbit_workspace_id: projectId,
        title: payload.title || "Untitled ORBIT Build",
        category: payload.category || "SENSORS & IOT",
        summary: payload.summary || "",
        bom: payload.bom || ["Astronics Alpha"],
        code_snippet: payload.codeSnippet || "",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { build: data, message: "Published to Astronics Hardware Showcase." };
  },
};
