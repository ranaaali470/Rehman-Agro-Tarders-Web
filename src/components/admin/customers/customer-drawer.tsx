"use client";

import { useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { customerSchema, type CustomerFormValues } from "@/lib/validations/customer";
import {
  createCustomerAction,
  updateCustomerAction,
} from "@/app/admin/(portal)/customers/actions";
import type { Customer } from "@/types/database";

interface CustomerDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer | null;
  onSuccess?: (customer: Customer) => void;
}

export function CustomerDrawer({
  open,
  onOpenChange,
  customer,
  onSuccess,
}: CustomerDrawerProps) {
  const isEditing = Boolean(customer);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      company_name: "",
      manager_name: "",
      phone: "",
      address: "",
      ntn: "",
      strn: "",
      email: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        company_name: customer?.company_name ?? "",
        manager_name: customer?.manager_name ?? "",
        phone: customer?.phone ?? "",
        address: customer?.address ?? "",
        ntn: customer?.ntn ?? "",
        strn: customer?.strn ?? "",
        email: customer?.email ?? "",
        notes: customer?.notes ?? "",
      });
    }
  }, [open, customer, reset]);

  const onSubmit = (values: CustomerFormValues) => {
    startTransition(async () => {
      const result = customer
        ? await updateCustomerAction(customer.id, values)
        : await createCustomerAction(values);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(
        isEditing ? "Customer updated successfully" : "Customer added successfully"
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
            <DialogTitle>{isEditing ? "Edit Customer" : "Add Customer"}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update company details and tax registration numbers. Past quotations and invoices keep their original snapshots."
                : "Create a corporate, power plant, or farm buyer profile for fast quotation billing."}
            </DialogDescription>
          </DialogHeader>

          <form
            id="customer-drawer-form"
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="company_name" className="font-label text-label-md text-on-surface">
                Company / Customer Name <span className="text-danger">*</span>
              </label>
              <Input
                id="company_name"
                placeholder="e.g. PAKGEN LIMITED"
                disabled={isPending}
                {...register("company_name")}
              />
              {errors.company_name && (
                <p className="text-body-sm text-danger">{errors.company_name.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="manager_name" className="font-label text-label-md text-on-surface">
                  Manager / Contact Person
                </label>
                <Input
                  id="manager_name"
                  placeholder="e.g. Tariq Mahmood"
                  disabled={isPending}
                  {...register("manager_name")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="phone" className="font-label text-label-md text-on-surface">
                  Phone Number
                </label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="0300-0000000"
                  className="tabular-nums"
                  disabled={isPending}
                  {...register("phone")}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="address" className="font-label text-label-md text-on-surface">
                Billing / Site Address
              </label>
              <Input
                id="address"
                placeholder="365MW Thermal Mehmood Kot Muzaffargarh"
                disabled={isPending}
                {...register("address")}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ntn" className="font-label text-label-md text-on-surface">
                  NTN Number
                </label>
                <Input
                  id="ntn"
                  placeholder="0786-171-7"
                  className="tabular-nums"
                  disabled={isPending}
                  {...register("ntn")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="strn" className="font-label text-label-md text-on-surface">
                  STRN Number
                </label>
                <Input
                  id="strn"
                  placeholder="04-09-9999-105-82"
                  className="tabular-nums"
                  disabled={isPending}
                  {...register("strn")}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="font-label text-label-md text-on-surface">
                Email (optional)
              </label>
              <Input
                id="email"
                type="email"
                placeholder="procurement@company.com"
                disabled={isPending}
                {...register("email")}
              />
              {errors.email && (
                <p className="text-body-sm text-danger">{errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="notes" className="font-label text-label-md text-on-surface">
                Notes
              </label>
              <Textarea
                id="notes"
                rows={3}
                placeholder="Delivery preferences, PO requirements, credit terms..."
                disabled={isPending}
                {...register("notes")}
              />
            </div>
          </form>
        </div>

        <div className="pt-4 border-t border-outline-variant flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" form="customer-drawer-form" variant="accent" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : isEditing ? (
              "Save Changes"
            ) : (
              "Create Customer"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
