import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { ErrorBox } from "../../../ErrorBox";
import { ProductForm } from "../ProductForm";

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser();
  const t = await getT();
  const { error } = await searchParams;
  return (
    <>
      <h1>{t("Янги товар қўшиш")}</h1>
      <p className="muted">
        {t("Ўзбек ёки рус тилида ёзинг — инглизчага таржимани биз қиламиз.")}{" "}
        {t("Ҳаммасини ҳозир тўлдиришингиз шарт эмас: қоралама сифатида сақлаб, кейин давом эттиришингиз мумкин.")}
      </p>
      <ErrorBox error={error} />
      <ProductForm t={t} />
    </>
  );
}
