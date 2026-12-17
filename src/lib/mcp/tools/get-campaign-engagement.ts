import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_campaign_engagement",
  title: "Get campaign engagement",
  description: "Get one of the signed-in user's campaigns with recipient status, opens, resume views, and recent device or location details.",
  inputSchema: { campaign_id: z.string().uuid().describe("Campaign ID from the campaign list.") },
  annotations: { readOnlyHint: true },
  handler: async ({ campaign_id }, ctx) => {
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError("A signed-in account is required.");
    const supabase = supabaseForUser(ctx);

    const { data: campaign, error: campaignError } = await supabase
      .from("email_history")
      .select("id, subject, template_name, sender_email, status, sent_at, recipient_count, open_count, tracking_enabled")
      .eq("id", campaign_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (campaignError) throw new ToolError("Could not load this campaign.");
    if (!campaign) throw new ToolError("Campaign not found.");

    const { data: recipients, error: recipientError } = await supabase
      .from("email_recipients")
      .select("id, email, name, company, role, status, open_count, first_opened_at, last_opened_at, pdf_view_count, last_pdf_view_at, replied_at, user_reply_sent_at")
      .eq("email_history_id", campaign.id)
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(100);
    if (recipientError) throw new ToolError("Could not load campaign recipients.");

    const recipientIds = (recipients ?? []).map((recipient) => recipient.id);
    const { data: opens, error: opensError } = recipientIds.length
      ? await supabase
          .from("email_opens")
          .select("email_recipient_id, opened_at, device_type, browser, os, ip, city, region, country")
          .eq("email_history_id", campaign.id)
          .eq("user_id", userId)
          .in("email_recipient_id", recipientIds)
          .order("opened_at", { ascending: false })
          .limit(500)
      : { data: [], error: null };
    if (opensError) throw new ToolError("Could not load campaign open history.");

    const recipientsWithOpens = (recipients ?? []).map((recipient) => ({
      id: recipient.id,
      email: recipient.email,
      name: recipient.name,
      company: recipient.company,
      role: recipient.role,
      status: recipient.status,
      open_count: recipient.open_count,
      first_opened_at: recipient.first_opened_at,
      last_opened_at: recipient.last_opened_at,
      pdf_view_count: recipient.pdf_view_count,
      last_pdf_view_at: recipient.last_pdf_view_at,
      replied_at: recipient.replied_at,
      user_reply_sent_at: recipient.user_reply_sent_at,
      opens: (opens ?? []).filter((open) => open.email_recipient_id === recipient.id).map((open) => ({
        opened_at: open.opened_at,
        device: open.device_type,
        browser: open.browser,
        os: open.os,
        ip: open.ip,
        city: open.city,
        region: open.region,
        country: open.country,
      })),
    }));

    return {
      content: [{ type: "text", text: `Loaded engagement for ${recipientsWithOpens.length} recipient(s).` }],
      structuredContent: { campaign, recipients: recipientsWithOpens },
    };
  },
});