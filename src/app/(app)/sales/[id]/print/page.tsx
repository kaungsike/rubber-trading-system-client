import { SaleVoucher } from "@/features/sales/components/sale-voucher";

export default async function SalePrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pdf?: string | string[] }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const pdfValue = Array.isArray(query.pdf) ? query.pdf[0] : query.pdf;

  return <SaleVoucher id={id} autoDownload={pdfValue === "1"} />;
}
