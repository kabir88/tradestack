import Link from 'next/link';
import AuthShell from '@/components/ui/auth-shell';

export default function NotFound() {
  return (
    <AuthShell>
      <div className="text-center">
        <p className="text-xs font-medium tracking-[0.2em] text-[#D97706] mb-2">404</p>
        <h2 className="text-xl font-semibold text-white mb-1">Page not found</h2>
        <p className="text-sm text-white/50 mb-7">
          The page you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <Link
          href="/inventory"
          className="inline-flex w-full items-center justify-center bg-[#D97706] hover:bg-[#B45309] text-white font-medium rounded-[10px] py-3 text-sm transition-colors"
        >
          Go to your dashboard
        </Link>
      </div>
    </AuthShell>
  );
}
