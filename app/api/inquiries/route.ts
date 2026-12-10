import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

// Define the path to our local inquiries storage file
const dataDir = path.join(process.cwd(), "data");
const filePath = path.join(dataDir, "inquiries.json");

// Helper to read existing inquiries
function getStoredInquiries() {
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const fileData = fs.readFileSync(filePath, "utf8");
    return JSON.parse(fileData);
  } catch {
    return [];
  }
}

// POST: Save a new inquiry from the website
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const fullName = body.fullName || body.name;
    if (!fullName || !body.email || !body.date) {
      return NextResponse.json(
        { success: false, message: "Name, email, and date are required." },
        { status: 400 }
      );
    }

    const reference = `GE-${Math.floor(1000 + Math.random() * 9000)}`;

    const newInquiry = {
      reference,
      fullName,
      email: body.email,
      phone: body.phone || "Not provided",
      eventType: body.eventType || "Event",
      room: body.room || "The Lilac Ballroom",
      guests: body.guests || "50",
      date: body.date,
      notes: body.notes || "",
      status: "Needs Review", // Blueprint Workflow A: staff must review [6]
      createdAt: new Date().toISOString(),
    };

    // Ensure the "data" folder exists
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Save to inquiries.json
    const allInquiries = getStoredInquiries();
    allInquiries.unshift(newInquiry); // newest on top
    fs.writeFileSync(filePath, JSON.stringify(allInquiries, null, 2), "utf8");

    return NextResponse.json(
      {
        success: true,
        reference,
        message: "Inquiry saved successfully for staff review.",
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Server error saving inquiry." },
      { status: 500 }
    );
  }
}

// GET: Let the staff page load all saved inquiries
export async function GET() {
  return NextResponse.json(
    {
      success: false,
      message: "Staff inquiry access is disabled until sign-in is added.",
    },
    { status: 503 }
  );
}