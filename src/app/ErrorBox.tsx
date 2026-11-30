import { getT } from "@/lib/i18n-server";

export async function ErrorBox({ error }: { error?: string }) {
  if (!error) return null;
  const t = await getT();
  return (
    <div className="alert error" role="alert">
      {t(error)}
    </div>
  );
}
