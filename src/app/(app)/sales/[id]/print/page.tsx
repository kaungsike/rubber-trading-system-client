import { SaleVoucher } from "@/features/sales/components/sale-voucher";

export default async function SalePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <SaleVoucher id={id} />;
}