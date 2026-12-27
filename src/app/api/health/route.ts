import { NextResponse } from "next/server";
import { getStartupDiagnostics } from "@/lib/startup/config-check";

export async function GET() {
  const diagnostics = getStartupDiagnostics();
  const status = diagnostics.errors.length > 0 ? 503 : 200;
  return NextResponse.json(diagnostics, { status });
}
