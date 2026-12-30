"use client";
import { cn } from "@/lib/utils/cn";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
interface ModalProps {
  id?: string;
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  className?: string;
}
const sizes = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  full: "max-w-4xl",
};
export function Modal({
  id,
  isOpen,
  onClose,
  title,
  children,
  size = "md",
  className,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!isOpen) {
      if (dialog.open) dialog.close();
      return;
    }
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [isOpen]);
  return (
    <dialog
      id={id}
      ref={ref}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : "Dialog"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose();
        }
      }}
      className={cn(
        "w-[calc(100%-2rem)] rounded-3xl border border-slate-200 bg-white p-0 shadow-lift backdrop:bg-navy-950/60 backdrop:backdrop-blur-sm dark:border-white/10 dark:bg-navy-900 dark:text-slate-100",
        sizes[size],
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-white/10 sm:px-6">
        <h2 id={titleId} className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          {title || "Details"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-blue-400"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="max-h-[75dvh] overflow-y-auto p-5 sm:p-6">{children}</div>
    </dialog>
  );
}
