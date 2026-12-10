"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Inquiry {
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  eventType: string;
  room: string;
  guests: string;
  date: string;
  notes: string;
  status: string;
  createdAt: string;
}

export default function StaffInquiriesPage() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchInquiries = async () => {
    try {
      const res = await fetch("/api/inquiries");
      const data = await res.json();
      if (data.success) {
        setInquiries(data.inquiries);
      }
    } catch (err) {
      console.error("Failed to load inquiries", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInquiries();
  }, []);

  return (
    <div className="min-h-screen bg-[#faf8fc] text-[#30283b]">
      {/* Staff Header */}
      <header className="border-b border-[#eedff7] bg-white px-8 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-bold tracking-tight text-[#4c3963]">
                Grace Events
              </span>
              <span className="rounded-full bg-[#f1e6fa] px-2.5 py-0.5 text-xs font-semibold text-[#7c569f]">
                Staff Portal
              </span>
            </div>
            <p className="text-xs text-[#827297] mt-0.5">
              Inquiry Review &amp; Follow-up Queue
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={fetchInquiries}
              className="rounded-lg border border-[#d8c2ec] bg-white px-3.5 py-1.5 text-xs font-medium text-[#654685] hover:bg-[#faf4ff]"
            >
              ↻ Refresh
            </button>
            <Link
              href="/"
              className="text-xs font-medium text-[#7c569f] hover:underline"
            >
              ← Back to Website
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-8 py-10">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#352549]">
              Customer Inquiries
            </h1>
            <p className="text-xs text-[#7d6b92]">
              Inquiries do not hold a date. Review requests to prepare a quote or schedule a tour.
            </p>
          </div>
          <span className="text-xs font-medium text-[#7c569f]">
            Total: {inquiries.length} {inquiries.length === 1 ? "inquiry" : "inquiries"}
          </span>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#eedff7] bg-white p-12 text-center text-sm text-[#827297]">
            Loading inquiries...
          </div>
        ) : inquiries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d8c2ec] bg-white p-16 text-center">
            <p className="text-base font-medium text-[#56416f]">No inquiries yet</p>
            <p className="mt-1 text-xs text-[#827297]">
              Submit an inquiry on the homepage to see it appear here in real time.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-lg bg-[#8c67af] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7b579e]"
            >
              Go to Homepage Form
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#eedff7] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#eedff7] bg-[#fcfaff] text-[#6b5883]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Reference</th>
                    <th className="px-5 py-3.5 font-semibold">Client</th>
                    <th className="px-5 py-3.5 font-semibold">Event Details</th>
                    <th className="px-5 py-3.5 font-semibold">Date &amp; Space</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f3eaf8]">
                  {inquiries.map((item) => (
                    <tr key={item.reference} className="hover:bg-[#faf7fd]">
                      <td className="px-5 py-4 font-mono font-semibold text-[#7c569f]">
                        {item.reference}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-[#30283b]">{item.fullName}</div>
                        <div className="text-[11px] text-[#7d6b92]">{item.email}</div>
                        <div className="text-[11px] text-[#9a89af]">{item.phone}</div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-block rounded bg-[#f5ecfc] px-2 py-0.5 text-[11px] font-medium text-[#7c569f]">
                          {item.eventType}
                        </span>
                        <div className="mt-1 text-[11px] text-[#7d6b92]">
                          {item.guests} guests
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-medium text-[#30283b]">{item.date}</div>
                        <div className="text-[11px] text-[#7d6b92]">{item.room}</div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 border border-amber-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}