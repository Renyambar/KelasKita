import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'kelaskita-lms',
    timestamp: new Date().toISOString(),
  });
}
