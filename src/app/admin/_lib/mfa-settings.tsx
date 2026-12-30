"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TypedConfirmModal } from "./typed-confirm";

type Factor = { id: string; friendly_name?: string; status: string };

/**
 * Two-factor authentication (TOTP) enrolment for the signed-in admin.
 * Uses Supabase Auth MFA: enroll -> show QR/secret -> challengeAndVerify.
 */
export function MfaSettings() {
  const [factors, setFactors] = useState<Factor[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [unenrolTarget, setUnenrolTarget] = useState<Factor | null>(null);

  const load = useCallback(async () => {
    try {
      const { data, error } = await createClient().auth.mfa.listFactors();
      if (error) throw error;
      setFactors(
        (data.totp ?? []).map((f) => ({
          id: f.id,
          friendly_name: f.friendly_name,
          status: f.status,
        })),
      );
    } catch {
      // MFA may not be enabled on the project yet; show guidance, not a crash.
      setFactors([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load factor status once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const startEnrol = async () => {
    setBusy(true);
    try {
      const { data, error } = await createClient().auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Mekfidel admin",
      });
      if (error) throw error;
      setEnrolling({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not start two-factor setup. Check MFA is enabled in Supabase (see docs/ADMIN-SECURITY.md).",
      );
    } finally {
      setBusy(false);
    }
  };

  const verifyEnrol = async () => {
    if (!enrolling) return;
    setBusy(true);
    try {
      const { error } = await createClient().auth.mfa.challengeAndVerify({
        factorId: enrolling.factorId,
        code: code.trim(),
      });
      if (error) throw error;
      toast.success("Two-factor authentication is on");
      setEnrolling(null);
      setCode("");
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "That code did not match",
      );
    } finally {
      setBusy(false);
    }
  };

  const unenrol = async () => {
    if (!unenrolTarget) return;
    setBusy(true);
    try {
      const { error } = await createClient().auth.mfa.unenroll({
        factorId: unenrolTarget.id,
      });
      if (error) throw error;
      toast.success("Two-factor authentication removed");
      setUnenrolTarget(null);
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not remove factor",
      );
    } finally {
      setBusy(false);
    }
  };

  const verified = factors.filter((f) => f.status === "verified");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Security — two-factor authentication</h2>
        <p className="text-sm text-gray-500 mt-1">
          Protect this admin account with an authenticator app (Google
          Authenticator, Authy, 1Password…). After your password, sign-in will
          ask for a 6-digit code.
        </p>
      </div>
      {loading ? (
        <p role="status" className="text-sm text-gray-500">
          Checking two-factor status…
        </p>
      ) : verified.length > 0 ? (
        <div className="space-y-3">
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">
            Two-factor authentication is <strong>on</strong> for this account
            ({verified.length} authenticator{verified.length > 1 ? "s" : ""}).
          </p>
          {verified.map((factor) => (
            <div key={factor.id} className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-700">
                {factor.friendly_name || "Authenticator app"}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setUnenrolTarget(factor)}
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
      ) : enrolling ? (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Scan this QR code with your authenticator app, then enter the
            6-digit code it shows.
          </p>
          {/* Supabase returns the QR as an SVG data URI. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enrolling.qrCode}
            alt="QR code to enrol this admin account in your authenticator app"
            className="h-44 w-44 rounded-lg border"
          />
          <p className="text-xs text-gray-500 break-all">
            Can&apos;t scan? Enter this secret manually:{" "}
            <code className="font-mono">{enrolling.secret}</code>
          </p>
          <Input
            label="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
          />
          <div className="flex gap-3">
            <Button
              variant="primary"
              loading={busy}
              disabled={code.length !== 6}
              onClick={verifyEnrol}
            >
              Turn on two-factor
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setEnrolling(null);
                setCode("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Two-factor authentication is <strong>off</strong> for this account.
            Anyone with the password can sign in.
          </p>
          <Button variant="primary" loading={busy} onClick={startEnrol}>
            Set up authenticator app
          </Button>
        </div>
      )}
      <TypedConfirmModal
        open={Boolean(unenrolTarget)}
        title="Remove two-factor authentication?"
        description="This account will go back to password-only sign-in. Only do this if you are replacing your authenticator app."
        confirmLabel="Remove two-factor"
        busy={busy}
        onCancel={() => setUnenrolTarget(null)}
        onConfirm={unenrol}
      />
    </div>
  );
}
