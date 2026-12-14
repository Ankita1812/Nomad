import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase';

export async function GET() {
  return NextResponse.json({
    service: 'nomad-api',
    version: '1.0.0',
    status: 'ok',
    persistenceMode: isSupabaseConfigured() ? 'supabase-postgis' : 'local-demo-ready',
    timestamp: new Date().toISOString(),
  });
}
