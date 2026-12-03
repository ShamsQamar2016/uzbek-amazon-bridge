import Link from "next/link";
import { notFound } from "next/navigation";
import bwipjs from "bwip-js/node";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { loadShipment } from "@/lib/shipments-server";
import { normalizeFnsku } from "@/lib/shipments";
import { PrintButton } from "../../../../PrintButton";

// Amazon FNSKU ёрлиқлари: A4, 3 × 8 = 24 та, 70 × 37 мм.
const PER_SHEET = 24;

function barcodeSvg(fnsku: string): string {
  return bwipjs.toSVG({ bcid: "code128", text: fnsku, height: 9, includetext: false, paddingwidth: 2 });
}

/** Amazon узун номни ўртасидан қисқартиришни тавсия қилади. */
function shortTitle(s: string, max = 60) {
  if (s.length <= max) return s;
  const half = Math.floor((max - 3) / 2);
  return `${s.slice(0, half)}...${s.slice(-half)}`;
}

export default async function LabelsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ skip?: string }>;
}) {
  await requireAdmin();
  const t = await getT();
  const { id } = await params;
  const skip = Math.min(PER_SHEET - 1, Math.max(0, Number((await searchParams).skip) || 0));
  const data = await loadShipment(id);
  if (!data) notFound();

  const labels: { key: string; fnsku: string; title: string }[] = [];
  const missing: string[] = [];
  for (const l of data.lines) {
    const fnsku = l.product.fnsku ? normalizeFnsku(l.product.fnsku) : null;
    if (!fnsku) {
      missing.push(l.product.nameUz);
      continue;
    }
    const title = shortTitle(l.product.titleEn || l.product.nameUz);
    for (let n = 0; n < l.quantity; n++) labels.push({ key: `${l.id}-${n}`, fnsku, title });
  }
  const svgCache = new Map<string, string>();
  const svg = (f: string) => svgCache.get(f) ?? (svgCache.set(f, barcodeSvg(f)), svgCache.get(f)!);

  return (
    <>
      <div className="no-print stack" style={{ marginBottom: 16 }}>
        <p>
          <Link href={`/admin/shipments/${id}`}>← {data.shipment.name}</Link>
        </p>
        <h1>{t("Amazon ёрлиқлари")}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {t("A4 ёрлиқ варағи: 3 × 8 = 24 та, 70 × 37 мм. Чоп этишда масштаб 100% ва майдонлар (margins) «йўқ» бўлсин. Ҳар бир дона товарга битта ёрлиқ ёпиштирилади ва эски штрих-кодлар ёпилади.")}
        </p>
        <p style={{ margin: 0 }}>
          {t("Жами ёрлиқ")}: <strong>{labels.length}</strong> · {t("Варақ")}: {Math.ceil((labels.length + skip) / PER_SHEET)}
        </p>
        {missing.length > 0 && (
          <div className="alert warn">
            {t("FNSKU киритилмаган товарлар")}: {missing.join(", ")}
          </div>
        )}
        <form className="actions" style={{ alignItems: "end" }}>
          <div>
            <label htmlFor="skip">{t("Варақ бошида ўтказиб юбориш (ишлатилган ёрлиқлар)")}</label>
            <input id="skip" name="skip" type="number" min={0} max={PER_SHEET - 1} defaultValue={skip} style={{ maxWidth: 120 }} />
          </div>
          <button className="btn secondary" type="submit">{t("Қўллаш")}</button>
          <PrintButton label={t("Чоп этиш")} />
        </form>
      </div>

      <div className="label-sheet">
        {Array.from({ length: skip }, (_, i) => (
          <div key={`skip-${i}`} className="label empty" />
        ))}
        {labels.map((l) => (
          <div key={l.key} className="label">
            <div className="barcode" dangerouslySetInnerHTML={{ __html: svg(l.fnsku) }} />
            <div className="fnsku">{l.fnsku}</div>
            <div className="title">{l.title}</div>
            <div className="cond">New · Made in Uzbekistan</div>
          </div>
        ))}
      </div>
    </>
  );
}
