"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/**
 * Confirmation gate for sensitive changes (bank details, notification
 * destinations, team roles). The admin must type the confirmation word
 * before the change is saved.
 */
export function TypedConfirmModal({
  open,
  title,
  description,
  confirmWord = "CONFIRM",
  confirmLabel = "Save change",
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmWord?: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toUpperCase() === confirmWord;
  return (
    <Modal
      isOpen={open}
      onClose={() => {
        if (!busy) {
          setTyped("");
          onCancel();
        }
      }}
      title={title}
    >
      <div className="space-y-4">
        <p className="text-sm text-gray-600">{description}</p>
        <Input
          label={`Type ${confirmWord} to continue`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          placeholder={confirmWord}
        />
        <div className="flex gap-3">
          <Button
            variant="primary"
            disabled={!matches}
            loading={busy}
            onClick={() => {
              setTyped("");
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setTyped("");
              onCancel();
            }}
          >
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}
