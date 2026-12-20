import Link from "next/link";

// Bascule Liste / Graphique de « Ma timeline ».
export function OngletsVue({ vue }: { vue: "liste" | "graphique" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-xl font-semibold">Ma timeline</h1>
      <div className="flex rounded-full border border-slate-700 p-0.5 text-sm">
        <Link
          href="/"
          aria-current={vue === "liste" ? "page" : undefined}
          className={`rounded-full px-3 py-1 ${vue === "liste" ? "bg-slate-700 font-semibold" : "text-slate-400"}`}
        >
          ☰ Liste
        </Link>
        <Link
          href="/?vue=graphique"
          aria-current={vue === "graphique" ? "page" : undefined}
          className={`rounded-full px-3 py-1 ${vue === "graphique" ? "bg-slate-700 font-semibold" : "text-slate-400"}`}
        >
          ⑂ Graphique
        </Link>
      </div>
    </div>
  );
}
