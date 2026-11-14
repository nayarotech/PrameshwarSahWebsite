import identityPortrait from '@/assets/identity-portrait.webp';
import { getSettings } from '@/lib/content';

export async function LoginPage({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <main className="login-page">
      <section className="login-brand-side">
        <div className="login-logo">
          <img
            src={settings.logoId ? `/api/media/${settings.logoId}` : identityPortrait.src}
            alt=""
            width={64}
            height={64}
          />
        </div>
        <div>
          <span className="eyebrow">Website administration</span>
          <h1>{settings.nameNe}</h1>
        </div>
        <p>Secure access to website content.</p>
      </section>
      <section className="login-form-side">{children}</section>
    </main>
  );
}
