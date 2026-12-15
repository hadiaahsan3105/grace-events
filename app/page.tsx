"use client";

import { useState, useEffect, startTransition, FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";

interface SpaceCard {
  name: string;
  capacity: string;
  description: string;
  tag: string;
  image: string;
}

const spaces: SpaceCard[] = [
  {
    name: "The Lilac Ballroom",
    capacity: "Up to 300 guests",
    description:
      "Our signature grand hall with crystal chandeliers, polished hardwood floors, and ambient pastel lighting.",
    tag: "Weddings & Galas",
    image: "/5426313a59c247f19fd8fd59f43cba36.png",
  },
  {
    name: "The Lavender Garden Terrace",
    capacity: "Up to 120 guests",
    description:
      "An open-air garden courtyard surrounded by blooming wisteria, ideal for cocktail hours and sunset vows.",
    tag: "Outdoor Ceremonies",
    image: "/618df0c4bbb1458d90b4838ce82fb568.png",
  },
  {
    name: "The Rose & Violet Suite",
    capacity: "Up to 60 guests",
    description:
      "An intimate, sunlit salon perfect for bridal showers, rehearsal dinners, and milestone celebrations.",
    tag: "Intimate Gatherings",
    image: "/918ab5351dd948f5a2be0dc0bc6d7d4e.png",
  },
];

interface GalleryItem {
  id: string;
  title: string;
  category: "All" | "Architecture" | "Ballrooms" | "Gardens & Suites" | "Decor & Stages";
  src: string;
  alt: string;
  caption: string;
}

const galleryItems: GalleryItem[] = [
  {
    id: "g1",
    title: "Grace Manor Estate Exterior",
    category: "Architecture",
    src: "/14ea999d446b4d9eada4bed414f6eae0.png",
    alt: "Exterior view of Grace Events luxury manor and landscaped grounds",
    caption: "Classic French-provincial architecture set amidst manicured English garden lawns.",
  },
  {
    id: "g2",
    title: "The Lavender Garden Terrace",
    category: "Gardens & Suites",
    src: "/618df0c4bbb1458d90b4838ce82fb568.png",
    alt: "The Lavender Garden Terrace open-air wisteria courtyard",
    caption: "Open-air garden terrace canopy draped in wisteria blossoms and romantic bistro lanterns.",
  },
  {
    id: "g3",
    title: "The Rose & Violet Suite",
    category: "Gardens & Suites",
    src: "/918ab5351dd948f5a2be0dc0bc6d7d4e.png",
    alt: "The Rose and Violet Suite intimate reception room with pastel seating",
    caption: "Intimate, sun-drenched salon with velvet lounge seating, floral arrangements, and afternoon tea service.",
  },
  {
    id: "g4",
    title: "The Grand Lilac Ballroom",
    category: "Ballrooms",
    src: "/5426313a59c247f19fd8fd59f43cba36.png",
    alt: "Grand Lilac Ballroom set for an evening banquet with chandeliers",
    caption: "Gilded crystal chandeliers and soft lavender uplighting for dinner banquets.",
  },
  {
    id: "g5",
    title: "Imperial Floral Reception Stage",
    category: "Decor & Stages",
    src: "/29e2c7e3b0ea421a80c44931472bcb5c.png",
    alt: "Ornate couple stage adorned with lilac and white cascading roses",
    caption: "Handcrafted floral arches with tiered velvet stage seating for newlyweds.",
  },
  {
    id: "g6",
    title: "Aisle of Eternal Petals",
    category: "Decor & Stages",
    src: "/8f8eabc3dbaa434d82adb7ae50f4a279.png",
    alt: "Elevated mirrored runway flanked by floral pillars and candlelight",
    caption: "Dramatic mirrored bridal walkway lined with blush hydrangeas, roses, and floating candles.",
  },
  {
    id: "g7",
    title: "Evening Twilight Courtyard",
    category: "Architecture",
    src: "/3aa6172e819e40228cbbd54cff407e95.png",
    alt: "Twilight illuminated facade of Grace Events venue",
    caption: "Warm architectural façade illumination welcoming evening gala arrivals.",
  },
];

export default function Home() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refNumber, setRefNumber] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [todayPKT, setTodayPKT] = useState("");

  const [activeCategory, setActiveCategory] = useState<GalleryItem["category"]>("All");
  const [selectedImage, setSelectedImage] = useState<GalleryItem | null>(null);

  const [checkedAvailability, setCheckedAvailability] = useState<{
    room: string;
    date: string;
    available: boolean;
  } | null>(null);
  const [isCheckingAvail, setIsCheckingAvail] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    eventType: "Wedding & Reception",
    room: "The Lilac Ballroom",
    timeSlot: "Day (1:00 PM – 5:00 PM)",
    guests: "100",
    date: "",
    notes: "",
  });

  useEffect(() => {
    try {
      const pkt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Karachi",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

      startTransition(() => {
        setTodayPKT(pkt);
      });
    } catch {
      const fallback = new Date().toISOString().split("T")[0];
      startTransition(() => {
        setTodayPKT(fallback);
      });
    }
  }, []);

  const isPastDate = Boolean(todayPKT && formData.date && formData.date < todayPKT);
  const isCurrentSelectionChecked =
    checkedAvailability?.room === formData.room &&
    checkedAvailability?.date === formData.date;
  const isAvailable = isCurrentSelectionChecked && checkedAvailability.available;
  const isUnavailable =
    isCurrentSelectionChecked && !checkedAvailability.available;

  useEffect(() => {
    if (
      !formData.date ||
      !formData.room ||
      formData.room === "Undecided / Need Advice" ||
      Boolean(todayPKT && formData.date < todayPKT)
    ) {
      return;
    }

    let isMounted = true;

    const timer = setTimeout(async () => {
      try {
        setIsCheckingAvail(true);
        const response = await fetch(
          `/api/availability?room=${encodeURIComponent(formData.room)}&date=${formData.date}`
        );
        const result = await response.json();

        if (!isMounted) return;

        if (result.success && typeof result.available === "boolean") {
          setCheckedAvailability({
            room: formData.room,
            date: formData.date,
            available: result.available,
          });
        }
      } catch {
        // Leave previous state on network disconnect
      } finally {
        if (isMounted) {
          setIsCheckingAvail(false);
        }
      }
    }, 350);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [formData.date, formData.room, todayPKT]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isPastDate) {
      alert("Please select today or a future date.");
      return;
    }

    if (isUnavailable) {
      alert(
        "This room is unavailable on the selected date. Please choose an alternative date or space."
      );
      return;
    }

    if (submitting) return;

    if (honeypot.trim() !== "") {
      setSubmitted(true);
      setRefNumber("GE-REVIEW");
      return;
    }

    setSubmitting(true);

    try {
      const combinedNotes = formData.timeSlot
        ? `[Slot: ${formData.timeSlot}] ${formData.notes}`.trim()
        : formData.notes;

      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          timeSlot: formData.timeSlot,
          fullName: formData.name,
          notes: combinedNotes,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "Could not send the inquiry. Please try again.");
        setSubmitting(false);
        return;
      }

      setRefNumber(result.reference);
      setSubmitted(true);
    } catch {
      alert("Could not reach the server. Is the website still running?");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setCheckedAvailability(null);
    setFormData({
      name: "",
      email: "",
      phone: "",
      eventType: "Wedding & Reception",
      room: "The Lilac Ballroom",
      timeSlot: "Day (1:00 PM – 5:00 PM)",
      guests: "100",
      date: "",
      notes: "",
    });
  };

  const filteredGallery =
    activeCategory === "All"
      ? galleryItems
      : galleryItems.filter((item) => item.category === activeCategory);

  return (
    <div className="min-h-screen bg-[#fbf8ff] text-[#30283b] font-sans">
      {/* Navigation */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[#ebdff5] bg-white/85 px-6 py-4 backdrop-blur-md sm:px-12">
        <Link
          href="/"
          aria-label="Grace Events home"
          onClick={(event) => {
            if (window.location.pathname === "/") {
              event.preventDefault();
              window.location.reload();
            }
          }}
          className="flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8e6bb5]"
        >
          <span aria-hidden="true" className="relative h-7 w-9 shrink-0 overflow-hidden">
            <Image
              src="/GE.png"
              alt=""
              width={72}
              height={72}
              className="absolute left-[-18px] top-[-22px] h-[72px] w-[72px] max-w-none"
            />
          </span>
          <span className="text-xl font-semibold tracking-tight text-[#4b3961]">
            Grace Events
          </span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm font-medium text-[#6c5a81] lg:flex">
          <a href="#spaces" className="hover:text-[#987bb5] transition-colors">
            Spaces
          </a>
          <a href="#gallery" className="hover:text-[#987bb5] transition-colors">
            Gallery
          </a>
          <a href="#about" className="hover:text-[#987bb5] transition-colors">
            About
          </a>
          <a href="#inquire" className="hover:text-[#987bb5] transition-colors">
            Check Availability
          </a>
          <a href="/customer-login" className="hover:text-[#987bb5] transition-colors">
            Customer Portal
          </a>
          <a href="/staff" className="hover:text-[#987bb5] transition-colors">
            Staff Portal
          </a>
        </nav>
        <div className="flex items-center gap-3">
          <a
            href="#inquire"
            onClick={() => setIsMobileMenuOpen(false)}
            className="rounded-full bg-[#8e6bb5] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white shadow-sm hover:bg-[#7d5aa6] transition-colors"
          >
            Inquire Now
          </a>
          <button
            type="button"
            aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-primary-navigation"
            onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d6c4eb] text-[#665080] hover:bg-[#f6f0fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8e6bb5] lg:hidden"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              {isMobileMenuOpen ? (
                <path d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
        {isMobileMenuOpen && (
          <nav
            id="mobile-primary-navigation"
            aria-label="Mobile navigation"
            className="absolute left-0 right-0 top-full border-b border-[#ebdff5] bg-white px-6 py-4 shadow-lg lg:hidden"
          >
            <div className="flex flex-col gap-1 text-sm font-medium text-[#6c5a81]">
              <a href="#spaces" onClick={() => setIsMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#faf7fd]">
                Spaces
              </a>
              <a href="#gallery" onClick={() => setIsMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#faf7fd]">
                Gallery
              </a>
              <a href="#about" onClick={() => setIsMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#faf7fd]">
                About
              </a>
              <a href="#inquire" onClick={() => setIsMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#faf7fd]">
                Check Availability
              </a>
              <a href="/customer-login" onClick={() => setIsMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#faf7fd]">
                Customer Portal
              </a>
              <a href="/staff" onClick={() => setIsMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#faf7fd]">
                Staff Portal
              </a>
            </div>
          </nav>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative isolate flex min-h-[640px] items-center justify-center overflow-hidden px-6 py-20 text-center sm:min-h-[680px] sm:px-12 sm:py-28">
        <Image
          src="/main.png"
          alt="A chandelier-lit event hall with floral arrangements and banquet seating"
          fill
          preload
          sizes="100vw"
          className="object-cover object-[68%_center] sm:object-[60%_center] lg:object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/30 to-black/15"
        />
        <div className="relative z-10 mx-auto max-w-3xl">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-[#f4d28a]">
            Luxury Boutique Venue &amp; Gardens
          </p>
          <h1 className="text-4xl font-semibold tracking-tight leading-tight text-white sm:text-6xl">
            Beautiful moments begin here.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-white/90 sm:text-lg">
            A serene sanctuary adorned in soft pastel tones, designed for timeless weddings,
            elegant galas, and intimate celebratory dinners.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
            <a
              href="#inquire"
              className="rounded-full bg-[#8e6bb5] px-8 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#8e6bb5]/25 hover:bg-[#7b57a3] transition-colors"
            >
              Check Your Date
            </a>
            <a
              href="#spaces"
              className="rounded-full border border-[#d6c4eb] bg-white px-8 py-3.5 text-sm font-semibold text-[#665080] hover:bg-[#f6f0fc] transition-colors"
            >
              Explore Spaces
            </a>
            <a
              href="#gallery"
              className="rounded-full border border-[#d6c4eb] bg-white px-8 py-3.5 text-sm font-semibold text-[#665080] hover:bg-[#f6f0fc] transition-colors"
            >
              View Photo Gallery
            </a>
          </div>
        </div>
      </section>

      {/* Spaces Overview with Images */}
      <section id="spaces" className="border-t border-[#ebdff5] bg-white px-6 py-20 sm:px-12">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-[#3b2a52] sm:text-3xl">
              Curated Event Spaces
            </h2>
            <p className="mt-2 text-sm text-[#796791]">
              Explore our distinct venues, each detailed with soft natural illumination and dedicated suites.
            </p>
          </div>

          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {spaces.map((space) => (
              <div
                key={space.name}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#ebdff5] bg-[#faf7fd] transition-all hover:border-[#c9afe6] hover:shadow-lg hover:shadow-purple-100"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#ecdff8]">
                  <Image
                    src={space.image}
                    alt={space.name}
                    fill
                    className="object-cover transition-transform duration-500 hover:scale-105"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#76519b] shadow-sm backdrop-blur-sm">
                    {space.tag}
                  </span>
                </div>
                <div className="p-6 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="text-xl font-semibold text-[#3b2a52]">{space.name}</h3>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#927aa8]">
                      {space.capacity}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-[#68577e]">
                      {space.description}
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-[#ebdff5]">
                    <a
                      href="#inquire"
                      onClick={() => setFormData((prev) => ({ ...prev, room: space.name }))}
                      className="text-xs font-semibold text-[#8e6bb5] hover:text-[#6a4691] transition-colors"
                    >
                      Check availability for this space →
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      <section id="gallery" className="border-t border-[#ebdff5] bg-[#faf7fd] px-6 py-20 sm:px-12">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-[#8e6bb5]">
              Visual Showcase
            </span>
            <h2 className="mt-1 text-2xl font-semibold text-[#3b2a52] sm:text-3xl">
              Moments of Splendor &amp; Design
            </h2>
            <p className="mt-2 text-sm text-[#796791]">
              A glimpse into the architectural nuances, floral runways, and romantic spaces crafted at Grace Events.
            </p>
          </div>

          {/* Category Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {(
              ["All", "Architecture", "Ballrooms", "Gardens & Suites", "Decor & Stages"] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  activeCategory === cat
                    ? "bg-[#8e6bb5] text-white shadow-sm"
                    : "bg-white text-[#6b5780] border border-[#ebdff5] hover:bg-[#f3eafa]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Image Grid */}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGallery.map((item) => (
              <figure
                key={item.id}
                onClick={() => setSelectedImage(item)}
                className="group relative cursor-pointer overflow-hidden rounded-2xl border border-[#ebdff5] bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f0e6f7]">
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <span className="absolute bottom-3 left-3 text-xs font-medium text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    Click to enlarge ⤢
                  </span>
                </div>
                <figcaption className="p-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#987bb5]">
                    {item.category}
                  </span>
                  <h3 className="mt-1 text-sm font-semibold text-[#3b2a52]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#796791] line-clamp-2">{item.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox Modal */}
      {selectedImage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="relative max-w-4xl w-full overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] w-full bg-black">
              <Image
                src={selectedImage.src}
                alt={selectedImage.alt}
                fill
                className="object-contain"
                sizes="(max-width: 1024px) 100vw, 1024px"
              />
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                aria-label="Close image preview"
                className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black"
              >
                ✕
              </button>
            </div>
            <div className="p-6">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8e6bb5]">
                {selectedImage.category}
              </span>
              <h3 className="mt-1 text-xl font-semibold text-[#352549]">{selectedImage.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#68577e]">
                {selectedImage.caption}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* About Section */}
      <section id="about" className="border-t border-[#ebdff5] bg-white px-6 py-20 sm:px-12">
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#8e6bb5]">
                Our Philosophy
              </span>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#3b2a52] sm:text-4xl">
                Graceful settings designed for indelible memories.
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-[#6b5780]">
                Grace Events was founded with a singular purpose: to provide couples, families,
                and hosts an atmosphere of genuine serenity and understated grandeur.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#6b5780]">
                Every room is configured with high-fidelity acoustics, gentle pastel interiors,
                and dedicated dressing suites to ensure your day unfolds with absolute ease.
              </p>

              <div className="mt-8 grid grid-cols-2 gap-4 border-t border-[#ebdff5] pt-6 text-left">
                <div>
                  <p className="text-2xl font-bold text-[#8e6bb5]">400</p>
                  <p className="text-xs font-medium text-[#796791]">Maximum Combined Capacity</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#8e6bb5]">3</p>
                  <p className="text-xs font-medium text-[#796791]">Dedicated Spaces &amp; Terraces</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#8e6bb5]">100%</p>
                  <p className="text-xs font-medium text-[#796791]">Power Backup &amp; Climate Control</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#8e6bb5]">Valet</p>
                  <p className="text-xs font-medium text-[#796791]">Dedicated Guest Parking</p>
                </div>
              </div>
            </div>

            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-[#ebdff5] bg-[#faf7fd] shadow-md">
              <Image
                src="/14ea999d446b4d9eada4bed414f6eae0.png"
                alt="Grace Events Estate"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Inquiry Form Section */}
      <section id="inquire" className="px-6 py-20 sm:px-12 bg-[#f8f3fc]">
        <div className="mx-auto max-w-2xl rounded-3xl border border-[#e5d5f2] bg-white p-8 shadow-sm sm:p-12">
          {submitted ? (
            <div className="text-center py-8">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1e6fb] text-[#8e6bb5]">
                <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8e6bb5]">
                Inquiry Received
              </p>
              <h3 className="mt-2 text-2xl font-semibold text-[#38264d]">
                Thank you, {formData.name || "Guest"}!
              </h3>
              <p className="mt-2 text-sm text-[#6f5e85]">
                Your reference number is{" "}
                <strong className="text-[#8e6bb5] font-mono">{refNumber}</strong>.
              </p>

              <div className="my-6 rounded-xl border border-[#ebdff5] bg-[#faf7fd] p-5 text-left text-xs leading-relaxed text-[#6f5e85]">
                <p className="font-semibold text-[#483361] mb-1">Important next steps:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    Our hospitality team will review your requested slot (Pakistan Standard
                    Time, UTC+5) within 24 hours.
                  </li>
                  <li>
                    We will prepare an itemized quote and invite you for an optional venue tour.
                  </li>
                  <li className="font-medium text-[#844473]">
                    Please note: Inquiries do not reserve a date. Reservations are only
                    confirmed after quote acceptance and deposit verification.
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="rounded-full border border-[#d6c4eb] bg-white px-6 py-2 text-xs font-semibold text-[#665080] hover:bg-[#f6f0fc]"
              >
                Submit another inquiry
              </button>
            </div>
          ) : (
            <div>
              <div className="text-center">
                <span className="text-xs font-bold uppercase tracking-widest text-[#8e6bb5]">
                  Start Planning
                </span>
                <h2 className="mt-1 text-2xl font-semibold text-[#38264d] sm:text-3xl">
                  Check Your Preferred Date &amp; Space
                </h2>
                <p className="mt-2 text-xs text-[#796791]">
                  Fill out your preferences. Inquiries do not obligate you or reserve the date.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="company-site">Do not fill this</label>
                  <input
                    id="company-site"
                    tabIndex={-1}
                    autoComplete="off"
                    type="text"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="inquiry-name" className="block text-xs font-semibold text-[#533f6a]">
                      Full Name *
                    </label>
                    <input
                      id="inquiry-name"
                      required
                      type="text"
                      maxLength={100}
                      placeholder="e.g. Eleanor Vance"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="inquiry-email" className="block text-xs font-semibold text-[#533f6a]">
                      Email Address *
                    </label>
                    <input
                      id="inquiry-email"
                      required
                      type="email"
                      maxLength={120}
                      placeholder="eleanor@example.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="inquiry-phone" className="block text-xs font-semibold text-[#533f6a]">Phone</label>
                    <input
                      id="inquiry-phone"
                      type="tel"
                      maxLength={25}
                      placeholder="+92 300 0000000"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="inquiry-date" className="block text-xs font-semibold text-[#533f6a]">
                      Event Date *
                    </label>
                    <input
                      id="inquiry-date"
                      required
                      type="date"
                      min={todayPKT || undefined}
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="inquiry-guests" className="block text-xs font-semibold text-[#533f6a]">
                      Guest Count *
                    </label>
                    <input
                      id="inquiry-guests"
                      required
                      type="number"
                      min="10"
                      max="400"
                      value={formData.guests}
                      onChange={(e) => setFormData({ ...formData, guests: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="inquiry-event-type" className="block text-xs font-semibold text-[#533f6a]">
                      Event Type
                    </label>
                    <select
                      id="inquiry-event-type"
                      value={formData.eventType}
                      onChange={(e) =>
                        setFormData({ ...formData, eventType: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    >
                      <option>Wedding & Reception</option>
                      <option>Rehearsal Dinner</option>
                      <option>Corporate Gala</option>
                      <option>Milestone Birthday</option>
                      <option>Venue Tour</option>
                      <option>Other Celebration</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="inquiry-room" className="block text-xs font-semibold text-[#533f6a]">
                      Preferred Space
                    </label>
                    <select
                      id="inquiry-room"
                      value={formData.room}
                      onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    >
                      <option>The Lilac Ballroom</option>
                      <option>The Lavender Garden Terrace</option>
                      <option>The Rose & Violet Suite</option>
                      <option>Undecided / Need Advice</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="inquiry-time-slot" className="block text-xs font-semibold text-[#533f6a]">
                      Time Slot (PKT)
                    </label>
                    <select
                      id="inquiry-time-slot"
                      value={formData.timeSlot}
                      onChange={(e) =>
                        setFormData({ ...formData, timeSlot: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                    >
                      <option>Day (1:00 PM – 5:00 PM)</option>
                      <option>Night (7:00 PM – 10:00 PM)</option>
                      <option>Full Day (Both Slots)</option>
                    </select>
                  </div>
                </div>

                {isCheckingAvail && (
                  <p className="text-xs text-[#8e6bb5] animate-pulse">
                    Checking date availability...
                  </p>
                )}
                {isAvailable && !isPastDate && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                    <strong className="font-semibold">Space appears available:</strong> You
                    can submit your inquiry for staff review.
                  </div>
                )}
                {isPastDate && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                    <strong className="font-semibold">Invalid date:</strong> Please select
                    today or a future date.
                  </div>
                )}
                {isUnavailable && !isPastDate && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
                    <strong className="font-semibold">Space currently reserved:</strong>{" "}
                    {formData.room} is unavailable on this date. Please choose another date or space.
                  </div>
                )}

                <div>
                  <label htmlFor="inquiry-notes" className="block text-xs font-semibold text-[#533f6a]">
                    Special Notes or Inquiries
                  </label>
                  <textarea
                    id="inquiry-notes"
                    rows={3}
                    maxLength={1000}
                    placeholder="Tell us about your catering ideas, setup needs, or decor visions..."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#e0cfee] bg-[#fbf9fe] px-4 py-2.5 text-sm text-[#3b2a52] focus:border-[#987bb5] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting || isUnavailable || isPastDate}
                    className="w-full rounded-xl bg-[#8e6bb5] py-3.5 text-sm font-semibold text-white shadow-md shadow-[#8e6bb5]/25 hover:bg-[#7a57a3] transition-colors disabled:opacity-50"
                  >
                    {submitting ? "Submitting Inquiry..." : "Submit Inquiry for Staff Review"}
                  </button>
                  <p className="mt-3 text-center text-[11px] text-[#8e7e9f]">
                    By submitting, you agree to receive follow-up correspondence regarding your quote.
                  </p>
                </div>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#ebdff5] bg-[#faf7fd] px-6 py-8 text-center text-xs text-[#87749f]">
        © Grace Events. All rights reserved.
      </footer>
    </div>
  );
}