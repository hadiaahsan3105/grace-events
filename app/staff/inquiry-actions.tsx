"use client";

import { useState } from "react";
import StatusDropdown from "./status-dropdown";
import QuoteModal from "./quote-modal";

interface InquiryActionsProps {
  reference: string;
  initialStatus: string;
  clientName: string;
  room: string;
  date: string;
  timeSlot: string;
}

export default function InquiryActions({
  reference,
  initialStatus,
  clientName,
  room,
  date,
  timeSlot,
}: InquiryActionsProps) {
  const [isQuoteOpen, setIsQuoteOpen] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <StatusDropdown reference={reference} initialStatus={initialStatus} />
      <button
        type="button"
        onClick={() => setIsQuoteOpen(true)}
        className="inline-flex items-center justify-center rounded-lg border border-[#d6c4eb] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7c569f] hover:bg-[#f8f2fc] transition-colors"
      >
        + Prepare Quote
      </button>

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