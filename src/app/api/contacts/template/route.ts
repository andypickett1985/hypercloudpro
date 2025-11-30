import { NextResponse } from "next/server"

// GET - Download CSV template for contacts import
export async function GET() {
  const headers = ["firstName", "lastName", "company", "phoneNumber", "phoneAlt", "email", "notes"]
  
  // Sample data rows to show format
  const sampleRows = [
    "John,Doe,Acme Corp,+441234567890,+441234567891,john.doe@acme.com,VIP Customer",
    "Jane,Smith,Tech Solutions,+447700900123,,jane@techsolutions.co.uk,Account Manager",
    "Support,Team,Help Desk,08001234567,,,Main support line",
  ]

  const csv = [
    headers.join(","),
    ...sampleRows,
  ].join("\n")

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="contacts-template.csv"',
    },
  })
}

