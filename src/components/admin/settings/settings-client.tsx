"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ImagePlus,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sprout,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  businessSettingsSchema,
  type BusinessSettingsFormInput,
  type BusinessSettingsFormValues,
} from "@/lib/validations/settings";
import {
  createSignatureAction,
  deleteSignatureAction,
  replaceSignatureImageAction,
  resetHeaderToVectorAction,
  updateBusinessSettingsAction,
  uploadBrandAssetAction,
} from "@/app/admin/(portal)/settings/actions";
import {
  isDefaultVectorHeader,
  VectorLetterhead,
} from "@/components/admin/documents/a4-preview";
import { cn } from "@/lib/utils";
import type { BusinessSettings, Signature } from "@/types/database";

interface SettingsClientProps {
  initialSettings: BusinessSettings;
  initialSignatures: Signature[];
}

export function SettingsClient({
  initialSettings,
  initialSignatures,
}: SettingsClientProps) {
  const router = useRouter();
  const headerInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const newSigFileRef = useRef<HTMLInputElement | null>(null);

  const [headerUrl, setHeaderUrl] = useState<string | null>(
    initialSettings.header_image_url
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(initialSettings.logo_url);
  const [signatures, setSignatures] = useState<Signature[]>(initialSignatures);

  const [uploadingAsset, setUploadingAsset] = useState<"header" | "logo" | null>(null);
  const [isResettingHeader, setIsResettingHeader] = useState(false);
  const [replacingSigId, setReplacingSigId] = useState<string | null>(null);
  const [addSigOpen, setAddSigOpen] = useState(false);
  const [newSigLabel, setNewSigLabel] = useState("");
  const [newSigFile, setNewSigFile] = useState<File | null>(null);
  const [isCreatingSig, setIsCreatingSig] = useState(false);

  const [isSaving, startSaveTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BusinessSettingsFormInput, unknown, BusinessSettingsFormValues>({
    resolver: zodResolver(businessSettingsSchema),
    defaultValues: {
      business_name: initialSettings.business_name,
      owner_name: initialSettings.owner_name,
      phone: initialSettings.phone,
      email: initialSettings.email ?? "",
      address: initialSettings.address,
      ntn: initialSettings.ntn ?? "",
      strn: initialSettings.strn ?? "",
      default_gst_percent: Number(initialSettings.default_gst_percent ?? 18),
      always_allow_discounts: initialSettings.always_allow_discounts,
      default_discount_type: initialSettings.default_discount_type,
      default_note: initialSettings.default_note ?? "",
      quotation_prefix: initialSettings.quotation_prefix,
      invoice_prefix: initialSettings.invoice_prefix,
      next_quotation_number: initialSettings.next_quotation_number,
      next_invoice_number: initialSettings.next_invoice_number,
    },
  });

  const onSaveSettings = (values: BusinessSettingsFormValues) => {
    startSaveTransition(async () => {
      const res = await updateBusinessSettingsAction(values);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Business settings saved");
      router.refresh();
    });
  };

  const handleUploadBrandAsset = async (
    assetType: "header" | "logo",
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadingAsset(assetType);
    try {
      const formData = new FormData();
      formData.append("assetType", assetType);
      formData.append("file", file);
      const res = await uploadBrandAssetAction(formData);
      if (res.error) {
        toast.error(res.error);
      } else if (res.url) {
        if (assetType === "header") setHeaderUrl(res.url);
        else setLogoUrl(res.url);
        toast.success(
          assetType === "header" ? "Header banner updated" : "Brand logo updated"
        );
        router.refresh();
      }
    } finally {
      setUploadingAsset(null);
      if (assetType === "header" && headerInputRef.current) headerInputRef.current.value = "";
      if (assetType === "logo" && logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleResetVectorHeader = async () => {
    setIsResettingHeader(true);
    try {
      const res = await resetHeaderToVectorAction();
      if (res.error) {
        toast.error(res.error);
      } else {
        setHeaderUrl(null);
        toast.success("Switched to built-in HD vector letterhead");
        router.refresh();
      }
    } finally {
      setIsResettingHeader(false);
    }
  };

  const handleReplaceSignature = async (sigId: string, file: File | undefined) => {
    if (!file) return;
    setReplacingSigId(sigId);
    try {
      const formData = new FormData();
      formData.append("signatureId", sigId);
      formData.append("file", file);
      const res = await replaceSignatureImageAction(formData);
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to replace signature");
      } else {
        setSignatures((prev) => prev.map((s) => (s.id === sigId ? res.data! : s)));
        toast.success(`Updated ${res.data.label} signature`);
        router.refresh();
      }
    } finally {
      setReplacingSigId(null);
    }
  };

  const handleCreateSignature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSigLabel.trim()) {
      toast.error("Enter a signature label (e.g. Rehman, Yasir)");
      return;
    }
    if (!newSigFile) {
      toast.error("Select a signature image file (PNG recommended)");
      return;
    }
    setIsCreatingSig(true);
    try {
      const formData = new FormData();
      formData.append("label", newSigLabel.trim());
      formData.append("file", newSigFile);
      const res = await createSignatureAction(formData);
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to create signature");
      } else {
        setSignatures((prev) => [...prev, res.data!]);
        toast.success(`Added "${res.data.label}" signature`);
        setNewSigLabel("");
        setNewSigFile(null);
        setAddSigOpen(false);
        router.refresh();
      }
    } finally {
      setIsCreatingSig(false);
    }
  };

  const handleDeleteSignature = async (sig: Signature) => {
    const res = await deleteSignatureAction(sig.id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setSignatures((prev) => prev.filter((s) => s.id !== sig.id));
    toast.success(`Removed "${sig.label}" signature`);
    router.refresh();
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Header */}
      <header className="bg-surface border-b border-outline-variant px-4 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-sm sm:text-headline-md text-on-surface">
            Settings
          </h1>
          <p className="font-body text-body-md text-text-secondary mt-0.5">
            Configure business profile, tax defaults, discounts, signatures, and document branding
          </p>
        </div>
        <Button
          type="submit"
          form="business-settings-form"
          variant="accent"
          disabled={isSaving}
          className="shrink-0 w-full sm:w-auto"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{isSaving ? "Saving..." : "Save Settings"}</span>
        </Button>
      </header>

      <main className="p-4 sm:p-8 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start max-w-7xl w-full">
        {/* Left Column: Business Info + Document Defaults */}
        <form
          id="business-settings-form"
          onSubmit={handleSubmit(onSaveSettings)}
          className="xl:col-span-7 flex flex-col gap-6"
          noValidate
        >
          {/* Business Info */}
          <section className="bg-surface rounded-lg border border-outline-variant p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-on-surface">Business Info</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">
                  Business Name
                </span>
                <Input {...register("business_name")} disabled={isSaving} />
                {errors.business_name && (
                  <p className="text-body-sm text-danger">{errors.business_name.message}</p>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">Owner Name</span>
                <Input {...register("owner_name")} disabled={isSaving} />
                {errors.owner_name && (
                  <p className="text-body-sm text-danger">{errors.owner_name.message}</p>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">Phone</span>
                <Input
                  type="tel"
                  className="tabular-nums"
                  {...register("phone")}
                  disabled={isSaving}
                />
                {errors.phone && (
                  <p className="text-body-sm text-danger">{errors.phone.message}</p>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">Email</span>
                <Input type="email" {...register("email")} disabled={isSaving} />
                {errors.email && (
                  <p className="text-body-sm text-danger">{errors.email.message}</p>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">NTN</span>
                <Input className="tabular-nums" {...register("ntn")} disabled={isSaving} />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">STRN</span>
                <Input className="tabular-nums" {...register("strn")} disabled={isSaving} />
              </label>

              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-label text-label-sm text-text-secondary">Address</span>
                <Input {...register("address")} disabled={isSaving} />
                {errors.address && (
                  <p className="text-body-sm text-danger">{errors.address.message}</p>
                )}
              </label>
            </div>
          </section>

          {/* Document Defaults */}
          <section className="bg-surface rounded-lg border border-outline-variant p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-on-surface">Document Defaults</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">
                  Default GST %
                </span>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  className="tabular-nums"
                  {...register("default_gst_percent")}
                  disabled={isSaving}
                />
                {errors.default_gst_percent && (
                  <p className="text-body-sm text-danger">
                    {errors.default_gst_percent.message}
                  </p>
                )}
              </label>

              <div className="hidden sm:block" />

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">
                  Quotation Prefix
                </span>
                <Input
                  className="tabular-nums"
                  placeholder="QT-2026-"
                  {...register("quotation_prefix")}
                  disabled={isSaving}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">
                  Next Quotation #
                </span>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  className="tabular-nums"
                  {...register("next_quotation_number")}
                  disabled={isSaving}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">
                  Invoice Prefix
                </span>
                <Input
                  className="tabular-nums"
                  placeholder="INV-2026-"
                  {...register("invoice_prefix")}
                  disabled={isSaving}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">
                  Next Invoice #
                </span>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  className="tabular-nums"
                  {...register("next_invoice_number")}
                  disabled={isSaving}
                />
              </label>

              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-label text-label-sm text-text-secondary">
                  Default Note / Terms
                </span>
                <Textarea rows={3} {...register("default_note")} disabled={isSaving} />
              </label>
            </div>
          </section>

          {/* Discounts Configuration (part of the same validated form) */}
          <section className="bg-surface rounded-lg border border-outline-variant p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-on-surface">Discounts</h2>

            <Controller
              control={control}
              name="always_allow_discounts"
              render={({ field }) => (
                <label className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-surface-tinted border border-outline-variant cursor-pointer">
                  <div>
                    <p className="font-label text-label-md text-on-surface">
                      Always allow discounts
                    </p>
                    <p className="font-body text-body-sm text-text-secondary">
                      Keep discount fields visible on every line item and overall document (when
                      off, hidden behind an &ldquo;Add discount&rdquo; link)
                    </p>
                  </div>
                  <Switch
                    tone="accent"
                    checked={Boolean(field.value)}
                    onCheckedChange={field.onChange}
                    disabled={isSaving}
                  />
                </label>
              )}
            />

            <Controller
              control={control}
              name="default_discount_type"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-text-secondary">
                    Default Discount Type
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => field.onChange("percent")}
                      className={cn(
                        "px-4 py-2.5 rounded-md font-label text-label-md transition-colors cursor-pointer",
                        field.value === "percent"
                          ? "bg-primary text-on-primary"
                          : "bg-surface border border-outline-variant text-text-secondary hover:bg-surface-variant"
                      )}
                    >
                      Percentage (%)
                    </button>
                    <button
                      type="button"
                      onClick={() => field.onChange("fixed")}
                      className={cn(
                        "px-4 py-2.5 rounded-md font-label text-label-md transition-colors cursor-pointer",
                        field.value === "fixed"
                          ? "bg-primary text-on-primary"
                          : "bg-surface border border-outline-variant text-text-secondary hover:bg-surface-variant"
                      )}
                    >
                      Fixed (PKR)
                    </button>
                  </div>
                </div>
              )}
            />
          </section>
        </form>

        {/* Right Column: Signatures + Header Banner & Logo Upload */}
        <div className="xl:col-span-5 flex flex-col gap-6">
          {/* Signatures Management */}
          <section className="bg-surface rounded-lg border border-outline-variant p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-title-lg text-on-surface">Signatures</h2>
                <p className="font-body text-body-sm text-text-secondary">
                  Used in A4 quotations &amp; invoices
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAddSigOpen(true)}
              >
                <Plus className="w-3.5 h-3.5" />
                Add New
              </Button>
            </div>

            {signatures.length === 0 ? (
              <div className="p-6 rounded-md border border-dashed border-outline-variant text-center text-body-sm text-text-secondary">
                No signatures uploaded yet. Add Rehman or Yasir signatures to print over the
                seller signature line.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {signatures.map((sig) => (
                  <div
                    key={sig.id}
                    className="p-3.5 rounded-md border border-outline-variant bg-surface-tinted flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-label text-label-md text-on-surface truncate">
                        {sig.label}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDeleteSignature(sig)}
                        aria-label={`Delete ${sig.label} signature`}
                        className="p-1 rounded text-danger hover:bg-danger-container cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="h-16 rounded-sm bg-surface border border-outline-variant flex items-center justify-center p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sig.image_url}
                        alt={`${sig.label} signature`}
                        className="max-h-12 max-w-full object-contain"
                      />
                    </div>

                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm bg-surface border border-outline-variant text-primary font-label text-label-sm hover:bg-primary-container cursor-pointer transition-colors">
                      {replacingSigId === sig.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {replacingSigId === sig.id ? "Uploading..." : "Replace Image"}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={replacingSigId === sig.id}
                        onChange={(e) =>
                          handleReplaceSignature(sig.id, e.target.files?.[0])
                        }
                      />
                    </label>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Letterhead Header Banner Upload */}
          <section className="bg-surface rounded-lg border border-outline-variant p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-4">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">
                Letterhead Header Banner
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                Printed at the top of every A4 quotation &amp; invoice (recommended 1200×240px PNG)
              </p>
            </div>

            <input
              ref={headerInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleUploadBrandAsset("header", e.target.files?.[0])}
            />

            <div className="border-2 border-dashed border-outline-variant rounded-md p-3.5 bg-surface-tinted flex flex-col items-center gap-3 text-center">
              {isDefaultVectorHeader(headerUrl) ? (
                <div className="w-full rounded-sm bg-white border border-outline-variant p-2">
                  <VectorLetterhead
                    businessName={initialSettings.business_name}
                    ownerName={initialSettings.owner_name}
                    phone={initialSettings.phone}
                    email={initialSettings.email}
                    address={initialSettings.address}
                  />
                </div>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={headerUrl!}
                  alt="Letterhead header preview"
                  className="max-w-full max-h-28 w-auto h-auto rounded-sm bg-surface border border-outline-variant p-1"
                />
              )}

              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={uploadingAsset === "header"}
                  onClick={() => headerInputRef.current?.click()}
                >
                  {uploadingAsset === "header" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImagePlus className="w-4 h-4" />
                  )}
                  <span>
                    {uploadingAsset === "header"
                      ? "Uploading Header..."
                      : "Upload Custom Header"}
                  </span>
                </Button>

                {!isDefaultVectorHeader(headerUrl) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isResettingHeader}
                    onClick={handleResetVectorHeader}
                  >
                    {isResettingHeader ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    <span>Use HD Vector Letterhead</span>
                  </Button>
                )}
              </div>

              {isDefaultVectorHeader(headerUrl) && (
                <p className="text-[11px] text-text-secondary">
                  Using built-in HD vector letterhead — automatically syncs with your Business Info above.
                </p>
              )}
            </div>
          </section>

          {/* Brand Logo Upload */}
          <section className="bg-surface rounded-lg border border-outline-variant p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-4">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">Brand Logo</h2>
              <p className="font-body text-body-sm text-text-secondary">
                Square brand mark for storefront &amp; portal (recommended 512×512px PNG)
              </p>
            </div>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleUploadBrandAsset("logo", e.target.files?.[0])}
            />

            <div className="flex items-center justify-between gap-4 p-4 rounded-md border border-outline-variant bg-surface-tinted">
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={logoUrl}
                    alt="Brand logo"
                    className="w-14 h-14 rounded-md object-contain bg-surface border border-outline-variant p-1"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-md bg-primary text-on-primary flex items-center justify-center">
                    <Sprout className="w-6 h-6" />
                  </div>
                )}
                <div className="text-body-sm">
                  <p className="font-label text-label-md text-on-surface">logo.png</p>
                  <p className="text-text-secondary">PNG, JPG, or WebP</p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploadingAsset === "logo"}
                onClick={() => logoInputRef.current?.click()}
              >
                {uploadingAsset === "logo" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>Upload Logo</span>
              </Button>
            </div>
          </section>
        </div>
      </main>

      {/* Add Signature Dialog */}
      <Dialog open={addSigOpen} onOpenChange={setAddSigOpen}>
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Add Signature</DialogTitle>
            <DialogDescription>
              Upload a scanned signature image (transparent PNG works best on printed documents).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSignature} className="mt-4 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Signature Label <span className="text-danger">*</span>
              </span>
              <Input
                value={newSigLabel}
                onChange={(e) => setNewSigLabel(e.target.value)}
                placeholder="e.g. Yasir or Rehman"
                disabled={isCreatingSig}
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Signature Image <span className="text-danger">*</span>
              </span>
              <input
                ref={newSigFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setNewSigFile(e.target.files?.[0] || null)}
                className="block w-full text-body-sm text-text-secondary file:mr-3 file:rounded-md file:border file:border-outline-variant file:bg-surface-tinted file:px-3 file:py-2 file:font-label file:text-label-md file:text-primary hover:file:bg-primary-container cursor-pointer"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddSigOpen(false)}
                disabled={isCreatingSig}
              >
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={isCreatingSig}>
                {isCreatingSig ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  "Save Signature"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
