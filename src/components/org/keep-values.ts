import { startTransition, type FormEvent } from "react";

/**
 * Submits a form to a useActionState action without React's automatic form
 * reset, so a validation error leaves what the person typed in place.
 */
export function keepValues(action: (data: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => action(data));
  };
}
