"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-store";
import type { SettingInput } from "@/lib/api-contracts";
import { applyApiErrors } from "@/lib/form-errors";
import { queryKeys, useSettings } from "@/hooks/use-master-data";
import { settingsApi } from "@/lib/master-data-api";

const settingsSchema = z.object({
  shop_name: z.string().trim().min(1).max(160),
  shop_name_my: z.string().trim().max(160).nullable(),
  address: z.string().trim().max(2000).nullable(),
  phone: z.string().trim().max(40).nullable(),
  default_locale: z.enum(["en", "my"]),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

const SETTINGS_FIELDS = [
  "shop_name",
  "shop_name_my",
  "address",
  "phone",
  "default_locale",
] as const;

const ALLOWED_LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_LOGO_SIZE = 2 * 1024 * 1024;

function normaliseNullable(value: string | null): string | null {
  const trimmed = value?.trim();

  return trimmed ? trimmed : null;
}

function toInput(values: SettingsFormValues): SettingInput {
  return {
    shop_name: values.shop_name.trim(),
    shop_name_my: normaliseNullable(values.shop_name_my),
    address: normaliseNullable(values.address),
    phone: normaliseNullable(values.phone),
    default_locale: values.default_locale,
  };
}

export default function SettingsPage() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const tLanguage = useTranslations("language");
  const tPermission = useTranslations("permission");
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const isOwner = role === "owner";
  const settingsQuery = useSettings(isOwner);
  const settings = settingsQuery.data;
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      shop_name: "",
      shop_name_my: null,
      address: null,
      phone: null,
      default_locale: "en",
    },
  });

  useEffect(() => {
    if (!settings) {
      return;
    }

    form.reset({
      shop_name: settings.shop_name,
      shop_name_my: settings.shop_name_my,
      address: settings.address,
      phone: settings.phone,
      default_locale: settings.default_locale,
    });
  }, [form, settings]);

  const saveMutation = useMutation({
    mutationFn: (values: SettingsFormValues) =>
      settingsApi.update(toInput(values)).then((response) => response.data),
    onSuccess: async () => {
      toast.success(t("saved"));
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings });
    },
    onError: (error) => {
      applyApiErrors(error, form.setError, SETTINGS_FIELDS);
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      settingsApi.uploadLogo(file).then((response) => response.data),
    onSuccess: async () => {
      toast.success(t("logoUploaded"));
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings });
    },
  });

  const removeMutation = useMutation({
    mutationFn: () =>
      settingsApi.removeLogo().then((response) => response.data),
    onSuccess: async () => {
      setRemoveDialogOpen(false);
      toast.success(t("logoRemoved"));
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings });
    },
  });

  function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!ALLOWED_LOGO_TYPES.has(file.type) || file.size > MAX_LOGO_SIZE) {
      toast.error(t("logoDescription"));
      event.target.value = "";

      return;
    }

    uploadMutation.mutate(file);
    event.target.value = "";
  }

  function onSubmit(values: SettingsFormValues) {
    saveMutation.mutate(values);
  }

  if (role === "accountant") {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <Card>
          <CardContent className="flex min-h-60 flex-col items-center justify-center gap-2 p-6 text-center">
            <h2 className="text-lg font-medium">{tPermission("title")}</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              {tPermission("description")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (settingsQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <Card>
          <CardContent className="space-y-4 p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-32" />
            <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <Card>
          <CardContent className="flex min-h-60 items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {tCommon("noData")}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardContent className="p-6">
            <Form {...form}>
              <form
                noValidate
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-5"
              >
                <FormField
                  control={form.control}
                  name="shop_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("shopName")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={160}
                          autoComplete="organization"
                          disabled={saveMutation.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="shop_name_my"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("shopNameMy")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          onChange={(event) =>
                            field.onChange(
                              event.target.value === "" ? null : event.target.value,
                            )
                          }
                          maxLength={160}
                          disabled={saveMutation.isPending}
                        />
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
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          onChange={(event) =>
                            field.onChange(
                              event.target.value === "" ? null : event.target.value,
                            )
                          }
                          maxLength={2000}
                          autoComplete="street-address"
                          disabled={saveMutation.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("phone")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          onChange={(event) =>
                            field.onChange(
                              event.target.value === "" ? null : event.target.value,
                            )
                          }
                          maxLength={40}
                          type="tel"
                          autoComplete="tel"
                          disabled={saveMutation.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="default_locale"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("defaultLocale")}</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) =>
                          field.onChange(
                            value as SettingsFormValues["default_locale"],
                          )
                        }
                        disabled={saveMutation.isPending}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder={tLanguage("label")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="en">{tLanguage("english")}</SelectItem>
                          <SelectItem value="my">{tLanguage("myanmar")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={saveMutation.isPending || form.formState.isSubmitting}
                  >
                    {tCommon("save")}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("logo")}</CardTitle>
            <CardDescription>{t("logoDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              {settings.logo_url ? (
                /* eslint-disable-next-line @next/next/no-img-element -- logo URLs come from the API and may be remote */
                <img
                  src={settings.logo_url}
                  alt={settings.shop_name}
                  className="size-16 rounded-md border object-contain p-1"
                />
              ) : (
                <div className="flex size-16 items-center justify-center rounded-md border bg-muted text-sm font-semibold text-muted-foreground">
                  {settings.shop_name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="settings-logo">{t("uploadLogo")}</Label>
              <Input
                id="settings-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
                disabled={uploadMutation.isPending}
              />
            </div>

            {settings.logo_url ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => setRemoveDialogOpen(true)}
                disabled={removeMutation.isPending}
              >
                {t("removeLogo")}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={removeDialogOpen}
        onOpenChange={setRemoveDialogOpen}
        title={t("removeLogoConfirm")}
        confirmLabel={t("removeLogo")}
        destructive
        pending={removeMutation.isPending}
        onConfirm={() => removeMutation.mutate()}
      />
    </div>
  );
}
