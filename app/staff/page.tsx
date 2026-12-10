import Link from "next/link";

export default function StaffInquiriesPage() {
  return (
    <div className="min-h-screen bg-[#faf8fc] text-[#30283b]">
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
            <p className="mt-0.5 text-xs text-[#827297]">
              Inquiry Review &amp; Follow-up Queue
            </p>
          </div>

          <Link
            href="/"
            className="text-xs font-medium text-[#7c569f] hover:underline"
          >
            ← Back to Website
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-8 py-16">
        <section className="rounded-2xl border border-[#eedff7] bg-white p-10 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-[#352549]">
            Staff inquiry access is disabled
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#7d6b92]">
            The inquiry list is temporarily unavailable until staff sign-in and
            server-side access permissions are added.
          </p>

          <p className="mt-5 text-xs text-[#9a89af]">
            This page is a local development prototype. Don’t use it for real
            customer information.
          </p>

          <Link
            href="/"
            className="mt-7 inline-block rounded-lg bg-[#8c67af] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7b579e]"
          >
            Back to Grace Events
          </Link>
        </section>
      </main>
    </div>
  );
}