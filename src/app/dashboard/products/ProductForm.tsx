import type { Product } from "@prisma/client";
import { saveProductDraft, submitProduct } from "@/lib/actions";
import type { T } from "@/lib/i18n";
import { CATEGORIES, FOOD_CATEGORIES, parseJsonArray } from "@/lib/status";
import { SubmitButton } from "../../SubmitButton";

/** Янги товар ва таҳрир саҳифалари учун умумий форма. */
export function ProductForm({ t, product }: { t: T; product?: Product }) {
  const p = product;
  const images = parseJsonArray(p?.images);
  const foodOpen = Boolean(
    p && (FOOD_CATEGORIES.includes(p.category) || p.lotNumber || p.expiryDate || p.allergens || p.containsSulfites),
  );
  const num = (v: number | null | undefined) => (v ? String(v) : "");

  return (
    <form className="card stack">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div>
        <label htmlFor="nameUz">{t("Товар номи")}</label>
        <input id="nameUz" name="nameUz" defaultValue={p?.nameUz} placeholder={t("Масалан: Қўлда тўқилган атлас рўмол")} required />
      </div>
      <div>
        <label htmlFor="descriptionUz">
          {t("Тавсиф")} <span className="hint">({t("нимадан, қандай қилинган, ўлчами, ранги, қандай ишлатилади")})</span>
        </label>
        <textarea id="descriptionUz" name="descriptionUz" defaultValue={p?.descriptionUz} />
      </div>
      <div className="row">
        <div>
          <label htmlFor="category">{t("Категория")}</label>
          <select id="category" name="category" defaultValue={p?.category}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(c)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="brand">
            {t("Бренд")} <span className="hint">({t("бўлса")})</span>
          </label>
          <input id="brand" name="brand" defaultValue={p?.brand ?? ""} />
        </div>
      </div>
      <div>
        <label htmlFor="materials">{t("Материал ёки таркиби")}</label>
        <input id="materials" name="materials" defaultValue={p?.materials ?? ""} placeholder={t("Масалан: 100% ипак")} />
      </div>
      <div className="row">
        <div>
          <label htmlFor="costUzs">
            {t("Бир дона таннархи")} <span className="hint">({t("сўм")})</span>
          </label>
          <input id="costUzs" name="costUzs" inputMode="numeric" defaultValue={num(p?.costUzs)} />
        </div>
        <div>
          <label htmlFor="quantity">{t("Нечта бера оласиз")}</label>
          <input id="quantity" name="quantity" type="number" min={0} defaultValue={num(p?.quantity)} />
        </div>
        <div>
          <label htmlFor="weightKg">
            {t("Оғирлиги")} <span className="hint">({t("кг, қадоқ билан")})</span>
          </label>
          <input id="weightKg" name="weightKg" inputMode="decimal" defaultValue={num(p?.weightKg)} />
        </div>
      </div>
      <div className="row">
        <div>
          <label htmlFor="lengthCm">{t("Узунлиги (см)")}</label>
          <input id="lengthCm" name="lengthCm" inputMode="decimal" defaultValue={num(p?.lengthCm)} />
        </div>
        <div>
          <label htmlFor="widthCm">{t("Эни (см)")}</label>
          <input id="widthCm" name="widthCm" inputMode="decimal" defaultValue={num(p?.widthCm)} />
        </div>
        <div>
          <label htmlFor="heightCm">{t("Баландлиги (см)")}</label>
          <input id="heightCm" name="heightCm" inputMode="decimal" defaultValue={num(p?.heightCm)} />
        </div>
      </div>
      <div>
        <label htmlFor="gtin">
          {t("Штрих-код")} <span className="hint">({t("UPC/EAN, бўлса — бўлмаса биз ёрдам берамиз")})</span>
        </label>
        <input id="gtin" name="gtin" inputMode="numeric" defaultValue={p?.gtin ?? ""} />
      </div>

      <details className="fieldset" open={foodOpen}>
        <summary>{t("Озиқ-овқат маҳсулотлари учун (қуруқ мева, зираворлар, чой)")}</summary>
        <p className="muted">
          {t("АҚШга озиқ-овқат юбориш учун FDA талаблари бор: инглизча ёрлиқ, таркиб, аллергенлар ва ишлаб чиқарувчининг FDA рўйхат рақами.")}
        </p>
        <div className="row">
          <div>
            <label htmlFor="lotNumber">{t("Партия / лот рақами")}</label>
            <input id="lotNumber" name="lotNumber" defaultValue={p?.lotNumber ?? ""} />
          </div>
          <div>
            <label htmlFor="expiryDate">{t("Яроқлилик муддати")}</label>
            <input
              id="expiryDate"
              name="expiryDate"
              type="date"
              defaultValue={p?.expiryDate ? p.expiryDate.toISOString().slice(0, 10) : ""}
            />
          </div>
          <div>
            <label htmlFor="countryOfOrigin">{t("Келиб чиқиш мамлакати")}</label>
            <input id="countryOfOrigin" name="countryOfOrigin" maxLength={2} defaultValue={p?.countryOfOrigin ?? "UZ"} />
          </div>
        </div>
        <div>
          <label htmlFor="allergens">{t("Аллергенлар")}</label>
          <input id="allergens" name="allergens" defaultValue={p?.allergens ?? ""} placeholder={t("Масалан: ёнғоқ, кунжут")} />
        </div>
        <label className="checkbox">
          <input type="checkbox" name="containsSulfites" value="1" defaultChecked={p?.containsSulfites} />
          {t("Таркибида сульфит бор (масалан, олтингугурт диоксиди билан ишланган қуруқ мева)")}
        </label>
      </details>

      {images.length > 0 && (
        <div>
          <label>{t("Ҳозирги суратлар")}</label>
          <div className="thumbs">
            {images.map((src) => (
              <label key={src} className="thumb-remove">
                <img src={src} alt="" />
                <span>
                  <input type="checkbox" name="removeImage" value={src} /> {t("Ўчириш")}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
      <div>
        <label htmlFor="images">
          {images.length > 0 ? t("Сурат қўшиш") : t("Суратлар")}{" "}
          <span className="hint">({t("1–9 та, оқ фонда, JPG/PNG/WEBP, ҳар бири 10 МБ гача")})</span>
        </label>
        <input id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple />
      </div>

      <div className="actions">
        <SubmitButton className="btn secondary" formAction={saveProductDraft} pendingLabel={t("Сақланмоқда…")}>
          {t("Қоралама сифатида сақлаш")}
        </SubmitButton>
        <SubmitButton formAction={submitProduct} pendingLabel={t("Юборилмоқда…")}>
          {p?.status === "REJECTED" ? t("Тузатиб қайта юбориш") : t("Кўриб чиқишга юбориш")}
        </SubmitButton>
      </div>
    </form>
  );
}
