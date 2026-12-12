"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface StatusDropdownProps {
  reference: string;
  initialStatus: string;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; badge: string; dot: string }
> = {
  new: {
    label: "Needs Review",
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
  },
  quote_sent: {
    label: "Quote Sent",
    badge: "border-purple-200 bg-purple-50 text-purple-800",
    dot: "bg-purple-500",
  },
  declined: {
    label: "Declined",
    badge: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
  },
  archived: {
    label: "Archived",
    badge: "border-gray-200 bg-gray-50 text-gray-700",
    dot: "bg-gray-400",
  },
};

export default function StatusDropdown({
  reference,
  initialStatus,
}: StatusDropdownProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [isUpdating, setIsUpdating] = useState(false);

  const currentConfig = STATUS_CONFIG[status] || STATUS_CONFIG.new;

  async function handleStatusChange(newStatus: string) {
    if (newStatus === status || isUpdating) return;

    setIsUpdating(true);
    const previousStatus = status;
    setStatus(newStatus); // Optimistic UI update

    try {
      const response = await fetch(`/api/inquiries/${reference}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "Failed to update status. Check permissions.");
        setStatus(previousStatus); // Revert on failure
        return;
      }

      router.refresh();
    } catch {
      alert("Network error. Could not update status.");
      setStatus(previousStatus);
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={`status-${reference}`} className="sr-only">
        Update status for {reference}
      </label>
      <div
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${currentConfig.badge}`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${currentConfig.dot} ${
            isUpdating ? "animate-pulse" : ""
          }`}
        />
        <span>{isUpdating ? "Saving..." : currentConfig.label}</span>
      </div>

      <select
        id={`status-${reference}`}
        disabled={isUpdating}
        value={status}
        onChange={(e) => handleStatusChange(e.target.value)}
        className="rounded-lg border border-[#e0cfee] bg-[#fdfcff] px-2 py-1 text-[11px] text-[#55436c] outline-none hover:border-[#987bb5] focus:border-[#987bb5] disabled:opacity-50"
      >
        <option value="new">Needs Review</option>
        <option value="quote_sent">Quote Sent</option>
        <option value="declined">Declined</option>
        <option value="archived">Archived</option>
      </select>
    </div>
  );
}