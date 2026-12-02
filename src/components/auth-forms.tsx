"use client";

import { useActionState } from "react";
import { logInAction, signUpAction, type FormState } from "@/app/actions/auth";
import { FormError, SubmitButton } from "./form-bits";

const initial: FormState = {};

export function LogInForm() {
  const [state, action] = useActionState(logInAction, initial);
  return (
    <form action={action} className="space-y-4">
      <FormError message={state.error} />
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input className="field" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input className="field" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <SubmitButton>Log in</SubmitButton>
    </form>
  );
}

export function SignUpForm() {
  const [state, action] = useActionState(signUpAction, initial);
  return (
    <form action={action} className="space-y-4">
      <FormError message={state.error} />
      <div>
        <label className="label" htmlFor="name">Your name</label>
        <input className="field" id="name" name="name" autoComplete="name" required minLength={2} maxLength={80} />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input className="field" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input className="field" id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <p className="mt-1.5 text-[13px] text-muted">At least 8 characters.</p>
      </div>
      <SubmitButton>Create my account</SubmitButton>
    </form>
  );
}
