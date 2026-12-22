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
import { useFieldErrors } from "@/components/use-field-errors";
import { useScrollToError } from "@/components/use-scroll-to-error";
import { NO_REPLY, orProblem } from "@/lib/or-problem";
import { bankCodeRule, RULES } from "@/lib/input-rules";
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
        <p id={`${htmlFor}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

/** Marks a field red and ties it to its message in `Field`. */
function invalidProps(id: string, error?: string) {
  return error
    ? { "aria-invalid": true, "aria-describedby": `${id}-error` }
    : {};
}

const CHOOSE_FILE = "Choose a file.";
const LOST: FormMessage = { ok: false, message: NO_REPLY };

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
    orProblem(startOrganizationAction, LOST),
    null,
  );
  const ref = useScrollToError(state);
  const { errors, stale, formProps } = useFieldErrors(state, {
    name: "Enter your organization's legal name.",
    country: "Choose the country your organization is registered in.",
  });
  return (
    <form
      ref={ref}
      onSubmit={keepValues(action)}
      {...formProps}
      className="flex max-w-md flex-col gap-4"
    >
      <Field
        label="Legal name of the organization"
        htmlFor="name"
        error={errors.name}
      >
        <Input
          id="name"
          minLength={2}
          {...RULES.legalName}
          name="name"
          required
          maxLength={200}
          {...invalidProps("name", errors.name)}
        />
      </Field>
      <Field
        label="Country of registration"
        htmlFor="country"
        error={errors.country}
        hint="This decides how your organization is paid and which documents we need. It can't be changed later."
      >
        <FormSelect
          id="country"
          name="country"
          required
          invalid={Boolean(errors.country)}
          aria-describedby={errors.country && "country-error"}
          placeholder="Choose a country"
          options={countries.map((c) => ({ value: c.code, label: c.name }))}
        />
      </Field>
      {!stale && <Result state={state} />}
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

const DETAILS_MISSING = {
  name: "Enter the legal name.",
  address: "Enter the full registered address.",
  registrationNumber: "Enter the registration number.",
  fcraNumber: "Enter your 9-digit FCRA registration number.",
  charityNumber: "Enter your charity or tax registration number.",
  email: "Enter a valid email.",
  phone: "Enter a phone number.",
  bankAccountName: "Enter the name on the bank account.",
  bankName: "Enter the bank's name.",
  bankAccountNumber: "Enter the account number.",
  bankCode: "Enter the bank code.",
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
  const [state, action, pending] = useActionState(
    orProblem(saveDetailsAction, LOST),
    null,
  );
  const [country, setCountry] = useState(values.country);
  const { errors, stale, formProps } = useFieldErrors(state, DETAILS_MISSING);
  const ref = useScrollToError(state);
  return (
    <form
      ref={ref}
      onSubmit={keepValues(action)}
      {...formProps}
      className="flex flex-col gap-4"
    >
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
        <Field label="Legal name" htmlFor="name" error={errors.name}>
          <Input
            id="name"
            minLength={2}
            {...RULES.legalName}
            name="name"
            defaultValue={values.name}
            maxLength={200}
            required
            {...invalidProps("name", errors.name)}
          />
        </Field>
        <Field label="Country" htmlFor="country" error={errors.country}>
          <FormSelect
            id="country"
            name="country"
            disabled={disabled}
            invalid={Boolean(errors.country)}
            aria-describedby={errors.country && "country-error"}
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
              minLength={10}
              data-invalid="Enter the full registered address: building, street, city and postcode."
              name="address"
              rows={2}
              defaultValue={values.address}
              maxLength={500}
              required
              {...invalidProps("address", errors.address)}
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
            {...RULES.registrationNumber}
            name="registrationNumber"
            defaultValue={values.registrationNumber}
            maxLength={100}
            required
            {...invalidProps("registrationNumber", errors.registrationNumber)}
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
              {...RULES.fcraNumber}
              name="fcraNumber"
              inputMode="numeric"
              defaultValue={values.fcraNumber ?? ""}
              maxLength={12}
              required
              {...invalidProps("fcraNumber", errors.fcraNumber)}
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
              minLength={2}
              data-invalid="Enter your charity or tax registration number."
              name="charityNumber"
              defaultValue={values.charityNumber ?? ""}
              maxLength={100}
              required
              {...invalidProps("charityNumber", errors.charityNumber)}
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
            {...invalidProps("email", errors.email)}
          />
        </Field>
        <Field label="Phone" htmlFor="phone" error={errors.phone}>
          <Input
            id="phone"
            {...RULES.phone}
            name="phone"
            type="tel"
            defaultValue={values.phone}
            maxLength={30}
            required
            {...invalidProps("phone", errors.phone)}
          />
        </Field>
        <Field
          label="Website (optional)"
          htmlFor="website"
          error={errors.website}
        >
          <Input
            id="website"
            {...RULES.website}
            name="website"
            type="url"
            placeholder="https://"
            defaultValue={values.website ?? ""}
            maxLength={200}
            {...invalidProps("website", errors.website)}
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
            minLength={2}
            data-invalid="Enter the name on the bank account."
            name="bankAccountName"
            defaultValue={values.bankAccountName}
            maxLength={200}
            required
            {...invalidProps("bankAccountName", errors.bankAccountName)}
          />
        </Field>
        <Field label="Bank name" htmlFor="bankName" error={errors.bankName}>
          <Input
            id="bankName"
            minLength={2}
            data-invalid="Enter the bank's name."
            name="bankName"
            defaultValue={values.bankName}
            maxLength={200}
            required
            {...invalidProps("bankName", errors.bankName)}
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
            {...RULES.bankAccountNumber}
            name="bankAccountNumber"
            autoComplete="off"
            inputMode="text"
            maxLength={40}
            required={!values.bankAccountLast4}
            {...invalidProps("bankAccountNumber", errors.bankAccountNumber)}
          />
        </Field>
        <Field
          label={bankCodeLabel(country)}
          htmlFor="bankCode"
          error={errors.bankCode}
        >
          <Input
            id="bankCode"
            minLength={3}
            {...bankCodeRule(country)}
            name="bankCode"
            defaultValue={values.bankCode}
            maxLength={40}
            required
            {...invalidProps("bankCode", errors.bankCode)}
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
            {...RULES.swift}
            name="bankSwift"
            defaultValue={values.bankSwift ?? ""}
            maxLength={11}
            {...invalidProps("bankSwift", errors.bankSwift)}
          />
        </Field>
      </fieldset>
      {!disabled && (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Save details
          </Button>
          {!stale && <Result state={state} okText="Saved." />}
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
  const [state, action, pending] = useActionState(
    orProblem(addPersonAction, LOST),
    null,
  );
  const ref = useResetOnSuccess(state);
  const { errors, stale, formProps } = useFieldErrors(state, {
    name: "Enter the person's full name.",
    file: CHOOSE_FILE,
  });
  return (
    <form
      ref={ref}
      onSubmit={keepValues(action)}
      {...formProps}
      className="grid gap-3 sm:grid-cols-[1fr_9rem_1fr_auto] sm:items-start"
    >
      <Field label="Full name" htmlFor="person-name" error={errors.name}>
        <Input
          id="person-name"
          minLength={2}
          {...RULES.personName}
          name="name"
          required
          maxLength={120}
          {...invalidProps("person-name", errors.name)}
        />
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
      <Field label="ID document" htmlFor="person-file" error={errors.file}>
        <Input
          id="person-file"
          name="file"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          data-max-mb={5}
          required
          {...invalidProps("person-file", errors.file)}
        />
      </Field>
      <Button
        type="submit"
        variant="outline"
        // Level with the inputs, below the label line.
        className="sm:mt-5"
        disabled={pending}
      >
        {pending && <Loader2 className="animate-spin" />} Add
      </Button>
      <div className="sm:col-span-4">
        {!stale && <Result state={state} okText="Added." />}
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
  const [state, action, pending] = useActionState(
    orProblem(addDocumentAction, LOST),
    null,
  );
  const ref = useResetOnSuccess(state);
  const { errors, stale, formProps } = useFieldErrors(state, {
    file: CHOOSE_FILE,
  });
  return (
    <form
      ref={ref}
      onSubmit={keepValues(action)}
      {...formProps}
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start"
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
      <Field
        label="File (PDF, JPG or PNG, up to 5 MB)"
        htmlFor="doc-file"
        error={errors.file}
      >
        <Input
          id="doc-file"
          name="file"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          data-max-mb={5}
          required
          {...invalidProps("doc-file", errors.file)}
        />
      </Field>
      <Button
        type="submit"
        variant="outline"
        // Level with the inputs, below the label line.
        className="sm:mt-5"
        disabled={pending}
      >
        {pending && <Loader2 className="animate-spin" />} Upload
      </Button>
      <div className="sm:col-span-3">
        {!stale && <Result state={state} okText="Uploaded." />}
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
    orProblem(submitApplicationAction, LOST),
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
