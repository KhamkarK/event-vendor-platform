import { Building2, Facebook, Globe, Hash, Instagram, LifeBuoy, Map, Mail, MapPin, Phone, ShieldCheck, Star, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { Modal } from "@/components/common/Modal";
import { ALL_TALUKAS, TALUKAS_BY_DISTRICT, type VendorDistrict } from "@/constants/vendorDistricts";
import { updateVendorProfile } from "@/features/auth/authApi";
import { useAuthStore } from "@/store/authStore";
import type { User } from "@/types/user";

interface AccountDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-50 text-neutral-400">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">{label}</p>
        <p className="truncate text-sm font-medium text-neutral-800">{value}</p>
      </div>
    </div>
  );
}

/** Everything the person entered at registration — the account fields every
 * role has, plus the full vendor-profile block for vendors. Pulled straight
 * from the already-loaded auth user, no extra API call. Shared by the mobile
 * AccountDetailsModal (below) and the desktop AccountDetailsDropdown. */
const MAX_DESCRIPTION_WORDS = 200;
const SUPPORT_EMAIL = "Sohallasetu@gmail.com";

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Instagram/Facebook/Website are fixed positions within the existing
 * `profile_urls` list ([0]/[1]/[2] — no schema change), plus the separate
 * `location_map_url` field, all edited together as one group. If an earlier
 * slot is left blank while a later one is filled, the backend compacts
 * blanks out of `profile_urls`, so the saved values can shift up a slot on
 * the next load — filling the fields in order (Instagram, then Facebook,
 * then Website) avoids this. */
