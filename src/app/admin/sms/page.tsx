import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n-server";
import { formatDateTime, translator } from "@/lib/i18n";
import { smsConfigured } from "@/lib/sms";

export default async function AdminSms() {
  await requireAdmin();
  const lang = await getLang();
  const t = translator(lang);
  const configured = smsConfigured();
  const resets = await db.passwordReset.findMany({
    where: { createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } },
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const now = new Date();

  return (
    <>
      <h1>{t("Паролни тиклаш кодлари")}</h1>
      {configured ? (
        <div className="alert ok">{t("SMS Eskiz орқали юборилади. Кодлар бу ерда кўрсатилмайди.")}</div>
      ) : (
        <div className="alert warn">
          {t(
            "Синов режими: ESKIZ_EMAIL ва ESKIZ_PASSWORD созланмаган, SMS юборилмайди. Фойдаланувчи паролини тиклаш учун пастдаги кодни унга телефон ёки Telegram орқали айтинг.",
          )}
        </div>
      )}
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Сана")}</th>
              <th>{t("Фойдаланувчи")}</th>
              {!configured && <th>{t("Код")}</th>}
              <th>{t("Ҳолат")}</th>
            </tr>
          </thead>
          <tbody>
            {resets.map((r) => {
              const status = r.usedAt
                ? { cls: "LISTED", label: t("Ишлатилди") }
                : r.expiresAt < now || r.attempts >= 5
                  ? { cls: "REJECTED", label: t("Муддати ўтди") }
                  : { cls: "IN_REVIEW", label: t("Фаол") };
              return (
                <tr key={r.id}>
                  <td>{formatDateTime(r.createdAt, lang)}</td>
                  <td>
                    {r.user.name} · {r.user.company}
                    <br />
                    <span className="muted">{r.user.phone}</span>
                  </td>
                  {!configured && (
                    <td>
                      <strong className="code-cell">{status.cls === "IN_REVIEW" ? r.mockCode : "••••••"}</strong>
                    </td>
                  )}
                  <td>
                    <span className={`badge ${status.cls}`}>{status.label}</span>
                  </td>
                </tr>
              );
            })}
            {resets.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">{t("Охирги 24 соатда сўровлар йўқ")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
