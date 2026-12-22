"use client";

import { useActionState } from "react";
import { FormSelect } from "@/components/form-select";
import { useFieldErrors } from "@/components/use-field-errors";
import { useScrollToError } from "@/components/use-scroll-to-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NO_REPLY, orProblem } from "@/lib/or-problem";
import type { AddUserState } from "@/modules/admin";

type Action = (state: AddUserState, form: FormData) => Promise<AddUserState>;

export function AddUserForm({
  action,
  roles,
}: {
  action: Action;
  /** Admin roles to choose from; null when the viewer can't give access. */
  roles: { id: string; name: string }[] | null;
}) {
  const [state, submit, pending] = useActionState(
    orProblem(action, { message: NO_REPLY }),
    null,
  );
  const formRef = useScrollToError(state);
  const { errors, formProps } = useFieldErrors(state, {
    name: "Enter the person's name.",
    email: "Enter the person's email address.",
  });
  const values = state?.values;
  return (
    <form
      ref={formRef}
      action={submit}
      // Remount after an error so the typed values come back.
      key={JSON.stringify(values ?? {})}
      className="flex max-w-xl flex-col gap-5"
      {...formProps}
    >
      <Field id="name" label="Name" error={errors.name}>
        <Input
          id="name"
          name="name"
          autoComplete="off"
          required
          defaultValue={values?.name}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
      </Field>
      <Field
        id="email"
        label="Email"
        error={errors.email}
        hint="The invite goes here. They choose their own password."
      >
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="off"
          required
          defaultValue={values?.email}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : "email-hint"}
        />
      </Field>
      {roles && (
        <Field
          id="roleId"
          label="Admin access"
          error={errors.roleId}
          hint="Leave as donor for someone who only gives. Roles are set up under Roles."
        >
          <FormSelect
            id="roleId"
            name="roleId"
            defaultValue={values?.roleId ?? ""}
            invalid={Boolean(errors.roleId)}
            options={[
              { value: "", label: "None (donor account)" },
              ...roles.map((r) => ({ value: r.id, label: r.name })),
            ]}
          />
        </Field>
      )}
      {state?.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Adding..." : "Add user and send invite"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
