'use client';

import { Toaster } from 'react-hot-toast';

export function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          borderRadius: '16px',
          padding: '14px 16px',
          fontSize: '14px',
          fontWeight: 600,
          boxShadow: '0 12px 32px -12px rgb(15 23 42 / 0.35)',
        },
        success: {
          style: {
            background: '#15803d',
            color: 'white',
          },
        },
        error: {
          style: {
            background: '#dc2626',
            color: 'white',
          },
        },
      }}
    />
  );
}

