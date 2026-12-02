"use client";

import { useActionState } from "react";
import { createPartnerAction, createPerkAction, setPartnerPinAction, type AdminState } from "@/app/actions/admin";
import { FormError, SubmitButton } from "./form-bits";

const initial: AdminState = {};

export function NewPartnerForm() {
  const [state, action] = useActionState(createPartnerAction, initial);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1.4fr_1fr_0.7fr_auto] sm:items-end">
      <div className="sm:col-span-4">
        <FormError message={state.error} />
      </div>
      <div>
        <label className="label" htmlFor="partner-name">Partner name</label>
        <input className="field" id="partner-name" name="name" required minLength={2} maxLength={80} />
      </div>
      <div>
        <label className="label" htmlFor="partner-category">Category</label>
        <input className="field" id="partner-category" name="category" placeholder="Coffee, Classes…" maxLength={40} />
      </div>
      <div>
        <label className="label" htmlFor="partner-pin">Staff PIN</label>
        <input className="field font-mono" id="partner-pin" name="pin" inputMode="numeric" pattern="\d{4,6}" required placeholder="4–6 digits" autoComplete="off" />
      </div>
      <SubmitButton className="btn-primary">Add partner</SubmitButton>
    </form>
  );
}

export function NewPerkForm({ partnerId, partnerName }: { partnerId: string; partnerName: string }) {
  const [state, action] = useActionState(createPerkAction.bind(null, partnerId), initial);
  const id = `perk-${partnerId}`;
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1.2fr_1.6fr_0.6fr_auto] sm:items-end" aria-label={`Add a perk for ${partnerName}`}>
      <div className="sm:col-span-4">
        <FormError message={state.error} />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-title`}>New perk</label>
        <input className="field" id={`${id}-title`} name="title" required minLength={2} maxLength={80} placeholder="Free flat white" />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-description`}>Description</label>
        <input className="field" id={`${id}-description`} name="description" maxLength={200} />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-limit`}>Per month</label>
        <input className="field" id={`${id}-limit`} name="monthlyLimit" inputMode="numeric" placeholder="no limit" />
      </div>
      <SubmitButton className="btn-quiet">Add perk</SubmitButton>
    </form>
  );
}

export function PinForm({ partnerId, partnerName }: { partnerId: string; partnerName: string }) {
  const [state, action] = useActionState(setPartnerPinAction.bind(null, partnerId), initial);
  const id = `pin-${partnerId}`;
  return (
    <form action={action} className="flex flex-wrap items-end gap-2" aria-label={`Change the PIN for ${partnerName}`}>
      <div>
        <label className="label" htmlFor={id}>New staff PIN</label>
        <input className="field !w-36 font-mono" id={id} name="pin" inputMode="numeric" pattern="\d{4,6}" required placeholder="4–6 digits" autoComplete="off" />
      </div>
      <SubmitButton className="btn-quiet">Change PIN</SubmitButton>
      {state.error ? <span role="alert" className="text-[13px] text-stamp">{state.error}</span> : null}
      {state.ok ? <span role="status" className="text-[13px] text-club">PIN changed.</span> : null}
    </form>
  );
}
