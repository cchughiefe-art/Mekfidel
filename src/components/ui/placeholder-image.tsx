'use client';

import { cn } from '@/lib/utils/cn';
import { Smartphone } from 'lucide-react';

interface PlaceholderImageProps {
  className?: string;
  text?: string;
}

export function PlaceholderImage({ className, text }: PlaceholderImageProps) {
  return (
    <div
      className={cn(
        'placeholder-image w-full aspect-square',
        className
      )}
    >
      <div className="flex max-w-[85%] flex-col items-center gap-3 text-center text-blue-900">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/80 shadow-xs ring-1 ring-blue-100"><Smartphone className="h-7 w-7 text-blue-700" aria-hidden="true" /></span>
        {text && <span className="line-clamp-2 text-xs font-semibold leading-snug text-slate-600">{text}</span>}
      </div>
    </div>
  );
}

