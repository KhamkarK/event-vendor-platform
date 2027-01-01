import { DndContext, type DragEndEvent, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { BarChart3, Ban, CalendarDays, Coins, Crown, GripVertical, KeyRound, LayoutDashboard, LogIn, Megaphone, ShieldCheck, Sliders, Star, Trash2, Users } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import { MehendiCorner } from "@/assets/MehendiCorner";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { Modal } from "@/components/common/Modal";
import { RangoliSpinner } from "@/components/common/RangoliSpinner";
import { Sidebar, type SidebarLink } from "@/components/layout/Sidebar";
import {
  approveVendor,
  blockVendor,
  deleteVendor,
  impersonateVendor,
  listAllVendors,
  setFeatured,
  unblockVendor,
} from "@/features/admin/adminApi";
import { VendorAvailabilityModal } from "@/features/admin/VendorAvailabilityModal";
import { useAuthStore } from "@/store/authStore";
import type { VendorProfile } from "@/types/user";

const sidebarLinks: SidebarLink[] = [
  { label: "Overview", to: "/admin", icon: LayoutDashboard, end: true },
  { label: "Service Providers", to: "/admin/vendors", icon: ShieldCheck },
  { label: "Customers", to: "/admin/customers", icon: Users },
  { label: "Commissions", to: "/admin/commissions", icon: Sliders },
  { label: "Advertisements", to: "/admin/advertisements", icon: Megaphone },
  { label: "Metal Rates", to: "/admin/metal-rates", icon: Coins },
  { label: "Reports", to: "/admin/reports", icon: BarChart3 },
  { label: "Reset Passwords", to: "/admin/reset-password", icon: KeyRound },
];

type ColumnId = "pending" | "approved" | "blocked";

const columnMeta: Record<ColumnId, { title: string; tint: string }> = {
  pending: { title: "Pending", tint: "bg-amber-50 border-amber-200" },
  approved: { title: "Approved", tint: "bg-emerald-50 border-emerald-200" },
  blocked: { title: "Blocked", tint: "bg-red-50 border-red-200" },
};

function columnOf(vendor: VendorProfile): ColumnId {
  if (vendor.is_blocked) return "blocked";
  if (vendor.is_approved) return "approved";
  return "pending";
}

function VendorDragCard({
  vendor,
  onViewAvailability,
  onDelete,
  onImpersonate,
}: {
  vendor: VendorProfile;
  onViewAvailability: (vendor: VendorProfile) => void;
  onDelete: (vendor: VendorProfile) => void;
  onImpersonate: (vendor: VendorProfile) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: vendor.id });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 20 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 rounded-xl border border-neutral-100 bg-white p-3 shadow-card ${isDragging ? "opacity-50" : ""}`}
    >
      <button {...attributes} {...listeners} className="cursor-grab touch-none text-neutral-300 hover:text-neutral-500 active:cursor-grabbing">
        <GripVertical size={16} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-neutral-800">{vendor.business_name}</p>
        {vendor.owner_full_name && (
          <p className="truncate text-xs text-neutral-400">Registered by {vendor.owner_full_name}</p>
        )}
        {vendor.owner_unique_number != null && (
          <p className="truncate text-xs text-neutral-400">Service Provider ID {vendor.owner_unique_number}</p>
        )}
        <p className="truncate text-xs text-neutral-500">{vendor.category}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
          <Star size={11} className="fill-accent-400 text-accent-400" /> {vendor.rating_avg.toFixed(1)} · {vendor.commission_rate}%
        </p>
        {vendor.featured_requested && !vendor.is_featured && (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-700">
            <Crown size={10} /> Requested
          </span>
        )}
        {vendor.is_featured && vendor.featured_until && (
          <p className="mt-1 text-[10px] font-medium text-accent-600">Premium until {vendor.featured_until}</p>
        )}
      </div>
      <button
        onClick={() => onViewAvailability(vendor)}
        className="shrink-0 rounded-full p-1.5 text-neutral-300 transition-colors hover:bg-neutral-100 hover:text-brand-600"
        aria-label={`View ${vendor.business_name}'s availability`}
        title="View availability"
      >
        <CalendarDays size={16} />
      </button>
      <button
        onClick={() => onImpersonate(vendor)}
        className="shrink-0 rounded-full p-1.5 text-neutral-300 transition-colors hover:bg-brand-50 hover:text-brand-600"
        aria-label={`Log in as ${vendor.business_name}`}
        title="Log in as this service provider"
      >
        <LogIn size={16} />
      </button>
      <button
        onClick={() => onDelete(vendor)}
        className="shrink-0 rounded-full p-1.5 text-neutral-300 transition-colors hover:bg-red-50 hover:text-red-600"
        aria-label={`Delete ${vendor.business_name}`}
        title="Delete service provider"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

function KanbanColumn({
  id,
  vendors,
  onViewAvailability,
  onDelete,
  onImpersonate,
}: {
  id: ColumnId;
  vendors: VendorProfile[];
  onViewAvailability: (vendor: VendorProfile) => void;
  onDelete: (vendor: VendorProfile) => void;
  onImpersonate: (vendor: VendorProfile) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const meta = columnMeta[id];

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[200px] flex-1 flex-col gap-2 rounded-2xl border-2 border-dashed p-3 transition-colors ${meta.tint} ${
        isOver ? "ring-2 ring-brand-300" : ""
      }`}
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <p className="text-xs font-bold uppercase tracking-wide text-neutral-600">{meta.title}</p>
        <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold text-neutral-500">{vendors.length}</span>
      </div>
      {vendors.length === 0 ? (
        <p className="px-1 py-6 text-center text-xs text-neutral-400">Drag a service provider here</p>
      ) : (
        vendors.map((vendor) => (
          <VendorDragCard
            key={vendor.id}
            vendor={vendor}
            onViewAvailability={onViewAvailability}
            onDelete={onDelete}
            onImpersonate={onImpersonate}
          />
        ))
      )}
    </div>
  );
}

// Premium tier: a separate drag board scoped to approved, unblocked vendors only —
// reuses the existing (previously unused) is_featured flag via the existing
// setFeatured() API function, rather than the approve/block Kanban above.
type FeatureColumnId = "standard" | "premium";

const featureColumnMeta: Record<FeatureColumnId, { title: string; tint: string }> = {
  standard: { title: "Standard", tint: "bg-neutral-50 border-neutral-200" },
  premium: { title: "Premium", tint: "bg-accent-50 border-accent-200" },
};

function columnOfFeature(vendor: VendorProfile): FeatureColumnId {
  return vendor.is_featured ? "premium" : "standard";
}

function FeatureKanbanColumn({
  id,
  vendors,
  onViewAvailability,
  onDelete,
  onImpersonate,
}: {
  id: FeatureColumnId;
  vendors: VendorProfile[];
  onViewAvailability: (vendor: VendorProfile) => void;
  onDelete: (vendor: VendorProfile) => void;
  onImpersonate: (vendor: VendorProfile) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const meta = featureColumnMeta[id];

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[200px] flex-1 flex-col gap-2 rounded-2xl border-2 border-dashed p-3 transition-colors ${meta.tint} ${
        isOver ? "ring-2 ring-brand-300" : ""
      }`}
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-600">
          {id === "premium" && <Crown size={12} className="text-accent-500" />}
          {meta.title}
        </p>
        <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold text-neutral-500">{vendors.length}</span>
      </div>
      {vendors.length === 0 ? (
        <p className="px-1 py-6 text-center text-xs text-neutral-400">Drag a service provider here</p>
      ) : (
        vendors.map((vendor) => (
          <VendorDragCard
            key={vendor.id}
            vendor={vendor}
            onViewAvailability={onViewAvailability}
            onDelete={onDelete}
            onImpersonate={onImpersonate}
          />
        ))
      )}
    </div>
  );
}

