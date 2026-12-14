"use client";

import { Check, Loader2 } from "lucide-react";
import { useActionState, useState, useEffect } from "react";
import {
  addDocumentAction,
  addPersonAction,
  saveDetailsAction,
  startOrganizationAction,
  submitApplicationAction,
  type FormMessage,
} from "@/app/org/(portal)/actions";
import { FormSelect } from "@/components/form-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useScrollToError } from "@/components/use-scroll-to-error";
import { bankCodeLabel } from "@/modules/orgs/rules";
import { keepValues } from "./keep-values";

type Country = { code: string; name: string };

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

function Result({ state, okText }: { state: FormMessage; okText?: string }) {
  if (!state) return null;
  if (state.ok)
    return okText ? (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Check className="size-3.5" /> {okText}
      </p>
    ) : null;
  return (
    <p role="alert" className="text-xs text-destructive">
      {state.message ?? "Fix the highlighted fields and save again."}
    </p>
  );
}

/** First step after signing up: the legal name and country. */
export function StartForm({ countries }: { countries: readonly Country[] }) {
  const [state, action, pending] = useActionState(
    startOrganizationAction,
    null,
  );
  const ref = useScrollToError(state);
  return (
    <form ref={ref} action={action} className="flex max-w-md flex-col gap-4">
      <Field label="Legal name of the organization" htmlFor="name">
        <Input id="name" name="name" required maxLength={200} />
      </Field>
      <Field
        label="Country of registration"
        htmlFor="country"
        hint="This decides how your organization is paid and which documents we need. It can't be changed later."
      >
        <FormSelect
          id="country"
          name="country"
          required
          placeholder="Choose a country"
          options={countries.map((c) => ({ value: c.code, label: c.name }))}
        />
      </Field>
      <Result state={state} />
      <Button type="submit" className="w-fit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Start application
      </Button>
    </form>
  );
}

export type DetailsValues = {
  name: string;
  country: string;
  address: string;
  registrationNumber: string;
  fcraNumber: string | null;
  charityNumber: string | null;
  website: string | null;
  phone: string;
  email: string;
  bankAccountName: string;
  bankName: string;
  /** Last four digits of the saved number; the number itself never leaves the server. */
  bankAccountLast4: string;
  bankCode: string;
  bankSwift: string | null;
};

/** Legal details. India asks for the FCRA number, other countries a charity number. */
export function DetailsForm({
  values,
  countries,
  disabled,
}: {
  values: DetailsValues;
  countries: readonly Country[];
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState(saveDetailsAction, null);
  const [country, setCountry] = useState(values.country);
  const errors = state?.errors ?? {};
  const ref = useScrollToError(state);
  return (
    <form
      ref={ref}
      onSubmit={keepValues(action)}
      className="flex flex-col gap-4"
    >
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
        <Field label="Legal name" htmlFor="name" error={errors.name}>
          <Input
            id="name"
            name="name"
            defaultValue={values.name}
            maxLength={200}
            required
          />
        </Field>
        <Field label="Country" htmlFor="country" error={errors.country}>
          <FormSelect
            id="country"
            name="country"
            disabled={disabled}
            invalid={Boolean(errors.country)}
            value={country}
            onValueChange={setCountry}
            options={countries.map((c) => ({ value: c.code, label: c.name }))}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field
            label="Registered address"
            htmlFor="address"
            error={errors.address}
          >
            <Textarea
              id="address"
              name="address"
              rows={2}
              defaultValue={values.address}
              maxLength={500}
              required
            />
          </Field>
        </div>
        <Field
          label="Registration number"
          htmlFor="registrationNumber"
          error={errors.registrationNumber}
          hint="Trust, society or company registration number."
        >
          <Input
            id="registrationNumber"
            name="registrationNumber"
            defaultValue={values.registrationNumber}
            maxLength={100}
            required
          />
        </Field>
        {country === "IN" ? (
          <Field
            label="FCRA registration number"
            htmlFor="fcraNumber"
            error={errors.fcraNumber}
            hint="9 digits. Needed to receive donations from abroad."
          >
            <Input
              id="fcraNumber"
              name="fcraNumber"
              inputMode="numeric"
              defaultValue={values.fcraNumber ?? ""}
              maxLength={12}
              required
            />
          </Field>
        ) : (
          <Field
            label="Charity or tax registration number"
            htmlFor="charityNumber"
            error={errors.charityNumber}
          >
            <Input
              id="charityNumber"
              name="charityNumber"
              defaultValue={values.charityNumber ?? ""}
              maxLength={100}
              required
            />
          </Field>
        )}
        <Field
          label="Contact email"
          htmlFor="email"
          error={errors.email}
          hint="Where we send review results and other notices."
        >
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={values.email}
            required
          />
        </Field>
        <Field label="Phone" htmlFor="phone" error={errors.phone}>
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={values.phone}
            maxLength={30}
            required
          />
        </Field>
        <Field
          label="Website (optional)"
          htmlFor="website"
          error={errors.website}
        >
          <Input
            id="website"
            name="website"
            type="url"
            placeholder="https://"
            defaultValue={values.website ?? ""}
            maxLength={200}
          />
        </Field>
      </fieldset>
      <fieldset
        disabled={disabled}
        className="grid gap-4 border-t pt-4 sm:grid-cols-2"
      >
        <legend className="mb-1 text-sm font-medium sm:col-span-2">
          Bank account for donations
        </legend>
        <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
          The organization&apos;s own account, in its legal name
          {country === "IN" ? " (your FCRA account for foreign donations)" : ""}
          . The account number is stored encrypted and only our team can see it.
        </p>
        <Field
          label="Name on the account"
          htmlFor="bankAccountName"
          error={errors.bankAccountName}
        >
          <Input
            id="bankAccountName"
            name="bankAccountName"
            defaultValue={values.bankAccountName}
            maxLength={200}
            required
          />
        </Field>
        <Field label="Bank name" htmlFor="bankName" error={errors.bankName}>
          <Input
            id="bankName"
            name="bankName"
            defaultValue={values.bankName}
            maxLength={200}
            required
          />
        </Field>
        <Field
          label="Account number or IBAN"
          htmlFor="bankAccountNumber"
          error={errors.bankAccountNumber}
          hint={
            values.bankAccountLast4
              ? `Saved: ending ${values.bankAccountLast4}. Leave empty to keep it.`
              : undefined
          }
        >
          <Input
            id="bankAccountNumber"
            name="bankAccountNumber"
            autoComplete="off"
            inputMode="text"
            maxLength={40}
            required={!values.bankAccountLast4}
          />
        </Field>
        <Field
          label={bankCodeLabel(country)}
          htmlFor="bankCode"
          error={errors.bankCode}
        >
          <Input
            id="bankCode"
            name="bankCode"
            defaultValue={values.bankCode}
            maxLength={40}
            required
          />
        </Field>
        <Field
          label="SWIFT / BIC (optional)"
          htmlFor="bankSwift"
          error={errors.bankSwift}
          hint="Needed for international transfers."
        >
          <Input
            id="bankSwift"
            name="bankSwift"
            defaultValue={values.bankSwift ?? ""}
            maxLength={11}
          />
        </Field>
      </fieldset>
      {!disabled && (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Save details
          </Button>
          <Result state={state} okText="Saved." />
        </div>
      )}
    </form>
  );
}

function useResetOnSuccess(state: FormMessage) {
  const ref = useScrollToError(state?.ok ? null : state);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state, ref]);
  return ref;
}

