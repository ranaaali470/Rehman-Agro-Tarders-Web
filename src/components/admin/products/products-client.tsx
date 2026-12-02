"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProductDrawer } from "./product-drawer";
import {
  deleteProductAction,
  toggleProductFieldAction,
} from "@/app/admin/(portal)/products/actions";
import { cn, formatPKR } from "@/lib/utils";
import type { Product, ProductCategory } from "@/types/database";

const CATEGORY_FILTERS: Array<{ value: "all" | ProductCategory; label: string }> = [
  { value: "all", label: "All" },
  { value: "fertilizer", label: "Fertilizer" },
  { value: "pesticide", label: "Pesticide" },
  { value: "seed", label: "Seed" },
];

function getCategoryBadgeVariant(category: ProductCategory) {
  switch (category) {
    case "fertilizer":
      return "success" as const;
    case "pesticide":
      return "warning" as const;
    case "seed":
      return "primary-soft" as const;
  }
}

function formatCategoryLabel(category: ProductCategory) {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

interface ProductsClientProps {
  initialProducts: Product[];
}

export function ProductsClient({ initialProducts }: ProductsClientProps) {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ProductCategory>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = categoryFilter === "all" || p.category === categoryFilter;
      if (!catMatch) return false;
      if (!q) return true;
      return [p.name, p.brand, p.packing, p.uom, p.category]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [products, search, categoryFilter]);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setDrawerOpen(true);
  };

  const handleSaved = (saved: Product) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      const next = exists
        ? prev.map((p) => (p.id === saved.id ? saved : p))
        : [...prev, saved];
      return next.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    });
    router.refresh();
  };

  const handleOptimisticToggle = async (
    product: Product,
    field: "in_stock" | "show_on_website",
    nextValue: boolean
  ) => {
    const prevValue = product[field];
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, [field]: nextValue } : p))
    );

    const res = await toggleProductFieldAction(product.id, field, nextValue);
    if (res.error) {
      // Rollback optimistic update on failure
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, [field]: prevValue } : p))
      );
      toast.error(res.error);
      return;
    }

    toast.success(
      field === "in_stock"
        ? `${product.name} marked ${nextValue ? "In Stock" : "Out of Stock"}`
        : `${product.name} ${nextValue ? "shown on" : "hidden from"} public storefront`
    );
  };

  const handleConfirmDelete = () => {
    if (!deletingProduct) return;
    const target = deletingProduct;
    startDeleteTransition(async () => {
      const res = await deleteProductAction(target.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setProducts((prev) => prev.filter((p) => p.id !== target.id));
      toast.success(`Deleted ${target.name}`);
      setDeletingProduct(null);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Header */}
      <header className="bg-surface border-b border-outline-variant px-4 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-sm sm:text-headline-md text-on-surface">
            Products
          </h1>
          <p className="font-body text-body-md text-text-secondary mt-0.5">
            Manage fertilizers, pesticides, seeds, pricing, and public storefront visibility
          </p>
        </div>
        <Button
          type="button"
          variant="accent"
          onClick={handleOpenAdd}
          className="shrink-0 w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Product</span>
        </Button>
      </header>

      <main className="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl w-full">
        {/* Search & Category Chips */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="w-full max-w-sm">
            <label className="relative block">
              <span className="sr-only">Search products</span>
              <span
                className="pointer-events-none absolute inset-y-0 left-0 pl-3.5 flex items-center text-text-subtle"
                aria-hidden="true"
              >
                <Search className="w-4 h-4" />
              </span>
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product or brand..."
                className="pl-10"
              />
            </label>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter by category"
          >
            {CATEGORY_FILTERS.map((cat) => {
              const selected = categoryFilter === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategoryFilter(cat.value)}
                  className={cn(
                    "px-4 py-2 rounded-full font-label text-label-md transition-colors duration-150 cursor-pointer",
                    selected
                      ? "bg-primary text-on-primary"
                      : "bg-surface text-text-secondary border border-outline-variant hover:bg-surface-variant"
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <section className="bg-surface rounded-lg border border-outline-variant p-10 text-center shadow-[var(--shadow-card)] flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-accent-container text-on-accent-container flex items-center justify-center">
              <Package className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1 max-w-md">
              <h2 className="font-title text-title-lg text-on-surface">
                {search.trim() || categoryFilter !== "all"
                  ? "No products match your filter"
                  : "No products in catalog"}
              </h2>
              <p className="font-body text-body-md text-text-secondary">
                {search.trim() || categoryFilter !== "all"
                  ? "Try clearing the search query or switching back to All categories."
                  : "Add your fertilizers, pesticides, and seeds to populate both quotations and the public storefront."}
              </p>
            </div>
            {search.trim() || categoryFilter !== "all" ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("all");
                }}
              >
                Reset Filters
              </Button>
            ) : (
              <Button variant="accent" onClick={handleOpenAdd}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Product
              </Button>
            )}
          </section>
        ) : (
          <>
            {/* Desktop Table */}
            <section className="hidden md:block bg-surface rounded-lg border border-outline-variant shadow-[var(--shadow-card)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-tinted border-b border-outline-variant">
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Product
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Brand
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Category
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Packing / UOM
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary text-right">
                        Price (PKR)
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary text-center">
                        In Stock
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary text-center">
                        Show on Website
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filtered.map((product) => (
                      <tr
                        key={product.id}
                        className="hover:bg-surface-tinted/60 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {product.image_url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={product.image_url}
                                alt={product.name}
                                className="w-11 h-11 rounded-sm object-cover border border-outline-variant shrink-0 bg-surface-variant"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-sm bg-surface-variant border border-outline-variant flex items-center justify-center text-text-subtle shrink-0">
                                <Package className="w-5 h-5" aria-hidden="true" />
                              </div>
                            )}
                            <span className="font-label text-label-md text-on-surface">
                              {product.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-body text-body-md text-text-secondary">
                          {product.brand || "—"}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge variant={getCategoryBadgeVariant(product.category)}>
                            {formatCategoryLabel(product.category)}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 font-body text-body-md text-text-secondary tabular-nums whitespace-nowrap">
                          {product.packing ? `${product.packing} • ${product.uom}` : product.uom}
                        </td>
                        <td className="px-5 py-3.5 font-label text-label-md text-on-surface text-right tabular-nums whitespace-nowrap">
                          {formatPKR(product.price)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <Switch
                            tone="accent"
                            checked={product.in_stock}
                            onCheckedChange={(checked) =>
                              handleOptimisticToggle(product, "in_stock", checked)
                            }
                            aria-label={`Toggle ${product.name} in stock`}
                          />
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <Switch
                            tone="primary"
                            checked={product.show_on_website}
                            onCheckedChange={(checked) =>
                              handleOptimisticToggle(product, "show_on_website", checked)
                            }
                            aria-label={`Toggle ${product.name} visibility on website`}
                          />
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Edit ${product.name}`}
                              onClick={() => handleOpenEdit(product)}
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Delete ${product.name}`}
                              className="text-danger hover:bg-danger-container hover:text-danger"
                              onClick={() => setDeletingProduct(product)}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Mobile Cards */}
            <section className="md:hidden flex flex-col gap-3">
              {filtered.map((product) => (
                <article
                  key={product.id}
                  className="bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3">
                    {product.image_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="w-14 h-14 rounded-md object-cover border border-outline-variant shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-md bg-surface-variant border border-outline-variant flex items-center justify-center text-text-subtle shrink-0">
                        <Package className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={getCategoryBadgeVariant(product.category)}>
                          {formatCategoryLabel(product.category)}
                        </Badge>
                        <span className="font-label text-label-md text-primary tabular-nums">
                          {formatPKR(product.price)}
                        </span>
                      </div>
                      <p className="font-label text-label-lg text-on-surface mt-1">
                        {product.name}
                      </p>
                      <p className="font-body text-body-sm text-text-secondary">
                        {[product.brand, product.packing, product.uom]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant">
                    <label className="flex items-center justify-between gap-2 text-body-sm text-on-surface">
                      <span>In Stock</span>
                      <Switch
                        tone="accent"
                        checked={product.in_stock}
                        onCheckedChange={(checked) =>
                          handleOptimisticToggle(product, "in_stock", checked)
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-body-sm text-on-surface">
                      <span>Website</span>
                      <Switch
                        tone="primary"
                        checked={product.show_on_website}
                        onCheckedChange={(checked) =>
                          handleOptimisticToggle(product, "show_on_website", checked)
                        }
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(product)}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="icon-sm"
                      aria-label={`Delete ${product.name}`}
                      onClick={() => setDeletingProduct(product)}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </main>

      {/* Add / Edit Product Drawer */}
      <ProductDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        product={editingProduct}
        onSuccess={handleSaved}
      />

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deletingProduct)}
        onOpenChange={(open) => !open && setDeletingProduct(null)}
      >
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-on-surface">{deletingProduct?.name}</strong>? Existing
              quotations and invoices keep their line-item text and prices intact.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingProduct(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Deleting...
                </>
              ) : (
                "Delete Product"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
