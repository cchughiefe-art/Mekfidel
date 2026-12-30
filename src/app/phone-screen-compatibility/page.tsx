"use client";
import { searchTerm } from "@/lib/utils/safe-content";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { Search, Smartphone, CheckCircle } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/ui/empty-state";
import { CatalogueUnavailable } from "@/components/ui/catalogue-unavailable";
import { Button } from "@/components/ui/button";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

export default function PhoneScreenCompatibilityPage() {
  const supabase = createClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const debouncedSearch = useDebouncedValue(searchQuery, 300);

  const { data: brands } = useQuery({
    queryKey: ["compatibility-brands"],
    queryFn: async () => {
      const { data, error: queryError1 } = await supabase
        .from("screen_compatibility")
        .select("brand")
        .eq("is_active", true)
        .order("brand");
      if (queryError1) throw queryError1;

      // Deduplicate brands
      const uniqueBrands = [...new Set((data || []).map((d) => d.brand))];
      return uniqueBrands as string[];
    },
  });

  const {
    data: results,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["compatibility-search", debouncedSearch, selectedBrand],
    queryFn: async () => {
      let query = supabase
        .from("screen_compatibility")
        .select("*")
        .eq("is_active", true);

      if (debouncedSearch) {
        query = query.or(
          `model.ilike.%${searchTerm(debouncedSearch)}%,series.ilike.%${searchTerm(debouncedSearch)}%,screen_code.ilike.%${searchTerm(debouncedSearch)}%,manufacturer_model.ilike.%${searchTerm(debouncedSearch)}%,brand.ilike.%${searchTerm(debouncedSearch)}%`,
        );
      }
      if (selectedBrand) {
        query = query.eq("brand", selectedBrand);
      }

      query = query.order("brand").order("model").limit(50);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: hasSearched || !!debouncedSearch || !!selectedBrand,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setHasSearched(true);
    if (!searchQuery && !selectedBrand) {
      setHasSearched(true);
      refetch();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="container-custom py-12 md:py-16">
          <div className="max-w-3xl mx-auto text-center">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 ring-1 ring-inset ring-blue-100">
              <Smartphone className="w-8 h-8 text-blue-600" />
            </div>
            <p className="eyebrow eyebrow-center mb-4">Fit checker</p>
            <h1 className="mb-4 text-3xl font-bold tracking-tight text-slate-900 md:text-5xl">
              Phone Screen Compatibility
            </h1>
            <p className="mb-8 text-lead text-slate-600">
              Check if a phone screen or part is compatible with your device
              model.
            </p>

            {/* Search */}
            <form
              onSubmit={handleSearch}
              className="card mx-auto flex max-w-2xl flex-col gap-3 p-3 sm:flex-row sm:items-center"
            >
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-600" aria-hidden="true" />
                <label className="sr-only" htmlFor="compatibility-search">
                  Search by phone model, brand, or screen code
                </label>
                <input
                  id="compatibility-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by phone model, brand, or screen code..."
                  className="input-field pl-12"
                />
              </div>
              <label className="sr-only" htmlFor="compatibility-brand">
                Filter by brand
              </label>
              <select
                id="compatibility-brand"
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="input-field w-auto min-w-[150px]"
              >
                <option value="">All Brands</option>
                {brands?.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
              <Button variant="primary" type="submit">
                <Search className="w-4 h-4 mr-2" />
                Search
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="container-custom py-8">
        {isLoading ? (
          <div className="flex min-h-[240px] items-center justify-center" aria-busy="true">
            <Spinner size="lg" />
            <span className="sr-only">Checking compatibility…</span>
          </div>
        ) : error ? (
          <CatalogueUnavailable title="Compatibility checker temporarily unavailable" message="Our compatibility database is having a technical issue. Send us your phone model and we will confirm the correct screen before you pay." onRetry={() => void refetch()} />
        ) : !results || results.length === 0 ? (
          <EmptyState
            icon={<Smartphone className="w-10 h-10" />}
            title={
              debouncedSearch || selectedBrand
                ? "No matching compatibility records"
                : "Compatibility checker is being populated"
            }
            description={
              debouncedSearch || selectedBrand
                ? "No records match that search yet. Send us your phone model and we will confirm the correct screen before you pay."
                : "Search for a phone model or brand to check screen compatibility, or send us your model and we will confirm the correct screen."
            }
          />
        ) : (
          <div className="space-y-6">
            <p className="text-sm font-medium text-slate-600" role="status">
              {results.length} result{results.length !== 1 ? "s" : ""} found
            </p>
            <div className="grid gap-4">
              {results.map((item) => (
                <div key={item.id} className="card card-hover p-6">
                  <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
                        Brand
                      </p>
                      <p className="font-bold text-slate-900">
                        {item.brand}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
                        Model
                      </p>
                      <p className="font-bold text-slate-900">
                        {item.model}
                      </p>
                    </div>
                    {item.series && (
                      <div>
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
                          Series
                        </p>
                        <p className="font-medium text-slate-700">{item.series}</p>
                      </div>
                    )}
                    {item.screen_code && (
                      <div>
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
                          Screen Code
                        </p>
                        <p className="font-mono font-semibold text-slate-700">
                          {item.screen_code}
                        </p>
                      </div>
                    )}
                    {item.manufacturer_model && (
                      <div>
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-eyebrow text-blue-700">
                          Manufacturer Model
                        </p>
                        <p className="font-mono font-semibold text-slate-700">
                          {item.manufacturer_model}
                        </p>
                      </div>
                    )}
                  </div>
                  {item.compatible_with && item.compatible_with.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <p className="text-[11px] font-bold uppercase tracking-eyebrow text-blue-700 mb-2">
                        Compatible With
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {item.compatible_with.map(
                          (comp: string, idx: number) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-50 text-green-700 text-sm"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              {comp}
                            </span>
                          ),
                        )}
                      </div>
                    </div>
                  )}
                  {item.notes && (
                    <p className="mt-3 text-sm text-slate-600 italic">
                      {item.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