/** Adds an owner or trustee with an ID document. */
export function AddPersonForm() {
  const [state, action, pending] = useActionState(addPersonAction, null);
  const ref = useResetOnSuccess(state);
  return (
    <form
      ref={ref}
      action={action}
      className="grid gap-3 sm:grid-cols-[1fr_9rem_1fr_auto] sm:items-end"
    >
      <Field label="Full name" htmlFor="person-name">
        <Input id="person-name" name="name" required maxLength={120} />
      </Field>
      <Field label="Role" htmlFor="person-role">
        <FormSelect
          id="person-role"
          name="role"
          defaultValue="TRUSTEE"
          options={[
            { value: "OWNER", label: "Owner" },
            { value: "TRUSTEE", label: "Trustee" },
          ]}
        />
      </Field>
      <Field label="ID document" htmlFor="person-file">
        <Input
          id="person-file"
          name="file"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          required
        />
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Add
      </Button>
      <div className="sm:col-span-4">
        <Result state={state} okText="Added." />
      </div>
    </form>
  );
}

/** Uploads one document of the chosen type. */
export function AddDocumentForm({
  choices,
  next,
}: {
  choices: { value: string; label: string }[];
  /** The first document still missing, picked for the next upload. */
  next?: string;
}) {
  const [state, action, pending] = useActionState(addDocumentAction, null);
  const ref = useResetOnSuccess(state);
  return (
    <form
      ref={ref}
      action={action}
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <Field label="Document" htmlFor="doc-kind">
        <FormSelect
          // A new key after each upload moves the choice to what's still missing.
          key={`${next}:${choices.map((c) => c.value).join()}`}
          id="doc-kind"
          name="kind"
          defaultValue={next ?? choices[0]?.value}
          options={choices}
        />
      </Field>
      <Field label="File (PDF, JPG or PNG, up to 5 MB)" htmlFor="doc-file">
        <Input
          id="doc-file"
          name="file"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          required
        />
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Upload
      </Button>
      <div className="sm:col-span-3">
        <Result state={state} okText="Uploaded." />
      </div>
    </form>
  );
}

/** Sends the application. */
export function SubmitApplication({
  ready,
  resubmit,
}: {
  ready: boolean;
  resubmit: boolean;
}) {
  const [state, action, pending] = useActionState(
    submitApplicationAction,
    null,
  );
  const ref = useScrollToError(state?.ok ? null : state);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-2">
      <Button type="submit" className="w-fit" disabled={!ready || pending}>
        {pending && <Loader2 className="animate-spin" />}
        {resubmit ? "Send application again" : "Submit application"}
      </Button>
      <Result state={state} />
    </form>
  );
}
