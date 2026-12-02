"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  productSchema,
  type ProductFormInput,
  type ProductFormValues,
} from "@/lib/validations/product";
import {
  createProductAction,
  updateProductAction,
  uploadProductImageAction,
} from "@/app/admin/(portal)/products/actions";
import type { Product } from "@/types/database";

const UOM_PRESETS = ["Bag", "Kgs", "Bottle", "Pack", "Litre"];

interface ProductDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  onSuccess?: (product: Product) => void;
}

export function ProductDrawer({
  open,
  onOpenChange,
  product,
  onSuccess,
}: ProductDrawerProps) {
  const isEditing = Boolean(product);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      brand: "",
      category: "fertilizer",
      packing: "",
      uom: "Bag",
      price: 0,
      image_url: null,
      in_stock: true,
      show_on_website: true,
      sort_order: 0,
    },
  });

  const currentImageUrl = useWatch({ control, name: "image_url" });
  const currentUom = useWatch({ control, name: "uom" });

  useEffect(() => {
    if (open) {
      reset({
        name: product?.name ?? "",
        brand: product?.brand ?? "",
        category: product?.category ?? "fertilizer",
        packing: product?.packing ?? "",
        uom: product?.uom ?? "Bag",
        price: product ? Number(product.price) : 0,
        image_url: product?.image_url ?? null,
        in_stock: product?.in_stock ?? true,
        show_on_website: product?.show_on_website ?? true,
        sort_order: product?.sort_order ?? 0,
      });
    }
  }, [open, product, reset]);

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await uploadProductImageAction(formData);
      if (res.error) {
        toast.error(res.error);
      } else if (res.url) {
        setValue("image_url", res.url, { shouldDirty: true });
        toast.success("Product image uploaded");
      }
    } catch {
      toast.error("Image upload failed. Check Supabase Storage configuration.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const onSubmit = (values: ProductFormValues) => {
    startTransition(async () => {
      const result = product
        ? await updateProductAction(product.id, values)
        : await createProductAction(values);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(
        isEditing ? "Product updated successfully" : "Product added to catalog"
      );
      if (result.data && onSuccess) {
        onSuccess(result.data);
      }
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent variant="drawer" className="justify-between gap-6">
        <div className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit Product" : "Add Product"}</DialogTitle>
            <DialogDescription>
              Manage catalog rate, packing, unit of measure, and public storefront visibility.
            </DialogDescription>
          </DialogHeader>

          <form
            id="product-drawer-form"
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
            noValidate
          >
            {/* Image Upload Box */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface">Product Image</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageFileChange}
                className="hidden"
              />

              {currentImageUrl ? (
                <div className="rounded-md border border-outline-variant bg-surface-tinted p-3 flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentImageUrl}
                    alt="Product preview"
                    className="w-16 h-16 rounded-sm object-cover border border-outline-variant bg-surface shrink-0"
                  />
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isUploading || isPending}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {isUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Replace
                    </Button>
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="sm"
                      disabled={isUploading || isPending}
                      onClick={() => setValue("image_url", null, { shouldDirty: true })}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isUploading || isPending}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-outline-variant rounded-md p-5 flex flex-col items-center justify-center gap-1.5 bg-surface-tinted hover:border-primary text-center transition-colors cursor-pointer"
                >
                  {isUploading ? (
                    <Loader2 className="w-6 h-6 text-primary animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-primary" aria-hidden="true" />
                  )}
                  <span className="font-label text-label-md text-on-surface">
                    {isUploading ? "Uploading image..." : "Upload Product Image"}
                  </span>
                  <span className="font-body text-body-sm text-text-secondary">
                    PNG, JPG, or WebP up to 5MB
                  </span>
                </button>
              )}
            </div>

            {/* Product Name */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod_name" className="font-label text-label-md text-on-surface">
                Product Name <span className="text-danger">*</span>
              </label>
              <Input
                id="prod_name"
                placeholder="e.g. Sarsabz NP 50kg Bag"
                disabled={isPending}
                {...register("name")}
              />
              {errors.name && (
                <p className="text-body-sm text-danger">{errors.name.message}</p>
              )}
            </div>

            {/* Brand & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="prod_brand" className="font-label text-label-md text-on-surface">
                  Brand
                </label>
                <Input
                  id="prod_brand"
                  placeholder="FFC / Engro / Fatima / FMC"
                  disabled={isPending}
                  {...register("brand")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="prod_category" className="font-label text-label-md text-on-surface">
                  Category <span className="text-danger">*</span>
                </label>
                <select
                  id="prod_category"
                  disabled={isPending}
                  {...register("category")}
                  className="flex w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="fertilizer">Fertilizer</option>
                  <option value="pesticide">Pesticide</option>
                  <option value="seed">Seed</option>
                </select>
                {errors.category && (
                  <p className="text-body-sm text-danger">{errors.category.message}</p>
                )}
              </div>
            </div>

            {/* Packing & UOM */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="prod_packing" className="font-label text-label-md text-on-surface">
                  Packing Size
                </label>
                <Input
                  id="prod_packing"
                  placeholder="e.g. 50kg Woven Bag"
                  disabled={isPending}
                  {...register("packing")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="prod_uom" className="font-label text-label-md text-on-surface">
                  UOM <span className="text-danger">*</span>
                </label>
                <Input
                  id="prod_uom"
                  placeholder="Bag, Kgs, or custom"
                  disabled={isPending}
                  {...register("uom")}
                />
                <div className="flex flex-wrap gap-1.5 mt-0.5">
                  {UOM_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setValue("uom", preset, { shouldValidate: true })}
                      className={`px-2 py-0.5 rounded-full text-label-sm font-label border transition-colors cursor-pointer ${
                        currentUom === preset
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-surface text-text-secondary border-outline-variant hover:bg-surface-variant"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {errors.uom && (
                  <p className="text-body-sm text-danger">{errors.uom.message}</p>
                )}
              </div>
            </div>

            {/* Price & Sort Order */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="prod_price" className="font-label text-label-md text-on-surface">
                  Unit Price (PKR) <span className="text-danger">*</span>
                </label>
                <Input
                  id="prod_price"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="10975"
                  className="tabular-nums"
                  disabled={isPending}
                  {...register("price")}
                />
                {errors.price && (
                  <p className="text-body-sm text-danger">{errors.price.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="prod_sort" className="font-label text-label-md text-on-surface">
                  Display Order
                </label>
                <Input
                  id="prod_sort"
                  type="number"
                  min="0"
                  step="1"
                  className="tabular-nums"
                  disabled={isPending}
                  {...register("sort_order")}
                />
              </div>
            </div>

            {/* Toggles */}
            <div className="flex flex-col gap-3 pt-1">
              <Controller
                control={control}
                name="in_stock"
                render={({ field }) => (
                  <label className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-surface-tinted border border-outline-variant cursor-pointer">
                    <div>
                      <p className="font-label text-label-md text-on-surface">In Stock</p>
                      <p className="font-body text-body-sm text-text-secondary">
                        Show green availability badge on catalog cards
                      </p>
                    </div>
                    <Switch
                      tone="accent"
                      checked={Boolean(field.value)}
                      onCheckedChange={field.onChange}
                      disabled={isPending}
                    />
                  </label>
                )}
              />

              <Controller
                control={control}
                name="show_on_website"
                render={({ field }) => (
                  <label className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-surface-tinted border border-outline-variant cursor-pointer">
                    <div>
                      <p className="font-label text-label-md text-on-surface">
                        Show on Public Storefront
                      </p>
                      <p className="font-body text-body-sm text-text-secondary">
                        Visible to website visitors and Request Quote basket
                      </p>
                    </div>
                    <Switch
                      tone="primary"
                      checked={Boolean(field.value)}
                      onCheckedChange={field.onChange}
                      disabled={isPending}
                    />
                  </label>
                )}
              />
            </div>
          </form>
        </div>

        <div className="pt-4 border-t border-outline-variant flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending || isUploading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="product-drawer-form"
            variant="accent"
            disabled={isPending || isUploading}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : isEditing ? (
              "Save Changes"
            ) : (
              "Add Product"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
