"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createCategoryAction, deleteCategoryAction, type CategoryActionState } from "@/server/actions/category";
import { ICON_MAP, DEFAULT_ICON } from "@/lib/icon-map";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader,
  AlertDialogTitle, AlertDialogDescription, AlertDialogFooter,
  AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";

type Category = { id: string; name: string; type: "INCOME" | "EXPENSE"; icon: string; color: string };
const ICONS = ["tag", "utensils", "car", "shopping-bag", "home", "briefcase", "graduation-cap", "heart-pulse", "gift", "plane", "laptop", "repeat"];
const COLORS = ["#24a780", "#3b82f6", "#e19d45", "#de667a", "#916cd2", "#6b7280"];

function CategoryRow({ category }: { category: Category }) {
  const [pending, startTransition] = useTransition();
  const Icon = ICON_MAP[category.icon] ?? DEFAULT_ICON;

  function remove() {
    startTransition(async () => {
      const result = await deleteCategoryAction(category.id);
      if (result.error) toast.error(result.error);
      else toast.success("Category deleted");
    });
  }

  return (
    <div className="nb-category-item flex items-center gap-3 rounded-xl border border-border p-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ color: category.color, backgroundColor: `${category.color}18` }}>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{category.name}</span>
        <span className="text-xs text-muted-foreground">{category.type === "INCOME" ? "Income" : "Expense"}</span>
      </span>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" size="icon" variant="ghost" disabled={pending} aria-label={`Delete ${category.name}`}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{category.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. Categories linked to financial records will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Delete category</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [state, formAction, pending] = useActionState<CategoryActionState, FormData>(createCategoryAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) {
      toast.success("Custom category created");
      formRef.current?.reset();
    } else if (state?.error) toast.error(state.error);
  }, [state]);

  return (
    <div className="flex flex-col gap-5">
      <form ref={formRef} action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="new-category-name">Name</Label>
          <Input id="new-category-name" name="name" minLength={2} maxLength={48} placeholder="e.g. Sports equipment" required />
          {state?.fieldErrors?.name && <p className="text-xs text-destructive">{state.fieldErrors.name[0]}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-category-type">Type</Label>
          <select id="new-category-type" name="type" defaultValue="EXPENSE" className="nb-category-select h-10 rounded-lg border border-input bg-background px-3 text-sm">
            <option value="EXPENSE">Expense</option><option value="INCOME">Income</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-category-icon">Icon</Label>
          <select id="new-category-icon" name="icon" defaultValue="tag" className="nb-category-select h-10 rounded-lg border border-input bg-background px-3 text-sm">
            {ICONS.map((icon) => <option key={icon} value={icon}>{icon.replace(/-/g, " ")}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-category-color">Accent color</Label>
          <select id="new-category-color" name="color" defaultValue="#24a780" className="nb-category-select h-10 rounded-lg border border-input bg-background px-3 text-sm">
            {COLORS.map((color) => <option key={color} value={color}>{color}</option>)}
          </select>
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Create category
          </Button>
        </div>
      </form>

      <div className="border-t border-border pt-4">
        <p className="mb-3 text-sm font-semibold text-foreground">Your categories ({categories.length})</p>
        {categories.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">No custom categories yet. Default categories are still available in transaction forms.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {categories.map((category) => <CategoryRow key={category.id} category={category} />)}
          </div>
        )}
      </div>
    </div>
  );
}
