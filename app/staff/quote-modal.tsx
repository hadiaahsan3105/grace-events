"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

interface QuoteModalProps {
  reference: string;
  clientName: string;
  room: string;
  date: string;
  timeSlot: string;
  isOpen: boolean;
  onClose: () => void;
}

type QuoteCategory = "base_rental" | "cleaning_deposit" | "service_charge";

interface QuoteLineItem {
  category: QuoteCategory;
  description: string;
  amountPkr: number;
}

export default function QuoteModal({
  reference,
  clientName,
  room,
  date,
  timeSlot,
  isOpen,
  onClose,
}: QuoteModalProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [baseRental, setBaseRental] = useState("150000");
  const [cleaningDeposit, setCleaningDeposit] = useState("25000");
  const [serviceCharge, setServiceCharge] = useState("15000");
  const [depositRequired, setDepositRequired] = useState("50000");
  const [validDays, setValidDays] = useState(3);
  const [notes, setNotes] = useState("");

  if (!isOpen) return null;

  const numBase = Number.parseFloat(baseRental) || 0;
  const numClean = Number.parseFloat(cleaningDeposit) || 0;
  const numService = Number.parseFloat(serviceCharge) || 0;
  const calculatedTotal = numBase + numClean + numService;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const validUntil = new Date(
        Date.now() + validDays * 24 * 60 * 60 * 1000
      ).toISOString();

      const lineItems: QuoteLineItem[] = [
        {
          category: "base_rental",
          description: `${room} Hall Rental (${timeSlot || "Full Shift"})`,
          amountPkr: numBase,
        },
      ];

      if (numClean > 0) {
        lineItems.push({
          category: "cleaning_deposit",
          description: "Refundable security and cleaning deposit",
          amountPkr: numClean,
        });
      }

      if (numService > 0) {
        lineItems.push({
          category: "service_charge",
          description: "Staffing and event service charge",
          amountPkr: numService,
        });
      }

      const response = await fetch(`/api/inquiries/${reference}/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          depositRequiredPkr: Number.parseFloat(depositRequired) || 0,
          validUntil,
          lineItems,
          terms: notes.trim()
            ? `Special terms: ${notes.trim()}`
            : "Quote valid for the selected period. Subject to venue availability and staff approval.",
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setErrorMsg(result.message || "Could not save the quote draft.");
        return;
      }

      setSuccessMsg(
        `Version ${result.quote?.version ?? 1} quote draft saved successfully.`
      );

      window.setTimeout(() => {
        onClose();
        router.refresh();
      }, 1200);
    } catch {
      setErrorMsg("Network error. Could not reach the server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#eedff7] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-[#f3eaf8] pb-3">
          <div>
            <h2 id="quote-modal-title" className="text-lg font-bold text-[#352549]">
              Issue Itemized Quote
            </h2>
            <p className="text-xs text-[#7d6b92]">
              Inquiry <span className="font-mono font-semibold text-[#8e6bb5]">{reference}</span> — {clientName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote form"
            className="text-lg font-bold text-gray-400 hover:text-gray-600"
          >
            ×
          </button>
        </div>

        <div className="my-3 rounded-lg border border-[#ebdff5] bg-[#faf7fd] p-3 text-xs text-[#624b7a]">
          <span className="font-semibold">Event:</span> {date} | {room}{timeSlot ? ` (${timeSlot})` : ""}
        </div>

        {errorMsg && (
          <div role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-[#4e3b65]" htmlFor="base-rental">
                Base Rental (PKR) *
              </label>
              <input
                id="base-rental"
                required
                type="number"
                min="0"
                step="0.01"
                value={baseRental}
                onChange={(event) => setBaseRental(event.target.value)}
                className="w-full rounded-lg border border-[#e0cfee] bg-[#fbf9fe] px-3 py-2 text-[#352549] focus:border-[#987bb5] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#4e3b65]" htmlFor="service-charge">
                Service &amp; Staffing (PKR)
              </label>
              <input
                id="service-charge"
                type="number"
                min="0"
                step="0.01"
                value={serviceCharge}
                onChange={(event) => setServiceCharge(event.target.value)}
                className="w-full rounded-lg border border-[#e0cfee] bg-[#fbf9fe] px-3 py-2 text-[#352549] focus:border-[#987bb5] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-[#4e3b65]" htmlFor="cleaning-deposit">
                Cleaning / Security Deposit (PKR)
              </label>
              <input
                id="cleaning-deposit"
                type="number"
                min="0"
                step="0.01"
                value={cleaningDeposit}
                onChange={(event) => setCleaningDeposit(event.target.value)}
                className="w-full rounded-lg border border-[#e0cfee] bg-[#fbf9fe] px-3 py-2 text-[#352549] focus:border-[#987bb5] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#4e3b65]" htmlFor="deposit-required">
                Advance Deposit Required (PKR) *
              </label>
              <input
                id="deposit-required"
                required
                type="number"
                min="0"
                step="0.01"
                value={depositRequired}
                onChange={(event) => setDepositRequired(event.target.value)}
                className="w-full rounded-lg border border-[#e0cfee] bg-[#fbf9fe] px-3 py-2 text-[#352549] focus:border-[#987bb5] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-[#4e3b65]" htmlFor="valid-days">
                Valid For
              </label>
              <select
                id="valid-days"
                value={validDays}
                onChange={(event) => setValidDays(Number(event.target.value))}
                className="w-full rounded-lg border border-[#e0cfee] bg-[#fbf9fe] px-3 py-2 text-[#352549] focus:border-[#987bb5] focus:outline-none"
              >
                <option value={1}>24 Hours</option>
                <option value={2}>48 Hours (Standard)</option>
                <option value={3}>3 Days</option>
                <option value={7}>7 Days</option>
              </select>
            </div>
            <div className="flex flex-col justify-center rounded-lg bg-[#f6effc] p-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7d6b92]">Total Quotation</span>
              <span className="text-base font-extrabold text-[#7c569f]">PKR {calculatedTotal.toLocaleString()}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#4e3b65]" htmlFor="quote-terms">
              Custom Terms / Inclusions
            </label>
            <input
              id="quote-terms"
              type="text"
              maxLength={1000}
              placeholder="e.g. Includes complimentary bridal suite access..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="w-full rounded-lg border border-[#e0cfee] bg-[#fbf9fe] px-3 py-2 text-[#352549] focus:border-[#987bb5] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#f3eaf8] pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-[#d8c2ec] bg-white px-4 py-2 text-xs font-semibold text-[#665080] hover:bg-[#faf7fd] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#8e6bb5] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#7b57a3] disabled:opacity-50"
            >
              {submitting ? "Saving Quote Draft..." : "Save Quote Draft"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}