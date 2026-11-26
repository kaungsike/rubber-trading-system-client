"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { applyApiErrors } from "@/lib/form-errors";
import type { RubberType } from "@/lib/api-contracts";
import { rubberTypesApi } from "@/lib/master-data-api";

type RubberTypeFormValues = {
  code: string;
  name_en: string;
  name_my: string;
  sort_order: number;
  is_active: boolean;
};

type RubberTypeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rubberType: RubberType | null;
  onSuccess: () => Promise<void> | void;
};

export function RubberTypeFormDialog({
  open,
  onOpenChange,
  rubberType,
  onSuccess,
}: RubberTypeFormDialogProps) {
  const t = useTranslations("rubberTypes");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");
  const [pending, setPending] = useState(false);
  const isEditing = Boolean(rubberType);

  const schema = useMemo(
    () =>
      z.object({
        code: z
          .string()
          .trim()
          .min(1, t("validation.required"))
          .max(20, t("validation.maxCode"))
          .regex(/^[A-Z0-9_-]+$/, t("validation.code")),
        name_en: z
          .string()
          .trim()
          .min(1, t("validation.required"))
          .max(80, t("validation.maxName")),
        name_my: z
          .string()
          .trim()
          .min(1, t("validation.required"))
          .max(80, t("validation.maxName")),
        sort_order: z
          .number()
          .int(t("validation.sortOrder"))
          .min(0, t("validation.sortOrder"))
          .max(65535, t("validation.sortOrder")),
        is_active: z.boolean(),
      }),
    [t],
  );

  const form = useForm<RubberTypeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: "",
      name_en: "",
      name_my: "",
      sort_order: 0,
      is_active: true,
    },
  });

  useEffect(() => {
    if (!open) {
      return;
    }

    form.reset({
      code: rubberType?.code ?? "",
      name_en: rubberType?.name_en ?? "",
      name_my: rubberType?.name_my ?? "",
      sort_order: rubberType?.sort_order ?? 0,
      is_active: rubberType?.is_active ?? true,
    });
  }, [form, open, rubberType]);

  async function onSubmit(values: RubberTypeFormValues) {
    setPending(true);

    try {
      const shared = {
        name_en: values.name_en,
        name_my: values.name_my,
        sort_order: values.sort_order,
        is_active: values.is_active,
      };

      if (rubberType) {
        // The API treats `code` as immutable, so never send it on update.
        await rubberTypesApi.update(rubberType.id, shared);
      } else {
        await rubberTypesApi.create({
          code: values.code.toUpperCase(),
          ...shared,
        });
      }

      await onSuccess();
      onOpenChange(false);
      form.reset();
    } catch (error) {
      applyApiErrors(
        error,
        (name, fieldError) =>
          form.setError(name as keyof RubberTypeFormValues, fieldError),
        ["code", "name_en", "name_my", "sort_order", "is_active"],
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? t("edit") : t("new")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("code")}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={20}
                      disabled={isEditing || pending}
                      readOnly={isEditing}
                      autoCapitalize="characters"
                      className="font-mono uppercase"
                      onChange={(event) =>
                        field.onChange(event.target.value.toUpperCase())
                      }
                    />
                  </FormControl>
                  {isEditing ? (
                    <FormDescription>{t("codeNote")}</FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name_en"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nameEn")}</FormLabel>
                  <FormControl>
                    <Input {...field} maxLength={80} disabled={pending} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name_my"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nameMy")}</FormLabel>
                  <FormControl>
                    <Input {...field} maxLength={80} disabled={pending} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="sort_order"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("sortOrder")}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      step={1}
                      min={0}
                      max={65535}
                      disabled={pending}
                      onChange={(event) =>
                        field.onChange(Number(event.target.value))
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-3 rounded-md border p-3">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      disabled={pending}
                      onCheckedChange={(checked) =>
                        field.onChange(checked === true)
                      }
                    />
                  </FormControl>
                  <div className="space-y-1">
                    <FormLabel>{tCommon("status")}</FormLabel>
                    <FormDescription>
                      {field.value ? tStatus("active") : tStatus("inactive")}
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => onOpenChange(false)}
              >
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={pending}>
                {tCommon("save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
