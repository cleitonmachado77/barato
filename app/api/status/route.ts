import { NextResponse } from "next/server";
import { readBalances } from "@/lib/providers";

export async function GET() {
  const balances = await readBalances();
  return NextResponse.json({
    ok: true,
    lobstr: Boolean(process.env.LOBSTR_API_KEY),
    piloterr: Boolean(process.env.PILOTERR_API_KEY),
    credits: balances,
  });
}
