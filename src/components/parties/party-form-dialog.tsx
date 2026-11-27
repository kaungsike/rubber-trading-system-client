"use client";

import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { applyApiErrors } from "@/lib/form-errors";
import type { PartyInput } from "@/lib/api-contracts";
import { buyerApi, sellerApi } from "@/lib/master-data-api";

import { partyCompanyName, type Party, type PartyKind } from "./shared";

type PartyFormDialogProps = {
  kind: PartyKind;
  party: Party | null;
  onClose: () => void;
  onCreated?: (party: Party) => void;
};

export function PartyFormDialog({
  kind,
  party,
  onClose,
  onCreated,
}: PartyFormDialogProps) {
  const t = useTranslations(kind);
  const tCommon = useTranslations("common");
  const tApi = useTranslations("api");
  const queryClient = useQueryClient();

  const invalid = tApi("validationFailed");

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, invalid).max(120, invalid),
        company_name: z.string().trim().max(160, invalid),
        phone: z.string().trim().max(40, invalid),
        address: z.string().trim().max(2000, invalid),
        note: z.string().trim().max(2000, invalid),
        is_active: z.boolean(),
      }),
    [invalid],
  );

  type FormValues = z.infer<typeof schema>;

  const fields = useMemo(
    () =>
      kind === "buyers"
        ? ["name", "company_name", "phone", "address", "note", "is_active"]
        : ["name", "phone", "address", "note", "is_active"],
    [kind],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: party?.name ?? "",
      company_name: partyCompanyName(party),
      phone: party?.phone ?? "",
      address: party?.address ?? "",
      note: party?.note ?? "",
      is_active: party?.is_active ?? true,
    },
  });

  async function onSubmit(values: FormValues) {
    const payload: PartyInput = {
      name: values.name.trim(),
      phone: values.phone.trim() || null,
      address: values.address.trim() || null,
      note: values.note.trim() || null,
      is_active: values.is_active,
    };

    if (kind === "buyers") {
      payload.company_name = values.company_name.trim() || null;
    }

    try {
      if (party) {
        await (kind === "sellers" ? sellerApi : buyerApi).update(
          party.id,
          payload,
        );
      } else {
        const created = await (kind === "sellers" ? sellerApi : buyerApi).create(
          payload,
        );
        onCreated?.(created.data);
      }

      await queryClient.invalidateQueries({ queryKey: [kind] });
      onClose();
    } catch (error) {
      applyApiErrors(
        error,
        (name, apiError) =>
          form.setError(name as keyof FormValues, {
            type: apiError.type,
            message: apiError.message,
          }),
        fields,
      );
    }
  }

  const isSubmitting = form.formState.isSubmitting;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{party ? t("edit") : t("new")}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("name")}</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={isSubmitting} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {kind === "buyers" ? (
              <FormField
                control={form.control}
                name="company_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("companyName")}</FormLabel>
                    <FormControl>
                      <Input {...field} disabled={isSubmitting} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("phone")}</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={isSubmitting} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("address")}</FormLabel>
                  <FormControl>
                    <Textarea {...field} disabled={isSubmitting} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("note")}</FormLabel>
                  <FormControl>
                    <Textarea {...field} disabled={isSubmitting} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(checked === true)
                      }
                      disabled={isSubmitting}
                    />
                  </FormControl>
                  <FormLabel>{tCommon("active")}</FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={onClose}
              >
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {tCommon("save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
