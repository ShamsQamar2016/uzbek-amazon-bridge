import { requireUser } from "@/lib/auth";
import { updateProfile } from "@/lib/actions";
import { getT } from "@/lib/i18n-server";
import { ErrorBox } from "../../ErrorBox";
import { SubmitButton } from "../../SubmitButton";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const user = await requireUser();
  const t = await getT();
  const { error, ok } = await searchParams;

  return (
    <div className="narrow" style={{ maxWidth: 560 }}>
      <h1>{t("Профил")}</h1>
      {ok && <div className="alert ok">{t("Профил сақланди")}</div>}
      <ErrorBox error={error} />
      <form action={updateProfile} className="card stack">
        <div>
          <label htmlFor="phone">{t("Телефон рақам")}</label>
          <input id="phone" value={user.phone} disabled />
        </div>
        <div>
          <label htmlFor="name">{t("Исм-фамилия")}</label>
          <input id="name" name="name" defaultValue={user.name} required />
        </div>
        <div>
          <label htmlFor="company">{t("Корхона ёки бренд номи")}</label>
          <input id="company" name="company" defaultValue={user.company} required />
        </div>
        <div>
          <label htmlFor="city">{t("Шаҳар / вилоят")}</label>
          <input id="city" name="city" defaultValue={user.city ?? ""} />
        </div>

        <h2 style={{ margin: "12px 0 0" }}>{t("Банк реквизитлари")}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {t("Сотувлардан тушган пулни шу ҳисобга ўтказамиз.")}
        </p>
        <div>
          <label htmlFor="bankName">{t("Банк номи")}</label>
          <input id="bankName" name="bankName" defaultValue={user.bankName ?? ""} />
        </div>
        <div>
          <label htmlFor="bankAccount">
            {t("Ҳисоб рақами")} <span className="hint">(20 {t("рақам")})</span>
          </label>
          <input id="bankAccount" name="bankAccount" inputMode="numeric" maxLength={24} defaultValue={user.bankAccount ?? ""} />
        </div>
        <div className="row">
          <div>
            <label htmlFor="bankMfo">
              {t("МФО")} <span className="hint">(5 {t("рақам")})</span>
            </label>
            <input id="bankMfo" name="bankMfo" inputMode="numeric" maxLength={5} defaultValue={user.bankMfo ?? ""} />
          </div>
          <div>
            <label htmlFor="taxId">{t("СТИР ёки ЖШШИР")}</label>
            <input id="taxId" name="taxId" inputMode="numeric" maxLength={14} defaultValue={user.taxId ?? ""} />
          </div>
        </div>

        <h2 style={{ margin: "12px 0 0" }}>{t("Озиқ-овқат ишлаб чиқарувчилари учун")}</h2>
        <div>
          <label htmlFor="fdaRegistration">
            {t("FDA рўйхат рақами")} <span className="hint">({t("бўлса")})</span>
          </label>
          <input id="fdaRegistration" name="fdaRegistration" inputMode="numeric" defaultValue={user.fdaRegistration ?? ""} />
        </div>

        <SubmitButton pendingLabel={t("Сақланмоқда…")}>{t("Сақлаш")}</SubmitButton>
      </form>
    </div>
  );
}