function ProfileLinksField({ profile }: { profile: NonNullable<User["vendor_profile"]> }) {
  const updateUser = useAuthStore((state) => state.updateUser);
  const savedUrls = profile.profile_urls ?? [];
  const savedMapUrl = profile.location_map_url ?? "";
  const [editing, setEditing] = useState(false);
  const [urls, setUrls] = useState<string[]>([savedUrls[0] ?? "", savedUrls[1] ?? "", savedUrls[2] ?? ""]);
  const [mapUrl, setMapUrl] = useState(savedMapUrl);

  const mutation = useMutation({
    mutationFn: (payload: { profile_urls: string[]; location_map_url: string | null }) => updateVendorProfile(payload),
    onSuccess: (updated) => {
      updateUser({ vendor_profile: updated.vendor_profile });
      const updatedUrls = updated.vendor_profile?.profile_urls ?? [];
      setUrls([updatedUrls[0] ?? "", updatedUrls[1] ?? "", updatedUrls[2] ?? ""]);
      setMapUrl(updated.vendor_profile?.location_map_url ?? "");
      toast.success("Profile links updated");
      setEditing(false);
    },
    onError: (error: any) => {
      const detail = error?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Could not update profile links");
    },
  });

  const handleSave = () => {
    const cleanedUrls = urls.map((url) => url.trim());
    const cleanedMapUrl = mapUrl.trim();
    if ([...cleanedUrls, cleanedMapUrl].some((url) => url && !/^https?:\/\//i.test(url))) {
      toast.error("Each link must start with http:// or https://");
      return;
    }
    mutation.mutate({ profile_urls: cleanedUrls, location_map_url: cleanedMapUrl || null });
  };

  const handleCancel = () => {
    setUrls([savedUrls[0] ?? "", savedUrls[1] ?? "", savedUrls[2] ?? ""]);
    setMapUrl(savedMapUrl);
    setEditing(false);
  };

  if (!editing) {
    return (
      <div className="flex items-start justify-between gap-3 py-2">
        <div className="min-w-0 flex-1 divide-y divide-neutral-100">
          <Row icon={<Instagram size={15} />} label="Instagram" value={urls[0] || "Not set"} />
          <Row icon={<Facebook size={15} />} label="Facebook" value={urls[1] || "Not set"} />
          <Row icon={<Globe size={15} />} label="Website" value={urls[2] || "Not set"} />
          <Row icon={<Map size={15} />} label="Location map" value={mapUrl || "Not set"} />
        </div>
        <button onClick={() => setEditing(true)} className="mt-3 shrink-0 text-xs font-semibold text-brand-500 hover:underline">
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="py-2">
      <p className="mb-1.5 text-sm font-medium text-neutral-700">Profile links</p>
      <div className="flex flex-col gap-2">
        <Input
          label="Instagram"
          placeholder="https://instagram.com/yourbusiness"
          value={urls[0]}
          onChange={(e) => setUrls((current) => [e.target.value, current[1], current[2]])}
        />
        <Input
          label="Facebook"
          placeholder="https://facebook.com/yourbusiness"
          value={urls[1]}
          onChange={(e) => setUrls((current) => [current[0], e.target.value, current[2]])}
        />
        <Input
          label="Website"
          placeholder="https://yourbusiness.com"
          value={urls[2]}
          onChange={(e) => setUrls((current) => [current[0], current[1], e.target.value])}
        />
        <Input label="Location map" placeholder="https://maps.google.com/?q=..." value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} />
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="button" isLoading={mutation.isPending} onClick={handleSave}>
          Save
        </Button>
        <Button type="button" variant="secondary" onClick={handleCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** Lets a vendor write a free-text "about myself" blurb — their services and
 * a bit about themselves — shown to customers on VendorDetailPage when they
 * open this provider's detail page. Unrelated to a package's own
 * description (VendorPackage.description, edited in PackageManager.tsx) —
 * this is the vendor's own profile bio, stored in VendorProfile.description.
 * Capped at 200 words (also enforced server-side by VendorProfileUpdate, so
 * this is a UX nicety, not the only guard). Optional, same as today — an
 * empty value just shows "Not set". Same in-place edit/save/cancel pattern
 * as ProfileLinksField above. */
function AboutMyselfField({ profile }: { profile: NonNullable<User["vendor_profile"]> }) {
  const updateUser = useAuthStore((state) => state.updateUser);
  const saved = profile.description ?? "";
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(saved);
  const wordCount = countWords(text);
  const overLimit = wordCount > MAX_DESCRIPTION_WORDS;

  const mutation = useMutation({
    mutationFn: (description: string) => updateVendorProfile({ description: description.trim() || null }),
    onSuccess: (updated) => {
      updateUser({ vendor_profile: updated.vendor_profile });
      setText(updated.vendor_profile?.description ?? "");
      toast.success("About myself updated");
      setEditing(false);
    },
    onError: (error: any) => {
      const detail = error?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Could not update about myself");
    },
  });

  if (!editing) {
    return (
      <div className="flex items-start justify-between gap-3 py-2">
        <Row icon={<UserIcon size={15} />} label="About myself" value={saved || "Not set"} />
        <button onClick={() => setEditing(true)} className="mt-3 shrink-0 text-xs font-semibold text-brand-500 hover:underline">
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="py-2">
      <p className="mb-1.5 text-sm font-medium text-neutral-700">About myself — your services and a bit about yourself</p>
      <textarea
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tell customers what you offer and a bit about yourself…"
        className={`w-full rounded-xl border bg-white px-4 py-2.5 text-sm text-neutral-900 outline-none transition-all duration-150 placeholder:text-neutral-400 focus:ring-4 focus:ring-brand-100 ${
          overLimit ? "border-red-300 focus:border-red-400" : "border-neutral-200 focus:border-brand-400"
        }`}
      />
      <p className={`mt-1 text-xs font-medium ${overLimit ? "text-red-500" : "text-neutral-400"}`}>
        {wordCount} / {MAX_DESCRIPTION_WORDS} words
      </p>
      <div className="mt-3 flex gap-2">
        <Button type="button" isLoading={mutation.isPending} disabled={overLimit} onClick={() => mutation.mutate(text)}>
          Save
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setText(saved);
            setEditing(false);
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** Lets a vendor pick which talukas within their district (see `location`,
 * set at signup) they serve — shown to customers as "Also serves" on
 * VendorCard/VendorDetailPage. Stored in the same `service_locations` field
 * as before; falls back to the full combined taluka list for any vendor
 * registered before districts existed, whose `location` isn't one of the 3
 * known districts, so they're never left with an empty list to edit. Same
 * in-place edit/save/cancel pattern as ProfileLinksField above. At least one
 * taluka is required, same as at signup. */
function TalukaField({ profile }: { profile: NonNullable<User["vendor_profile"]> }) {
  const updateUser = useAuthStore((state) => state.updateUser);
  const saved = profile.service_locations ?? [];
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<string[]>(saved);
  const options = TALUKAS_BY_DISTRICT[profile.location as VendorDistrict] ?? ALL_TALUKAS;

  const mutation = useMutation({
    mutationFn: (locations: string[]) => updateVendorProfile({ service_locations: locations }),
    onSuccess: (updated) => {
      updateUser({ vendor_profile: updated.vendor_profile });
      setSelected(updated.vendor_profile?.service_locations ?? []);
      toast.success("Taluka updated");
      setEditing(false);
    },
    onError: (error: any) => {
      const detail = error?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Could not update taluka");
    },
  });

  const toggle = (taluka: string) => {
    setSelected((current) => (current.includes(taluka) ? current.filter((t) => t !== taluka) : [...current, taluka]));
  };

  if (!editing) {
    return (
      <div className="flex items-start justify-between gap-3 py-2">
        <Row icon={<MapPin size={15} />} label="Taluka" value={saved.length ? saved.join(", ") : "Not set"} />
        <button onClick={() => setEditing(true)} className="mt-3 shrink-0 text-xs font-semibold text-brand-500 hover:underline">
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="py-2">
      <p className="mb-1.5 text-sm font-medium text-neutral-700">Taluka — select every taluka you serve</p>
      <div className="flex flex-wrap gap-2">
        {options.map((taluka) => {
          const active = selected.includes(taluka);
          return (
            <button
              key={taluka}
              type="button"
              onClick={() => toggle(taluka)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active ? "border-brand-400 bg-brand-50 text-brand-700" : "border-neutral-200 text-neutral-600 hover:border-neutral-300"
              }`}
            >
              {taluka}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="button" isLoading={mutation.isPending} disabled={selected.length === 0} onClick={() => mutation.mutate(selected)}>
          Save
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setSelected(saved);
            setEditing(false);
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function AccountDetailsContent({ user }: { user: User }) {
  const profile = user.vendor_profile;

  return (
    <>
      <div className="divide-y divide-neutral-100">
        <Row icon={<UserIcon size={15} />} label="Full name" value={user.full_name} />
        <Row icon={<UserIcon size={15} />} label="Username" value={user.username} />
        <Row
          icon={<Hash size={15} />}
          label={user.role === "vendor" ? "Service Provider ID" : "Customer ID"}
          value={user.unique_number}
        />
        <Row icon={<Mail size={15} />} label="Email" value={user.email} />
        <Row icon={<Phone size={15} />} label="Mobile" value={user.mobile} />
        <Row
          icon={<ShieldCheck size={15} />}
          label="Member since"
          value={new Date(user.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}
        />
        <Row
          icon={<LifeBuoy size={15} />}
          label="Customer Support"
          value={
            <a href={`mailto:${SUPPORT_EMAIL}`} className="text-brand-600 hover:underline">
              {SUPPORT_EMAIL}
            </a>
          }
        />
      </div>

      {profile && (
        <>
          <p className="mb-1 mt-5 text-xs font-bold uppercase tracking-wider text-neutral-400">Business details</p>
          <div className="divide-y divide-neutral-100">
            <Row icon={<Building2 size={15} />} label="Business name" value={profile.business_name} />
            <Row icon={<Building2 size={15} />} label="Category" value={profile.category} />
            <Row icon={<MapPin size={15} />} label="Location" value={profile.location} />
            <TalukaField profile={profile} />
            <AboutMyselfField profile={profile} />
            <ProfileLinksField profile={profile} />
            <Row
              icon={<Star size={15} />}
              label="Rating"
              value={`${profile.rating_avg.toFixed(1)} (${profile.rating_count} review${profile.rating_count === 1 ? "" : "s"})`}
            />
            <Row icon={<ShieldCheck size={15} />} label="Commission rate" value={`${profile.commission_rate}%`} />
            <Row
              icon={<ShieldCheck size={15} />}
              label="Approval status"
              value={profile.is_blocked ? "Blocked" : profile.is_approved ? "Approved" : "Pending approval"}
            />
          </div>
        </>
      )}
    </>
  );
}

/** Mobile presentation of the account chip's details: the shared Modal
 * (centered dialog), used by the hamburger-menu trigger. See
 * AccountDetailsDropdown for the desktop chip's anchored-below-the-button
 * presentation of the same content. */
export function AccountDetailsModal({ isOpen, onClose, user }: AccountDetailsModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Your details" maxWidthClassName="max-w-md">
      <AccountDetailsContent user={user} />
    </Modal>
  );
}
