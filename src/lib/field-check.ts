export type Control =
  HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** Wording for one field's problem. `{n}` is the limit that was missed. */
export type FieldMessages = {
  required: string;
  requiredName: string;
  requiredEmail: string;
  requiredPassword: string;
  requiredMessage: string;
  requiredAmount: string;
  requiredNumber: string;
  choose: string;
  chooseFile: string;
  email: string;
  url: string;
  tooShort: string;
  number: string;
  min: string;
  max: string;
  decimals: string;
  invalid: string;
  fileSize: string;
  fileType: string;
};

const BLANK = "blank";
const FILE_SIZE = "fileSize";
const FILE_TYPE = "fileType";

/**
 * Checks the browser has no rule for: only spaces in a required field, and a
 * file that is too big (`data-max-mb`) or not of an accepted type. Run it when
 * the value changes; the field then counts as invalid like any other.
 */
export function checkExtra(control: Control) {
  if (control instanceof HTMLSelectElement) return;
  let problem = "";
  if (control.type === "file") {
    const file = (control as HTMLInputElement).files?.[0];
    const maxMb = Number(control.dataset.maxMb);
    if (file && maxMb) {
      const types = (control as HTMLInputElement).accept.split(",");
      const name = file.name.toLowerCase();
      if (!types.some((type) => name.endsWith(type.trim())))
        problem = FILE_TYPE;
      else if (file.size > maxMb * 1024 * 1024) problem = FILE_SIZE;
    }
  } else if (control.required && control.value && !control.value.trim()) {
    problem = BLANK;
  }
  control.setCustomValidity(problem);
}

const REQUIRED_BY_NAME: Record<string, keyof FieldMessages> = {
  name: "requiredName",
  email: "requiredEmail",
  password: "requiredPassword",
  message: "requiredMessage",
  amount: "requiredAmount",
};

/**
 * What is wrong with an invalid field, in plain words. A field can bring its
 * own wording: `data-missing` when empty, `data-invalid` for a wrong format.
 */
export function problemWith(control: Control, text: FieldMessages): string {
  const v = control.validity;
  const input = control as HTMLInputElement;
  const custom = v.customError ? control.validationMessage : "";
  // A number field holding letters reads as empty to the browser.
  if (v.badInput) return text.number;
  if (v.valueMissing || custom === BLANK) {
    const own = control.dataset.missing ?? formWording(control);
    if (own) return own;
    if (control instanceof HTMLSelectElement) return text.choose;
    if (control.type === "file") return text.chooseFile;
    const key = REQUIRED_BY_NAME[control.name];
    if (key) return text[key];
    return control.type === "number" ? text.requiredNumber : text.required;
  }
  if (custom === FILE_SIZE)
    return text.fileSize.replace("{n}", control.dataset.maxMb ?? "");
  if (custom === FILE_TYPE) return text.fileType;
  if (control.dataset.invalid) return control.dataset.invalid;
  if (v.typeMismatch) return control.type === "url" ? text.url : text.email;
  if (v.tooShort) return text.tooShort.replace("{n}", String(input.minLength));
  if (v.rangeUnderflow) return text.min.replace("{n}", input.min);
  if (v.rangeOverflow) return text.max.replace("{n}", input.max);
  if (v.stepMismatch)
    return input.step.includes(".") ? text.decimals : text.number;
  return text.invalid;
}

/** What the form says about this field when empty (see useFieldErrors). */
function formWording(control: Control): string | undefined {
  const map = control.form?.dataset.missing;
  const name = fieldName(control);
  return map && name ? JSON.parse(map)[name] : undefined;
}

/**
 * The name a field is submitted under. A FormSelect checks itself with a
 * nameless hidden <select>; the name is on the hidden input next to it.
 */
export function fieldName(control: Control) {
  return (
    control.name ||
    control.parentElement?.querySelector<HTMLInputElement>(
      'input[type="hidden"]',
    )?.name
  );
}

/** The control a person sees: a FormSelect checks a hidden <select>. */
export function visibleControl(control: Control): HTMLElement {
  if (!(control instanceof HTMLSelectElement)) return control;
  return (
    control.parentElement?.querySelector<HTMLElement>('[role="combobox"]') ??
    control
  );
}

/** Brings the first invalid field of a refused form into view. */
export function focusIfFirst(control: Control, form: HTMLFormElement | null) {
  const first = form?.querySelector(
    "input:invalid, textarea:invalid, select:invalid",
  );
  if (first !== control) return;
  const visible = visibleControl(control);
  visible.scrollIntoView({ behavior: "smooth", block: "center" });
  visible.focus({ preventScroll: true });
}
