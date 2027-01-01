export type UserRole = "customer" | "vendor" | "admin";

export interface VendorProfile {
  id: number;
  business_name: string;
  category: string;
  description: string | null;
  location: string | null;
  /** Other towns (besides `location`, their primary/home base) this vendor also serves — shown to customers as "Also serves". */
  service_locations?: string[] | null;
  /** Instagram/website link the vendor sets themselves — shown to customers on the search card below the contact number. */
  profile_url?: string | null;
  /** Fixed 3-slot list — shown to customers on the search card and the vendor detail page: [0]=Instagram, [1]=Facebook, [2]=Website. */
  profile_urls?: string[] | null;
  /** Google Maps (or similar) link to the vendor's location. */
  location_map_url?: string | null;
  documents: string[] | null;
  commission_rate: number;
  rating_avg: number;
  rating_count: number;
  is_approved: boolean;
  is_blocked: boolean;
  is_featured: boolean;
  /** The date this vendor's Premium grant ends — null if none is active. */
  featured_until?: string | null;
  featured_requested: boolean;
  created_at: string;
  /** Only present on admin endpoints (Vendor Management, Commissions) — who actually registered as this vendor. */
  owner_full_name?: string;
  owner_username?: string;
  owner_email?: string | null;
  owner_mobile?: string | null;
  /** Only present on admin endpoints — the registrant's Service Provider ID (see User.unique_number). */
  owner_unique_number?: number | null;
}

export interface User {
  id: number;
  username: string;
  full_name: string;
  email: string | null;
  mobile: string | null;
  role: UserRole;
  is_active: boolean;
  is_prime: boolean;
  prime_requested: boolean;
  created_at: string;
  vendor_profile: VendorProfile | null;
  /** Permanent account number — 1000+ for customers, 2000+ for service providers. Null for admin accounts. */
  unique_number: number | null;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}
