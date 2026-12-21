"""Shared API headers and platform-specific request identity handling."""
import ipaddress
import os
from .limits import unavailable

SECURITY_HEADERS={
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'X-Frame-Options':'DENY',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
}


def client_ip(request):
    if os.getenv('VERCEL')=='1':
        # Trust this platform-overwritten header only inside the Vercel runtime.
        # Never accept caller-supplied generic X-Forwarded-For directly.
        try: return str(ipaddress.ip_address(request.headers.get('x-vercel-forwarded-for','').strip()))
        except ValueError: raise unavailable() from None
    return request.client.host if request.client else 'unknown'
