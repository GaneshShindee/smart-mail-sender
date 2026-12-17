import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

const toTemplateJson = (template: {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: string | null;
  is_default: boolean;
}) => ({
  id: template.id,
  name: template.name,
  subject: template.subject,
  body: template.body,
  category: template.category,
  is_default: template.is_default,
});

export default defineTool({
  name: "list_templates",
  title: "List my templates",
  description: "List the signed-in user's saved email templates, including their subjects, bodies, and dynamic fields.",
  inputSchema: { limit: z.number().int().min(1).max(100).default(50).describe("Maximum number of templates to return.") },
  annotations: { readOnlyHint: true },
  handler: async ({ limit }, ctx) => {
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError("A signed-in account is required.");
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("templates")
      .select("id, name, subject, body, category, is_default")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (error) throw new ToolError("Could not load your templates.");

    const templates = (data ?? []).map(toTemplateJson);
    return {
      content: [{ type: "text", text: templates.length ? `Found ${templates.length} template(s).` : "No templates found." }],
      structuredContent: { templates },
    };
  },
});