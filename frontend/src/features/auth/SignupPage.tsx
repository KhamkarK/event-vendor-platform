import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Briefcase, Building2, CreditCard, FileText, Mail, MapPin, Phone, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";

import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { HERO_IMAGE_URL } from "@/constants/heroImage";
import { VENDOR_CATEGORIES } from "@/constants/vendorCategories";
import { TALUKAS_BY_DISTRICT, VENDOR_DISTRICTS, type VendorDistrict } from "@/constants/vendorDistricts";
import { signupRequest } from "@/features/auth/authApi";
import { useAuthStore } from "@/store/authStore";
import type { UserRole } from "@/types/user";

// Standard Indian PAN (10 chars, e.g. ABCDE1234F) and GSTIN (15 chars) formats
// — same rule enforced server-side in SignupRequest.
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[A-Z0-9]{1}$/;

const schema = z
  .object({
    full_name: z.string().min(2, "Enter your full name"),
    username: z.string().min(3, "At least 3 characters"),
    email: z.string().email("Invalid email").optional().or(z.literal("")),
    mobile: z.string().optional().or(z.literal("")),
    password: z.string().min(8, "At least 8 characters"),
    role: z.enum(["customer", "vendor"]),
    business_name: z.string().optional(),
    category: z.string().optional(),
    location: z.string().optional(),
    service_locations: z.array(z.string()).optional(),
    pan_number: z.string().optional(),
    gst_number: z.string().optional(),
  })
  .refine((data) => data.role !== "vendor" || !!data.business_name, {
    message: "Business name is required for service providers",
    path: ["business_name"],
  })
  .refine((data) => data.role !== "vendor" || !!data.category, {
    message: "Category is required for service providers",
    path: ["category"],
  })
  .refine((data) => data.role !== "vendor" || !!data.location, {
    message: "Location is required for service providers",
    path: ["location"],
  })
  .refine((data) => data.role !== "vendor" || !!(data.service_locations && data.service_locations.length > 0), {
    message: "Select at least one taluka",
    path: ["service_locations"],
  })
  .refine((data) => data.role !== "vendor" || !!data.email, {
    message: "Email is required for service providers",
    path: ["email"],
  })
  .refine((data) => data.role !== "vendor" || !!data.mobile, {
    message: "Mobile is required for service providers",
    path: ["mobile"],
  })
  .refine((data) => data.role !== "vendor" || !!data.pan_number, {
    message: "PAN number is required for service providers",
    path: ["pan_number"],
  })
  .refine((data) => !data.pan_number || PAN_REGEX.test(data.pan_number.toUpperCase()), {
    message: "Enter a valid PAN number, e.g. ABCDE1234F",
    path: ["pan_number"],
  })
  .refine((data) => !data.gst_number || GST_REGEX.test(data.gst_number.toUpperCase()), {
    message: "Enter a valid 15-character GST number",
    path: ["gst_number"],
  });

type FormValues = z.infer<typeof schema>;

const roleOptions: { value: UserRole; label: string; description: string }[] = [
  { value: "customer", label: "Plan an event", description: "Create events & book service providers" },
  { value: "vendor", label: "I'm a Service Provider", description: "List packages & manage bookings" },
];

