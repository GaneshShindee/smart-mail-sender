import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listCampaigns from "./tools/list-campaigns";
import getCampaignEngagement from "./tools/get-campaign-engagement";
import listTemplates from "./tools/list-templates";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "smart-mail-sender",
  title: "Smart Mail Sender",
  version: "0.1.0",
  instructions: "Read the signed-in user's saved email templates, campaign summaries, and engagement. All results are limited to that user's account and app permissions.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listTemplates, listCampaigns, getCampaignEngagement],
});