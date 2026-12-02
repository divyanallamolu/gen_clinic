/**
 * Phase 5 Preparation — AI Automation Interfaces & Context Builder
 *
 * Provides clean, typed contracts for future AI-assisted WhatsApp capabilities:
 * - Intent classification
 * - FAQ-based answers
 * - Booking enquiries
 * - Conversation summarization
 * - AI-generated reply drafts (with mandatory human approval before sending)
 * - Complaint escalation & follow-up task generation
 *
 * NOTE: No paid AI APIs are called in Phase 4.1.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingRecord,
  WhatsAppMessageRecord,
} from "@/lib/types/database";
import { getPhoneMatchCandidates } from "./phone";
import {
  computeWindowState,
  getDemoWindowOverride,
  getLatestInboundInfoForPhone,
  matchBookingAndLeadByPhone,
} from "./service";
import { getWhatsAppMode } from "./provider";

export type AIIntentCategory =
  | "appointment_booking"
  | "pricing_enquiry"
  | "working_hours"
  | "treatment_faq"
  | "reschedule_request"
  | "cancellation_request"
  | "staff_escalation"
  | "complaint"
  | "general_greeting"
  | "unknown";

export interface AIConversationContext {
  patientPhone: string;
  patientName: string | null;
  linkedBooking: Pick<
    BookingRecord,
    | "id"
    | "service_needed"
    | "preferred_date"
    | "preferred_time"
    | "status"
    | "is_simulated"
  > | null;
  windowOpen: boolean;
  messages: Array<
    Pick<
      WhatsAppMessageRecord,
      | "id"
      | "direction"
      | "message_type"
      | "message_body"
      | "created_at"
      | "is_simulated"
    >
  >;
}

export interface AIReplyDraft {
  intent: AIIntentCategory;
  confidence: number;
  suggestedReply: string;
  requiresHumanApproval: true;
  escalationRecommended: boolean;
  rationale: string;
}

export interface AIConversationSummary {
  patientPhone: string;
  summary: string;
  primaryIntent: AIIntentCategory;
  escalationRequired: boolean;
  generatedAt: string;
}

export interface AIFollowUpTask {
  title: string;
  priority: "low" | "normal" | "high" | "urgent";
  recommendedChannel: "whatsapp_reply" | "whatsapp_template" | "staff_call";
  reason: string;
}

export interface WhatsAppAIHook {
  classifyIntent(context: AIConversationContext): Promise<{
    intent: AIIntentCategory;
    confidence: number;
    escalationRecommended: boolean;
  }>;
  generateReplyDraft(context: AIConversationContext): Promise<AIReplyDraft>;
  summarizeConversation(
    context: AIConversationContext
  ): Promise<AIConversationSummary>;
  suggestFollowUpTask(
    context: AIConversationContext
  ): Promise<AIFollowUpTask | null>;
}

/**
 * Loads sanitized conversation history and booking context for future Phase 5 AI hooks.
 */
export async function buildConversationContextForAI(
  supabase: SupabaseClient,
  rawPhone: string,
  limit = 25
): Promise<AIConversationContext> {
  const candidates = getPhoneMatchCandidates(rawPhone);
  const mode = getWhatsAppMode();

  const [{ data: msgRows }, matched, inboundInfo, demoOverride] =
    await Promise.all([
      supabase
        .from("whatsapp_messages")
        .select(
          "id, direction, message_type, message_body, created_at, is_simulated, patient_name"
        )
        .in("patient_phone", candidates)
        .order("created_at", { ascending: false })
        .limit(limit),
      matchBookingAndLeadByPhone(supabase, rawPhone),
      getLatestInboundInfoForPhone(supabase, rawPhone),
      getDemoWindowOverride(supabase, rawPhone),
    ]);

  const rows = (msgRows ?? []) as Array<
    Pick<
      WhatsAppMessageRecord,
      | "id"
      | "direction"
      | "message_type"
      | "message_body"
      | "created_at"
      | "is_simulated"
      | "patient_name"
    >
  >;

  const chronological = [...rows].reverse();
  const windowState = computeWindowState({
    lastInboundAt: inboundInfo.lastInboundAt,
    mode,
    demoOverride,
    hasLiveMessages: inboundInfo.hasLiveMessages,
  });

  const booking = matched.booking;

  return {
    patientPhone: booking?.phone || rawPhone,
    patientName:
      booking?.full_name ||
      matched.lead?.full_name ||
      chronological.find((m) => m.patient_name)?.patient_name ||
      null,
    linkedBooking: booking
      ? {
          id: booking.id,
          service_needed: booking.service_needed,
          preferred_date: booking.preferred_date,
          preferred_time: booking.preferred_time,
          status: booking.status,
          is_simulated: booking.is_simulated,
        }
      : null,
    windowOpen: windowState.windowOpen,
    messages: chronological.map((m) => ({
      id: m.id,
      direction: m.direction,
      message_type: m.message_type,
      message_body: m.message_body,
      created_at: m.created_at,
      is_simulated: m.is_simulated,
    })),
  };
}
