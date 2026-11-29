import { requireUser } from "@/lib/auth";
import { createProduct } from "@/lib/actions";
import { getT } from "@/lib/i18n-server";
import { CATEGORIES } from "@/lib/status";
import { ErrorBox } from "../../../ErrorBox";

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser();
  const t = await getT();
  const { error } = await searchParams;
  return (
    <>
      <h1>{t("Янги товар қўшиш")}</h1>
      <p className="muted">{t("Ўзбек ёки рус тилида ёзинг — инглизчага таржимани биз қиламиз.")}</p>
      <ErrorBox error={error} />
      <form action={createProduct} className="card stack">
        <div>
          <label htmlFor="nameUz">{t("Товар номи")}</label>
          <input id="nameUz" name="nameUz" placeholder={t("Масалан: Қўлда тўқилган атлас рўмол")} required />
        </div>
        <div>
          <label htmlFor="descriptionUz">
            {t("Тавсиф")} <span className="hint">({t("нимадан, қандай қилинган, ўлчами, ранги, қандай ишлатилади")})</span>
          </label>
          <textarea id="descriptionUz" name="descriptionUz" required />
        </div>
        <div className="row">
          <div>
            <label htmlFor="category">{t("Категория")}</label>
            <select id="category" name="category">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{t(c)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="brand">
              {t("Бренд")} <span className="hint">({t("бўлса")})</span>
            </label>
            <input id="brand" name="brand" />
          </div>
        </div>
        <div>
          <label htmlFor="materials">{t("Материал ёки таркиби")}</label>
          <input id="materials" name="materials" placeholder={t("Масалан: 100% ипак")} />
        </div>
        <div className="row">
          <div>
            <label htmlFor="costUzs">
              {t("Бир дона таннархи")} <span className="hint">({t("сўм")})</span>
            </label>
            <input id="costUzs" name="costUzs" inputMode="numeric" required />
          </div>
          <div>
            <label htmlFor="quantity">{t("Нечта бера оласиз")}</label>
            <input id="quantity" name="quantity" type="number" min={1} required />
          </div>
          <div>
            <label htmlFor="weightKg">
              {t("Оғирлиги")} <span className="hint">({t("кг, қадоқ билан")})</span>
            </label>
            <input id="weightKg" name="weightKg" inputMode="decimal" required />
          </div>
        </div>
        <div className="row">
          <div>
            <label htmlFor="lengthCm">{t("Узунлиги (см)")}</label>
            <input id="lengthCm" name="lengthCm" inputMode="decimal" />
          </div>
          <div>
            <label htmlFor="widthCm">{t("Эни (см)")}</label>
            <input id="widthCm" name="widthCm" inputMode="decimal" />
          </div>
          <div>
            <label htmlFor="heightCm">{t("Баландлиги (см)")}</label>
            <input id="heightCm" name="heightCm" inputMode="decimal" />
          </div>
        </div>
        <div>
          <label htmlFor="gtin">
            {t("Штрих-код")} <span className="hint">({t("UPC/EAN, бўлса — бўлмаса биз ёрдам берамиз")})</span>
          </label>
          <input id="gtin" name="gtin" inputMode="numeric" />
        </div>
        <div>
          <label htmlFor="images">
            {t("Суратлар")} <span className="hint">({t("1–9 та, оқ фонда, JPG/PNG/WEBP, ҳар бири 10 МБ гача")})</span>
          </label>
          <input id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple required />
        </div>
        <button className="btn" type="submit">{t("Юбориш")}</button>
      </form>
    </>
  );
}
