import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

const toCampaignJson = (campaign: {
  id: string;
  subject: string;
  template_name: string | null;
  sender_email: string | null;
  status: string;
  sent_at: string;
  recipient_count: number;
  open_count: number;
}) => ({
  id: campaign.id,
  subject: campaign.subject,
  template_name: campaign.template_name,
  sender_email: campaign.sender_email,
  status: campaign.status,
  sent_at: campaign.sent_at,
  recipient_count: campaign.recipient_count,
  open_count: campaign.open_count,
});

export default defineTool({
  name: "list_campaigns",
  title: "List my campaigns",
  description: "List the signed-in user's sent campaign summaries and basic engagement counts.",
  inputSchema: { limit: z.number().int().min(1).max(100).default(25).describe("Maximum number of campaigns to return.") },
  annotations: { readOnlyHint: true },
  handler: async ({ limit }, ctx) => {
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError("A signed-in account is required.");
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("email_history")
      .select("id, subject, template_name, sender_email, status, sent_at, recipient_count, open_count, kind")
      .eq("user_id", userId)
      .neq("kind", "reply")
      .order("sent_at", { ascending: false })
      .limit(limit);
    if (error) throw new ToolError("Could not load your campaigns.");

    const campaigns = (data ?? []).map(toCampaignJson);
    return {
      content: [{ type: "text", text: campaigns.length ? `Found ${campaigns.length} campaign(s).` : "No campaigns found." }],
      structuredContent: { campaigns },
    };
  },
});