/** Shown when an admin drags a vendor into the Premium column — Premium now
 * requires an end date (see AdminService.set_featured), after which the
 * vendor automatically reverts to Standard with no further action needed. */
function PremiumEndDateModal({
  vendor,
  onClose,
  onConfirm,
  isSubmitting,
}: {
  vendor: VendorProfile | null;
  onClose: () => void;
  onConfirm: (featuredUntil: string) => void;
  isSubmitting: boolean;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [featuredUntil, setFeaturedUntil] = useState(todayStr);

  return (
    <Modal isOpen={!!vendor} onClose={onClose} title="Set Premium end date" maxWidthClassName="max-w-sm">
      {vendor && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-neutral-600">
            Mark <span className="font-semibold">{vendor.business_name}</span> as Premium until:
          </p>
          <Input type="date" min={todayStr} value={featuredUntil} onChange={(e) => setFeaturedUntil(e.target.value)} />
          <div className="flex gap-2">
            <Button type="button" isLoading={isSubmitting} onClick={() => onConfirm(featuredUntil)}>
              Confirm
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function VendorApprovalPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const startImpersonation = useAuthStore((s) => s.startImpersonation);
  const { data: vendors, isLoading } = useQuery({ queryKey: ["admin-vendors"], queryFn: listAllVendors });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const [availabilityVendor, setAvailabilityVendor] = useState<VendorProfile | null>(null);
  const [premiumDragVendor, setPremiumDragVendor] = useState<VendorProfile | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-vendors"] });

  const approveMutation = useMutation({
    mutationFn: approveVendor,
    onSuccess: () => {
      invalidate();
      toast.success("Service provider approved");
    },
  });
  const blockMutation = useMutation({
    mutationFn: blockVendor,
    onSuccess: () => {
      invalidate();
      toast.success("Service provider blocked");
    },
  });
  const unblockMutation = useMutation({
    mutationFn: unblockVendor,
    onSuccess: () => {
      invalidate();
      toast.success("Service provider unblocked");
    },
  });
  const featureMutation = useMutation({
    mutationFn: ({ id, featured, featuredUntil }: { id: number; featured: boolean; featuredUntil?: string }) =>
      setFeatured(id, featured, featuredUntil),
    onSuccess: (_, { featured }) => {
      invalidate();
      setPremiumDragVendor(null);
      toast.success(featured ? "Service provider marked Premium" : "Service provider moved back to Standard");
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.detail ?? "Could not update Premium status");
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteVendor,
    onSuccess: () => {
      invalidate();
      toast.success("Service provider deleted");
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.detail ?? "Could not delete service provider");
    },
  });

  const handleDelete = (vendor: VendorProfile) => {
    if (
      window.confirm(
        `Delete ${vendor.business_name}? This permanently removes their account, packages, reviews, and bookings. This cannot be undone.`
      )
    ) {
      deleteMutation.mutate(vendor.id);
    }
  };

  const impersonateMutation = useMutation({
    mutationFn: impersonateVendor,
    onSuccess: (auth) => {
      startImpersonation(auth);
      toast.success(`Logged in as ${auth.user.vendor_profile?.business_name ?? auth.user.full_name}`);
      navigate("/vendor-dashboard");
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.detail ?? "Could not log in as this service provider");
    },
  });

  const handleImpersonate = (vendor: VendorProfile) => {
    if (window.confirm(`Log in as ${vendor.business_name}? You'll see the app exactly as they do until you exit.`)) {
      impersonateMutation.mutate(vendor.id);
    }
  };

  const columns: Record<ColumnId, VendorProfile[]> = { pending: [], approved: [], blocked: [] };
  (vendors ?? []).forEach((v) => columns[columnOf(v)].push(v));

  const activeVendors = (vendors ?? []).filter((v) => v.is_approved && !v.is_blocked);
  const featureColumns: Record<FeatureColumnId, VendorProfile[]> = { standard: [], premium: [] };
  activeVendors.forEach((v) => featureColumns[columnOfFeature(v)].push(v));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const vendorId = Number(active.id);
    const vendor = (vendors ?? []).find((v) => v.id === vendorId);
    if (!vendor) return;

    const from = columnOf(vendor);
    const to = over.id as ColumnId;
    if (from === to) return;

    if (to === "blocked") {
      blockMutation.mutate(vendorId);
    } else if (to === "approved") {
      if (from === "pending") approveMutation.mutate(vendorId);
      else if (from === "blocked") unblockMutation.mutate(vendorId);
    } else if (to === "pending") {
      if (from === "blocked") unblockMutation.mutate(vendorId);
      else toast.error("An approved service provider can't be moved back to pending here.");
    }
  };

  const handleFeatureDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const vendorId = Number(active.id);
    const vendor = activeVendors.find((v) => v.id === vendorId);
    if (!vendor) return;

    const from = columnOfFeature(vendor);
    const to = over.id as FeatureColumnId;
    if (from === to) return;

    if (to === "premium") {
      // Premium requires an end date — collect it in a modal before applying.
      setPremiumDragVendor(vendor);
    } else {
      featureMutation.mutate({ id: vendorId, featured: false });
    }
  };

  return (
    <div className="flex gap-8">
      <Sidebar title="Admin" links={sidebarLinks} />
      <div className="flex-1">
        <div className="relative">
          <MehendiCorner className="pointer-events-none absolute -right-1 -top-2 h-10 w-10 text-brand-200" />
          <h1 className="text-2xl font-extrabold text-neutral-900">Service Provider Management</h1>
          <p className="mt-1 text-sm text-neutral-500">Drag a service provider between columns to approve, block, or reinstate them.</p>
        </div>

        <div className="mt-6">
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <RangoliSpinner label="Loading service providers…" />
            </div>
          ) : !vendors || vendors.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-neutral-200 text-sm text-neutral-400">
              No service providers yet — they&apos;ll appear here once they sign up.
            </div>
          ) : (
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-4 sm:flex-row"
              >
                <KanbanColumn
                  id="pending"
                  vendors={columns.pending}
                  onViewAvailability={setAvailabilityVendor}
                  onDelete={handleDelete}
                  onImpersonate={handleImpersonate}
                />
                <KanbanColumn
                  id="approved"
                  vendors={columns.approved}
                  onViewAvailability={setAvailabilityVendor}
                  onDelete={handleDelete}
                  onImpersonate={handleImpersonate}
                />
                <KanbanColumn
                  id="blocked"
                  vendors={columns.blocked}
                  onViewAvailability={setAvailabilityVendor}
                  onDelete={handleDelete}
                  onImpersonate={handleImpersonate}
                />
              </motion.div>
            </DndContext>
          )}
        </div>

        <div className="mt-10">
          <h2 className="flex items-center gap-1.5 text-lg font-bold text-neutral-900">
            <Crown size={16} className="text-accent-500" /> Premium Service Providers
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            Drag an approved service provider into Premium to feature them (only approved, unblocked service providers are eligible).
          </p>

          <div className="mt-4">
            {isLoading ? (
              <div className="flex h-64 items-center justify-center">
                <RangoliSpinner label="Loading service providers…" />
              </div>
            ) : activeVendors.length === 0 ? (
              <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-neutral-200 text-sm text-neutral-400">
                No approved service providers yet — approve a service provider above to feature them here.
              </div>
            ) : (
              <DndContext sensors={sensors} onDragEnd={handleFeatureDragEnd}>
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col gap-4 sm:flex-row"
                >
                  <FeatureKanbanColumn
                    id="standard"
                    vendors={featureColumns.standard}
                    onViewAvailability={setAvailabilityVendor}
                    onDelete={handleDelete}
                    onImpersonate={handleImpersonate}
                  />
                  <FeatureKanbanColumn
                    id="premium"
                    vendors={featureColumns.premium}
                    onViewAvailability={setAvailabilityVendor}
                    onDelete={handleDelete}
                    onImpersonate={handleImpersonate}
                  />
                </motion.div>
              </DndContext>
            )}
          </div>
        </div>
      </div>

      <VendorAvailabilityModal
        isOpen={!!availabilityVendor}
        onClose={() => setAvailabilityVendor(null)}
        vendor={availabilityVendor}
      />

      <PremiumEndDateModal
        vendor={premiumDragVendor}
        onClose={() => setPremiumDragVendor(null)}
        onConfirm={(featuredUntil) => {
          if (premiumDragVendor) featureMutation.mutate({ id: premiumDragVendor.id, featured: true, featuredUntil });
        }}
        isSubmitting={featureMutation.isPending}
      />
    </div>
  );
}
