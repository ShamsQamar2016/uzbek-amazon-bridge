import Link from "next/link";
import { register } from "@/lib/actions";
import { ErrorBox } from "../ErrorBox";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="narrow">
      <h1>Рўйхатдан ўтиш</h1>
      <ErrorBox error={error} />
      <form action={register} className="card stack">
        <div>
          <label htmlFor="name">Исм-фамилия</label>
          <input id="name" name="name" required />
        </div>
        <div>
          <label htmlFor="company">Корхона ёки бренд номи</label>
          <input id="company" name="company" required />
        </div>
        <div>
          <label htmlFor="city">Шаҳар / вилоят</label>
          <input id="city" name="city" placeholder="Масалан: Марғилон" />
        </div>
        <div>
          <label htmlFor="phone">Телефон рақам</label>
          <input id="phone" name="phone" type="tel" placeholder="+998 90 123 45 67" required />
        </div>
        <div>
          <label htmlFor="password">Парол <span className="hint">(камида 8 белги)</span></label>
          <input id="password" name="password" type="password" minLength={8} required />
        </div>
        <button className="btn" type="submit">Рўйхатдан ўтиш</button>
      </form>
      <p className="muted">Ҳисобингиз борми? <Link href="/login">Кириш</Link></p>
    </div>
  );
}
