'use client';

import Link from 'next/link';
import { Home, ArrowLeft, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-gradient-to-b from-blue-50/70 to-white px-4 py-16">
      <div className="card w-full max-w-xl p-10 text-center">
        <div className="relative mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-3xl bg-blue-50 ring-1 ring-inset ring-blue-100">
          <Smartphone className="w-12 h-12 text-blue-600" />
        </div>
        
        <p className="eyebrow eyebrow-center mb-3">Page not found</p>
        <h1 className="mb-4 text-8xl font-bold tracking-tight text-blue-700 md:text-9xl">404</h1>
        <h2 className="mb-4 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          Page Not Found
        </h2>
        <p className="mx-auto mb-8 max-w-md leading-relaxed text-slate-600">
          Oops! The page you are looking for does not exist or has been moved. 
          Let us help you find your way back.
        </p>
        
        <div className="flex flex-wrap justify-center gap-4">
          <Link href="/">
            <Button variant="primary" size="lg">
              <Home className="w-5 h-5 mr-2" />
              Go Home
            </Button>
          </Link>
          <Link href="/products">
            <Button variant="outline" size="lg">
              <ArrowLeft className="w-5 h-5 mr-2" />
              Browse Products
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

