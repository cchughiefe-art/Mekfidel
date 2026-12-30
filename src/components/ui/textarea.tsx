"use client";

import { cn } from "@/lib/utils/cn";
import { forwardRef, useId, type TextareaHTMLAttributes } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = useId();
    const fieldId = id || generatedId;
    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={fieldId}
            className="block text-sm font-semibold text-slate-800"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={fieldId}
          aria-invalid={!!error}
          aria-describedby={
            error ? `${fieldId}-error` : props["aria-describedby"]
          }
          className={cn(
            "min-h-[48px] w-full px-4 py-3 rounded-xl border bg-white text-slate-900 placeholder:text-slate-500 shadow-xs",
            "transition duration-200 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15 resize-y min-h-[112px]",
            error
              ? "border-red-600 focus:border-red-600 focus:ring-red-600/15"
              : "border-slate-300",
            className,
          )}
          {...props}
        />
        {error && (
          <p
            id={`${fieldId}-error`}
            role="alert"
            className="text-sm font-medium text-red-700 mt-1"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);

Textarea.displayName = "Textarea";
