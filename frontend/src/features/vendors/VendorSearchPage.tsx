import { useQuery } from "@tanstack/react-query";
import { Crown, SearchX } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";

import { AdSlot } from "@/components/common/AdSlot";
import { EmptyState } from "@/components/common/EmptyState";
import { PrimeMembershipModal } from "@/components/layout/PrimeMembershipModal";
import { getActiveAdvertisements } from "@/features/advertisements/advertisementsApi";
import { VendorCard } from "@/features/vendors/VendorCard";
import { VendorFilters } from "@/features/vendors/VendorFilters";
import { searchVendors, type VendorSearchFilters } from "@/features/vendors/vendorsApi";
import { useAuthStore } from "@/store/authStore";

export function VendorSearchPage() {
  // Arriving from the Event Types flow (EventTypeCategoriesPage) or the landing
  // page's hero search bar hands us the customer's selected category/location
  // via router state, so Find Vendors opens already filtered.
  const location = useLocation();
  const initialState = location.state as { categories?: string[]; location?: string } | null;
  const initialCategories = initialState?.categories;
  const initialLocation = initialState?.location;
  const { user } = useAuthStore();
  const isPrimeCustomer = user?.role === "customer" && user?.is_prime;
  const [showPrimeModal, setShowPrimeModal] = useState(false);

  const [filters, setFilters] = useState<VendorSearchFilters>({
    ...(initialCategories && initialCategories.length > 0 ? { categories: initialCategories } : {}),
    ...(initialLocation ? { location: initialLocation } : {}),
  });
  const { data: vendors, isLoading } = useQuery({
    queryKey: ["vendors", filters],
    queryFn: () => searchVendors(filters),
  });
  const { data: searchAds } = useQuery({
    queryKey: ["active-advertisements", "vendor_search_banner"],
    queryFn: () => getActiveAdvertisements("vendor_search_banner"),
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-neutral-900">Find the perfect service provider</h1>
        <p className="mt-1 text-sm text-neutral-500">Filter by budget, rating, and location to match your event.</p>
      </div>

      {!isPrimeCustomer && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-800">
          <span className="flex items-center gap-2">
            <Crown size={16} /> Showing up to 5 service providers. Upgrade to Prime to search every service provider.
          </span>
          <button
            onClick={() => setShowPrimeModal(true)}
            className="shrink-0 font-semibold underline-offset-2 hover:underline"
          >
            Upgrade
          </button>
        </div>
      )}

      <VendorFilters filters={filters} onChange={setFilters} />

      <AdSlot ads={searchAds} className="mt-6 h-20 w-full rounded-2xl sm:h-28" />

      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl bg-neutral-100" />
            ))}
          </div>
        ) : !vendors || vendors.length === 0 ? (
          <EmptyState icon={SearchX} title="No service providers found" description="Try widening your filters — location, budget, or rating." />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.map((vendor) => (
              <VendorCard key={vendor.id} vendor={vendor} />
            ))}
          </div>
        )}
      </div>

      <PrimeMembershipModal isOpen={showPrimeModal} onClose={() => setShowPrimeModal(false)} />
    </div>
  );
}
