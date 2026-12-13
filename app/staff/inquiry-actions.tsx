"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import StatusDropdown from "./status-dropdown";
import QuoteModal from "./quote-modal";

interface QuoteSummary {
  id: string;
  version: number;
  status: string;
}

interface InquiryActionsProps {
  reference: string;
  initialStatus: string;
  clientName: string;
  room: string;
  date: string;
  timeSlot: string;
  latestQuote: QuoteSummary | null;
}

export default function InquiryActions({
  reference,
  initialStatus,
  clientName,
  room,
  date,
  timeSlot,
  latestQuote,
}: InquiryActionsProps) {
  const router = useRouter();
  const [isQuoteOpen, setIsQuoteOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const handleSendQuote = async (quoteId: string) => {
    setIsProcessing(true);
    setActionNotice(null);

    try {
      const response = await fetch(`/api/quotes/${quoteId}/send`, {
        method: "POST",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        setActionNotice(result.message || "Could not send quote.");
        return;
      }

      setActionNotice("Quote marked as sent!");
      router.refresh();
    } catch {
      setActionNotice("Network error. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmBooking = async (quoteId: string) => {
    if (!confirm(`Confirm and officially lock ${room} on ${date}?`)) {
      return;
    }

    setIsProcessing(true);
    setActionNotice(null);

    try {
      const response = await fetch(`/api/quotes/${quoteId}/confirm-booking`, {
        method: "POST",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        setActionNotice(result.message || "Could not confirm booking.");
        return;
      }

      setActionNotice("Booking confirmed & date locked!");
      router.refresh();
    } catch {
      setActionNotice("Network error. Could not confirm booking.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <StatusDropdown reference={reference} initialStatus={initialStatus} />

      {latestQuote && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
              latestQuote.status === "draft"
                ? "bg-amber-100 text-amber-800"
                : latestQuote.status === "sent"
                ? "bg-blue-100 text-blue-800"
                : latestQuote.status === "accepted"
                ? "bg-emerald-100 text-emerald-800"
                : "bg-gray-100 text-gray-700"
            }`}
          >
            v{latestQuote.version} {latestQuote.status}
          </span>

          {latestQuote.status === "draft" && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleSendQuote(latestQuote.id)}
              className="inline-flex items-center rounded border border-[#d6c4eb] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#7c569f] hover:bg-[#f6effc] transition-colors disabled:opacity-50"
            >
              {isProcessing ? "Sending..." : "Send to Client →"}
            </button>
          )}

          {latestQuote.status === "accepted" && initialStatus !== "confirmed" && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleConfirmBooking(latestQuote.id)}
              className="inline-flex items-center rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              {isProcessing ? "Locking..." : "Confirm Booking ✓"}
            </button>
          )}

          {(latestQuote.status === "sent" || latestQuote.status === "accepted") && (
            <Link
              href={`/quotes/${latestQuote.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-[10px] font-medium text-[#7c569f] hover:underline"
            >
              View Sent Quote ↗
            </Link>
          )}
        </div>
      )}

      {actionNotice && (
        <span className="text-[10px] font-medium text-[#8e6bb5]">
          {actionNotice}
        </span>
      )}

      <div>
        <button
          type="button"
          onClick={() => setIsQuoteOpen(true)}
          className="inline-flex items-center justify-center rounded-lg border border-[#d6c4eb] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7c569f] hover:bg-[#f8f2fc] transition-colors"
        >
          + Prepare Quote
        </button>
      </div>

      <QuoteModal
        reference={reference}
        clientName={clientName}
        room={room}
        date={date}
        timeSlot={timeSlot}
        isOpen={isQuoteOpen}
        onClose={() => setIsQuoteOpen(false)}
      />
    </div>
  );
}