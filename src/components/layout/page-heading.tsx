import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function PageHeading({
  eyebrow,
  title,
  description,
  icon: Icon,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <div className="nb-page-heading">
      <div className="nb-page-heading-copy">
        <div className="nb-page-heading-icon" aria-hidden="true"><Icon className="size-[19px]" /></div>
        <div className="min-w-0">
          <p className="nb-eyebrow mb-1.5">{eyebrow}</p>
          <h1 className="nb-page-title">{title}</h1>
          <p className="nb-page-description">{description}</p>
        </div>
      </div>
      {action && <div className="nb-page-heading-action">{action}</div>}
    </div>
  );
}
