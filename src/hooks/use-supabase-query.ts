import { notifyContentChange } from "@/lib/utils/content-sync";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { CmsResource } from "@/lib/ai-cms/types";
import toast from "react-hot-toast";
import {
  PUBLIC_SETTINGS_SELECT,
  type PublicSettingsRow,
} from "@/lib/site/settings-columns";

const supabase = typeof window !== "undefined" ? createClient() : null;

export function useSupabaseQuery<T>(
  key: string[],
  table: string,
  options?: {
    select?: string;
    eq?: [string, unknown];
    order?: { column: string; ascending?: boolean };
    limit?: number;
    single?: boolean;
  },
) {
  return useQuery<T>({
    queryKey: key,
    queryFn: async () => {
      if (!supabase) throw new Error("Not available server-side");

      let query = supabase.from(table).select(options?.select || "*");

      if (options?.eq) {
        query = query.eq(options.eq[0], options.eq[1]);
      }
      if (options?.order) {
        query = query.order(options.order.column, {
          ascending: options.order.ascending ?? false,
        });
      }
      if (options?.limit) {
        query = query.limit(options.limit);
      }
      if (options?.single) {
        const { data, error } = await query.single();
        if (error) throw error;
        return data as T;
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as T;
    },
  });
}

export function useSupabaseDelete(table: string, _invalidateKeys: string[][]) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!supabase) throw new Error("Not available");
      const response = await fetch("/api/admin/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resource: table as CmsResource,
          operation: "delete",
          targetId: id,
          targetLabel: table,
          changes: {},
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete");
    },
    onSuccess: () => {
      notifyContentChange();
      _invalidateKeys.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
      queryClient.invalidateQueries();
      toast.success("Deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete");
    },
  });
}

export function useSettings() {
  // Typed as the row shape for existing consumers; runtime value is null
  // when Supabase is unavailable and components render fallbacks.
  const query = useQuery<PublicSettingsRow>({
    queryKey: ["settings"],
    queryFn: async () => {
      // Settings are decorative on public pages: when Supabase is paused or
      // unreachable, return null and let components render fallbacks
      // (and hide phone/WhatsApp CTAs) instead of erroring the page.
      if (!supabase) return null as unknown as PublicSettingsRow;
      try {
        const { data, error } = await supabase
          .from("settings")
          // Explicit public columns only: private settings (bank details,
          // notification destinations) must never reach the browser here.
          .select(PUBLIC_SETTINGS_SELECT)
          .single();
        if (error) return null as unknown as PublicSettingsRow;
        return data as PublicSettingsRow;
      } catch {
        return null as unknown as PublicSettingsRow;
      }
    },
    staleTime: 5 * 60 * 1000,
  });
  return query as typeof query & { data: PublicSettingsRow };
}
