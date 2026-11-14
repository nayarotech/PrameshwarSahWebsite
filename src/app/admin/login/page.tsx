import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { LoginForm } from '@/components/login-form';
import { LoginPage } from '@/components/login-page';
export default async function Login() {
  if (await currentUser()) redirect('/admin');
  return (
    <LoginPage>
      <Suspense>
        <LoginForm />
      </Suspense>
    </LoginPage>
  );
}
