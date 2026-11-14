import { Suspense } from 'react';
import { LoginPage } from '@/components/login-page';
import { LoginForm } from '@/components/login-form';
export default function Forgot() {
  return (
    <LoginPage>
      <Suspense>
        <LoginForm mode="forgot" />
      </Suspense>
    </LoginPage>
  );
}
