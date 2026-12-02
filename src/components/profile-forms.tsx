"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { updateNameAction, uploadAvatarAction, type SimpleState } from "@/app/actions/member";
import { FormError, SubmitButton } from "./form-bits";

/** Shrink the photo in the browser so the upload is small even from a phone camera. */
async function downscale(file: File, maxSide: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("could not encode"))), "image/jpeg", 0.86),
  );
}

export function PhotoUploader({ photoUrl, name }: { photoUrl: string | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(undefined);
    try {
      const blob = await downscale(file, 900).catch(() => file);
      const data = new FormData();
      data.set("photo", new File([blob], "photo.jpg", { type: blob.type || "image/jpeg" }));
      const result = await uploadAvatarAction(data);
      if (result.error) setError(result.error);
      else router.refresh();
    } catch {
      setError("The photo could not be uploaded. Try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-line bg-club-soft">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- served by an authenticated route
          <img src={photoUrl} alt={`Photo of ${name}`} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full w-full place-items-center text-[12px] text-muted">No photo</div>
        )}
      </div>
      <div className="min-w-0">
        <input ref={input} id="photo" type="file" accept="image/*" className="sr-only" onChange={onChange} disabled={busy} />
        <label htmlFor="photo" className={`btn-quiet cursor-pointer !py-2.5 ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? "Uploading…" : photoUrl ? "Change photo" : "Add a photo"}
        </label>
        <p className="mt-2 text-[13px] text-muted">A clear photo of your face. Staff compare it with you at the counter.</p>
        {error ? <p role="alert" className="mt-2 text-[13px] text-stamp">{error}</p> : null}
      </div>
    </div>
  );
}

const initial: SimpleState = {};

export function NameForm({ name }: { name: string }) {
  const [state, action] = useActionState(updateNameAction, initial);
  return (
    <form action={action} className="space-y-3">
      <FormError message={state.error} />
      <div>
        <label className="label" htmlFor="name">Name on the card</label>
        <input className="field" id="name" name="name" defaultValue={name} required minLength={2} maxLength={80} autoComplete="name" />
      </div>
      <div className="flex items-center gap-3">
        <SubmitButton className="btn-quiet">Save name</SubmitButton>
        {state.ok ? <span role="status" className="text-[14px] text-club">Saved.</span> : null}
      </div>
    </form>
  );
}
