import Link from "next/link";
import { login } from "@/lib/actions";
import { ErrorBox } from "../ErrorBox";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="narrow">
      <h1>Кириш</h1>
      <ErrorBox error={error} />
      <form action={login} className="card stack">
        <div>
          <label htmlFor="phone">Телефон рақам</label>
          <input id="phone" name="phone" type="tel" placeholder="+998 90 123 45 67" required />
        </div>
        <div>
          <label htmlFor="password">Парол</label>
          <input id="password" name="password" type="password" required />
        </div>
        <button className="btn" type="submit">Кириш</button>
      </form>
      <p className="muted">Ҳисобингиз йўқми? <Link href="/register">Рўйхатдан ўтинг</Link></p>
    </div>
  );
}
