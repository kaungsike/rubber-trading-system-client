import { SaleWizard } from "@/features/sales/components/sale-wizard";

export default async function EditSalePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <SaleWizard mode="edit" saleId={id} />;
}
