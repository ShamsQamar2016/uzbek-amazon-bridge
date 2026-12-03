import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { loadShipment } from "@/lib/shipments-server";
import { PrintButton } from "../../../../PrintButton";

// Божхона учун тижорат инвойси (Commercial Invoice) — инглиз тилида, юк билан бирга юборилади.
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const t = await getT();
  const { id } = await params;
  const data = await loadShipment(id);
  if (!data) notFound();
  const { shipment: s, lines, totals } = data;
  const shipper = [process.env.COMPANY_LEGAL_NAME, process.env.COMPANY_ADDRESS, process.env.COMPANY_PHONE].filter(Boolean);
  const date = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="no-print stack" style={{ marginBottom: 16 }}>
        <p>
          <Link href={`/admin/shipments/${id}`}>← {s.name}</Link>
        </p>
        <p className="muted" style={{ margin: 0 }}>
          {t("Инвойс юк билан бирга 3 нусхада юборилади. Қийматлар — ишлаб чиқарувчидан олинган нарх (божхона қиймати). HTS кодларни брокер тасдиқлаши керак.")}
        </p>
        {shipper.length === 0 && (
          <div className="alert warn">
            {t("Жўнатувчи маълумотлари йўқ: COMPANY_LEGAL_NAME, COMPANY_ADDRESS, COMPANY_PHONE созламаларини киритинг (Render → Environment).")}
          </div>
        )}
        <div className="actions">
          <PrintButton label={t("Чоп этиш")} />
        </div>
      </div>

      <article className="invoice" lang="en">
        <h1>COMMERCIAL INVOICE</h1>
        <div className="invoice-meta">
          <div>
            <strong>Invoice No.:</strong> UZB-{s.id.slice(-8).toUpperCase()}
            <br />
            <strong>Date:</strong> {date}
            <br />
            <strong>Carrier / AWB:</strong> {[s.carrier, s.trackingNumber].filter(Boolean).join(" ") || "________________"}
          </div>
          <div>
            <strong>Reason for export:</strong> Sale — inventory for Amazon FBA
            <br />
            <strong>Country of origin:</strong> Uzbekistan
            <br />
            <strong>Incoterms:</strong> ________
          </div>
        </div>
        <div className="invoice-parties">
          <div>
            <h2>Shipper / Exporter</h2>
            {shipper.length ? shipper.map((l) => <div key={l}>{l}</div>) : <div className="blank-lines" />}
          </div>
          <div>
            <h2>Consignee / Importer of Record</h2>
            {s.destination ? <div style={{ whiteSpace: "pre-line" }}>{s.destination}</div> : <div className="blank-lines" />}
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Description</th>
              <th>HTS</th>
              <th>Origin</th>
              <th>Qty</th>
              <th>Unit value (USD)</th>
              <th>Total (USD)</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.id}>
                <td>{i + 1}</td>
                <td>
                  {l.product.titleEn || l.product.nameUz}
                  {l.product.materials ? ` — ${l.product.materials}` : ""}
                </td>
                <td>{l.hts || "________"}</td>
                <td>{l.product.countryOfOrigin}</td>
                <td>{l.quantity}</td>
                <td>{l.unitValueUsd.toFixed(2)}</td>
                <td>{(l.unitValueUsd * l.quantity).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>
                <strong>Total</strong> · Net weight approx. {totals.weightKg} kg
              </td>
              <td>
                <strong>{totals.units}</strong>
              </td>
              <td></td>
              <td>
                <strong>{totals.valueUsd.toFixed(2)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
        <p>
          I declare that the information contained in this invoice is true and correct, and that the contents of this
          shipment are as stated above.
        </p>
        <div className="sign">
          <div>Name / Title: ____________________</div>
          <div>Signature: ____________________</div>
          <div>Date: {date}</div>
        </div>
      </article>
    </>
  );
}
