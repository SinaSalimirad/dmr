"use client";
import { type WellInput, wellSchema } from "@dmr/validations";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useActiveWell, wellsQuery } from "@/providers/active-well";

export function WellsWorkspace() {
  const { wells, wellId, select, locked } = useActiveWell();
  const router = useRouter();
  const client = useQueryClient();
  function open(id: string) {
    select(id);
    router.push("/");
  }
  const create = useMutation({
    mutationFn: async (input: WellInput) => {
      const result = await api.wells.post(input);
      if (result.error)
        throw Error(
          "Could not create the well. Check the name and connection.",
        );
      return result.data;
    },
    onSuccess: async (well) => {
      await client.cancelQueries({ queryKey: wellsQuery.queryKey });
      client.setQueryData(wellsQuery.queryKey, [...wells, well]);
      void client.invalidateQueries({ queryKey: wellsQuery.queryKey });
    },
  });
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: wellSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        const well = await create.mutateAsync(wellSchema.parse(value));
        formApi.reset();
        open(well.id);
      } catch {
        // Mutation errors are shown below.
      }
    },
  });
  return (
    <section
      data-theme="engineering"
      className="mx-auto max-w-3xl space-y-6 p-5 sm:p-8"
    >
      <h1 className="text-2xl font-semibold">Wells</h1>
      <form
        className="space-y-2 rounded-lg border bg-background p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="name">
          {(field) => (
            <>
              <label htmlFor="well-name" className="text-sm font-medium">
                Well name
              </label>
              <div className="flex gap-2">
                <Input
                  id="well-name"
                  placeholder="PYW-24ST1"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onBlur={field.handleBlur}
                  disabled={create.isPending}
                />
                <Button type="submit" disabled={locked || create.isPending}>
                  {create.isPending ? "Creating…" : "Create and open"}
                </Button>
              </div>
              {field.state.meta.errors.map((issue) => (
                <p
                  role="alert"
                  className="text-sm text-destructive"
                  key={issue?.message}
                >
                  {issue?.message}
                </p>
              ))}
            </>
          )}
        </form.Field>
        {create.error && (
          <p role="alert" className="text-sm text-destructive">
            {create.error.message}
          </p>
        )}
      </form>
      {!wells.length ? (
        <p>No wells yet. Enter a name to get started.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {wells.map((w) => (
            <li
              key={w.id}
              className="flex items-center justify-between gap-4 p-4"
            >
              <div className="min-w-0">
                <p className="break-all font-medium">
                  {w.name}{" "}
                  {wellId === w.id && (
                    <span className="text-xs text-primary">Active</span>
                  )}
                </p>
                <p className="break-all font-mono text-xs text-muted-foreground">
                  {w.id}
                </p>
              </div>
              <Button
                variant="outline"
                disabled={locked || create.isPending}
                onClick={() => open(w.id)}
              >
                Open
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
