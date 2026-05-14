import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const hostname = request.headers.get('host') ?? '';
  const subdomain = hostname.split('.')[0] ?? '';

  const isSystemHost =
    ['app', 'admin', 'www', 'localhost'].includes(subdomain) ||
    subdomain.includes('127') ||
    hostname.startsWith('localhost');

  // In dev: slug comes from ?tenant= query param
  // In prod: slug comes from subdomain (e.g. test-kicks.kicksvault.com)
  const querySlug = request.nextUrl.searchParams.get('tenant') ?? '';
  const tenantSlug = isSystemHost ? querySlug : subdomain;

  // When slug comes from subdomain (prod), rewrite the URL to inject ?tenant=
  // so client components using useSearchParams().get('tenant') also work.
  if (!isSystemHost && tenantSlug && !querySlug) {
    const url = request.nextUrl.clone();
    url.searchParams.set('tenant', tenantSlug);
    const response = NextResponse.rewrite(url);
    response.headers.set('x-tenant-slug', tenantSlug);
    return response;
  }

  const response = NextResponse.next();
  if (tenantSlug) {
    response.headers.set('x-tenant-slug', tenantSlug);
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
