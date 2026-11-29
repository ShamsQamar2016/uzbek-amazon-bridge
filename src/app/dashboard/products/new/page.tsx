import { requireUser } from "@/lib/auth";
import { createProduct } from "@/lib/actions";
import { CATEGORIES } from "@/lib/status";
import { ErrorBox } from "../../../ErrorBox";

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser();
  const { error } = await searchParams;
  return (
    <>
      <h1>Янги товар қўшиш</h1>
      <p className="muted">Ўзбек тилида ёзинг — инглизчага таржимани биз қиламиз.</p>
      <ErrorBox error={error} />
      <form action={createProduct} className="card stack">
        <div>
          <label htmlFor="nameUz">Товар номи</label>
          <input id="nameUz" name="nameUz" placeholder="Масалан: Қўлда тўқилган атлас рўмол" required />
        </div>
        <div>
          <label htmlFor="descriptionUz">Тавсиф <span className="hint">(нимадан, қандай қилинган, ўлчами, ранги, қандай ишлатилади)</span></label>
          <textarea id="descriptionUz" name="descriptionUz" required />
        </div>
        <div className="row">
          <div>
            <label htmlFor="category">Категория</label>
            <select id="category" name="category">
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="brand">Бренд <span className="hint">(бўлса)</span></label>
            <input id="brand" name="brand" />
          </div>
        </div>
        <div>
          <label htmlFor="materials">Материал ёки таркиби</label>
          <input id="materials" name="materials" placeholder="Масалан: 100% ипак" />
        </div>
        <div className="row">
          <div>
            <label htmlFor="costUzs">Бир дона таннархи <span className="hint">(сўм)</span></label>
            <input id="costUzs" name="costUzs" inputMode="numeric" required />
          </div>
          <div>
            <label htmlFor="quantity">Нечта бера оласиз</label>
            <input id="quantity" name="quantity" type="number" min={1} required />
          </div>
          <div>
            <label htmlFor="weightKg">Оғирлиги <span className="hint">(кг, қадоқ билан)</span></label>
            <input id="weightKg" name="weightKg" inputMode="decimal" required />
          </div>
        </div>
        <div className="row">
          <div><label htmlFor="lengthCm">Узунлиги (см)</label><input id="lengthCm" name="lengthCm" inputMode="decimal" /></div>
          <div><label htmlFor="widthCm">Эни (см)</label><input id="widthCm" name="widthCm" inputMode="decimal" /></div>
          <div><label htmlFor="heightCm">Баландлиги (см)</label><input id="heightCm" name="heightCm" inputMode="decimal" /></div>
        </div>
        <div>
          <label htmlFor="gtin">Штрих-код <span className="hint">(UPC/EAN, бўлса — бўлмаса биз ёрдам берамиз)</span></label>
          <input id="gtin" name="gtin" inputMode="numeric" />
        </div>
        <div>
          <label htmlFor="images">Суратлар <span className="hint">(1–9 та, оқ фонда, JPG/PNG/WEBP, ҳар бири 10 МБ гача)</span></label>
          <input id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple required />
        </div>
        <button className="btn" type="submit">Юбориш</button>
      </form>
    </>
  );
}