export function SignupPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [role, setRole] = useState<UserRole>("customer");
  const [selectedTalukas, setSelectedTalukas] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { role: "customer", service_locations: [] } });

  const selectRole = (value: UserRole) => {
    setRole(value);
    setValue("role", value as "customer" | "vendor");
  };

  const toggleTaluka = (taluka: string) => {
    setSelectedTalukas((current) => {
      const next = current.includes(taluka) ? current.filter((t) => t !== taluka) : [...current, taluka];
      setValue("service_locations", next);
      return next;
    });
  };

  const locationField = register("location");
  const handleDistrictChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    locationField.onChange(e);
    setSelectedTalukas([]);
    setValue("service_locations", []);
  };

  const onSubmit = async (values: FormValues) => {
    try {
      const auth = await signupRequest({
        ...values,
        email: values.email || undefined,
        mobile: values.mobile || undefined,
        pan_number: values.pan_number || undefined,
        gst_number: values.gst_number || undefined,
      });
      setSession(auth);
      toast.success(`Welcome to SOHALLASETU, ${auth.user.full_name.split(" ")[0]}!`);
      const redirectByRole = { customer: "/vendors", vendor: "/vendor-dashboard", admin: "/admin" } as const;
      navigate(redirectByRole[auth.user.role]);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail ?? "Could not create your account");
    }
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-neutral-900 bg-cover bg-center px-4 py-10"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(20,12,10,0.55), rgba(20,12,10,0.7)), url(${HERO_IMAGE_URL})`,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="accent-bar-top w-full max-w-lg overflow-hidden rounded-2xl2 bg-white p-8 shadow-2xl"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="/logo.png" alt="SohallaSetu" className="mb-3 h-16 w-auto" />
          <h1 className="text-2xl font-extrabold text-neutral-900">Create your account</h1>
          <p className="mt-1 text-sm text-neutral-500">Plan events smarter, or grow your service provider business</p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3">
          {roleOptions.map((option) => (
            <button
              type="button"
              key={option.value}
              onClick={() => selectRole(option.value)}
              className={`rounded-xl border p-3 text-left transition-all ${
                role === option.value ? "border-brand-400 bg-brand-50 ring-2 ring-brand-100" : "border-neutral-200 hover:border-neutral-300"
              }`}
            >
              <p className="text-sm font-semibold text-neutral-800">{option.label}</p>
              <p className="text-xs text-neutral-500">{option.description}</p>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Input label="Full name" icon={<UserIcon size={16} />} error={errors.full_name?.message} {...register("full_name")} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Username" error={errors.username?.message} {...register("username")} />
            <Input label="Password" type="password" error={errors.password?.message} {...register("password")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={role === "vendor" ? "Email" : "Email (optional)"}
              icon={<Mail size={16} />}
              error={errors.email?.message}
              {...register("email")}
            />
            <Input
              label={role === "vendor" ? "Mobile" : "Mobile (optional)"}
              icon={<Phone size={16} />}
              error={errors.mobile?.message}
              {...register("mobile")}
            />
          </div>

          {role === "vendor" && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="grid grid-cols-2 gap-3">
              <Input
                label="Business name"
                icon={<Building2 size={16} />}
                error={errors.business_name?.message}
                {...register("business_name")}
              />
              <div className="w-full">
                <label className="mb-1.5 block text-sm font-medium text-neutral-700">Category</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
                    <Briefcase size={16} />
                  </span>
                  <select
                    defaultValue=""
                    className={`w-full appearance-none rounded-xl border bg-white py-2.5 pl-10 pr-4 text-sm text-neutral-900 outline-none transition-all duration-150 focus:ring-4 focus:ring-brand-100 ${
                      errors.category ? "border-red-300 focus:border-red-400" : "border-neutral-200 focus:border-brand-400"
                    }`}
                    {...register("category")}
                  >
                    <option value="" disabled>
                      Select a category
                    </option>
                    {VENDOR_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
                {errors.category?.message && <p className="mt-1 text-xs font-medium text-red-500">{errors.category.message}</p>}
              </div>
              <div className="col-span-2 w-full">
                <label className="mb-1.5 block text-sm font-medium text-neutral-700">Location</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
                    <MapPin size={16} />
                  </span>
                  <select
                    defaultValue=""
                    className={`w-full appearance-none rounded-xl border bg-white py-2.5 pl-10 pr-4 text-sm text-neutral-900 outline-none transition-all duration-150 focus:ring-4 focus:ring-brand-100 ${
                      errors.location ? "border-red-300 focus:border-red-400" : "border-neutral-200 focus:border-brand-400"
                    }`}
                    {...locationField}
                    onChange={handleDistrictChange}
                  >
                    <option value="" disabled>
                      Select a location
                    </option>
                    {VENDOR_DISTRICTS.map((district) => (
                      <option key={district} value={district}>
                        {district}
                      </option>
                    ))}
                  </select>
                </div>
                {errors.location?.message && <p className="mt-1 text-xs font-medium text-red-500">{errors.location.message}</p>}
              </div>
              {watch("location") && (
                <div className="col-span-2 w-full">
                  <label className="mb-1.5 block text-sm font-medium text-neutral-700">Taluka</label>
                  <div className="flex flex-wrap gap-2">
                    {(TALUKAS_BY_DISTRICT[watch("location") as VendorDistrict] ?? []).map((taluka) => {
                      const active = selectedTalukas.includes(taluka);
                      return (
                        <button
                          type="button"
                          key={taluka}
                          onClick={() => toggleTaluka(taluka)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active ? "border-brand-400 bg-brand-50 text-brand-700" : "border-neutral-200 text-neutral-600 hover:border-neutral-300"
                          }`}
                        >
                          {taluka}
                        </button>
                      );
                    })}
                  </div>
                  {errors.service_locations?.message && (
                    <p className="mt-1 text-xs font-medium text-red-500">{errors.service_locations.message}</p>
                  )}
                </div>
              )}
              <Input
                label="PAN number"
                icon={<CreditCard size={16} />}
                placeholder="ABCDE1234F"
                error={errors.pan_number?.message}
                {...register("pan_number")}
              />
              <Input
                label="GST number (optional)"
                icon={<FileText size={16} />}
                placeholder="22AAAAA0000A1Z5"
                error={errors.gst_number?.message}
                {...register("gst_number")}
              />
            </motion.div>
          )}

          <Button type="submit" isLoading={isSubmitting} fullWidth className="mt-2">
            Create account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-neutral-500">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Log in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
