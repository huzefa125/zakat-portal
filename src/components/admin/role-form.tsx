import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PERMISSION_AREAS, type Permission } from "@/modules/admin";

/**
 * Name, description and one row per area with "View" and "Manage" boxes.
 * Ticking "Manage" also gives "View" when saved.
 */
export function RoleForm({
  action,
  role,
  submit,
}: {
  action: (form: FormData) => Promise<void>;
  role?: { name: string; description: string; permissions: Permission[] };
  submit: string;
}) {
  const has = new Set(role?.permissions ?? []);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Name
          <Input
            name="name"
            data-missing="Enter a name for the role."
            required
            minLength={2}
            maxLength={40}
            defaultValue={role?.name}
            placeholder="For example: Reviewer"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Description
          <Textarea
            name="description"
            rows={1}
            maxLength={200}
            defaultValue={role?.description}
            placeholder="What people with this role do"
          />
        </label>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-surface-sunken text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Area</th>
              <th className="px-3 py-2 font-medium">View</th>
              <th className="px-3 py-2 font-medium">Manage</th>
            </tr>
          </thead>
          <tbody>
            {PERMISSION_AREAS.map((a) => (
              <tr key={a.area} className="border-t align-top">
                <td className="px-3 py-2.5 font-medium">{a.label}</td>
                <td className="px-3 py-2.5">
                  <Box
                    permission={a.view.permission}
                    text={a.view.text}
                    checked={has.has(a.view.permission)}
                  />
                </td>
                <td className="px-3 py-2.5">
                  {a.manage ? (
                    <Box
                      permission={a.manage.permission}
                      text={a.manage.text}
                      checked={has.has(a.manage.permission)}
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">-</span>
                  )}
                  {a.extra && (
                    <div className="mt-2">
                      <Box
                        permission={a.extra.permission}
                        text={a.extra.text}
                        checked={has.has(a.extra.permission)}
                      />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Every admin sees the dashboard. Roles and who has them are managed by
        super admins only.
      </p>
      <Button type="submit" size="sm" className="w-fit">
        {submit}
      </Button>
    </form>
  );
}

function Box({
  permission,
  text,
  checked,
}: {
  permission: Permission;
  text: string;
  checked: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2">
      <input
        type="checkbox"
        name="permissions"
        value={permission}
        defaultChecked={checked}
        className="mt-0.5 size-4 accent-foreground"
        aria-label={permission}
      />
      <span className="text-xs text-muted-foreground">{text}</span>
    </label>
  );
}
