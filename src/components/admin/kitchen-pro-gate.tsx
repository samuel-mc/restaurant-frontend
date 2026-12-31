import Link from "next/link";
import { ChefHat } from "lucide-react";
import { KITCHEN_PRO_REQUIRED_MESSAGE } from "@/lib/subscription-plan";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

interface KitchenProGateProps {
  /** OWNER/ADMIN pueden ir a Ajustes a canjear cupón. COCINA no. */
  canManageBilling: boolean;
}

/**
 * Aviso cuando el KDS se abre sin Plan Pro vigente.
 */
export function KitchenProGate({ canManageBilling }: KitchenProGateProps) {
  return (
    <div className="mx-auto flex max-w-lg flex-col justify-center gap-4 px-6 py-16 font-jakarta-sans">
      <div
        role="alert"
        data-testid="kitchen-pro-gate"
        className="rounded-2xl border border-warn/30 bg-warn-muted px-5 py-5"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-background/70 text-warn-ink">
            <ChefHat className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight text-warn-ink">
              Monitor de cocina · Plan Pro
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-warn-ink/90">
              {KITCHEN_PRO_REQUIRED_MESSAGE}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-warn-ink/80">
              En Plan Básico el menú es vitrina. Pedidos en vivo y cocina se
              activan con Pro.
            </p>
          </div>
        </div>
      </div>
      {canManageBilling ? (
        <Link
          href="/admin/dashboard/settings"
          className={`inline-flex min-h-11 w-fit items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground ${focusRing}`}
        >
          Activar Plan Pro
        </Link>
      ) : (
        <p className="text-sm text-muted-foreground">
          Pide al gerente que active Plan Pro en Ajustes.
        </p>
      )}
    </div>
  );
}
