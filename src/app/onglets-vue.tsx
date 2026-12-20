import Link from "next/link";

// Bascule Graphique / Liste de « Ma timeline ».
export function OngletsVue({ vue }: { vue: "liste" | "graphique" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h1 className="text-xl font-semibold">Ma timeline</h1>
        <Link
          href="/nouvelle"
          aria-label="Nouvelle timeline"
          title="Nouvelle timeline"
          className="flex size-9 items-center justify-center rounded-full bg-violet-500 text-2xl leading-none text-white shadow-lg shadow-violet-500/30 active:bg-violet-600"
        >
          +
        </Link>
      </div>
      <div className="flex rounded-full border border-slate-700 p-0.5 text-sm">
        <Link
          href="/"
          aria-current={vue === "graphique" ? "page" : undefined}
          className={`rounded-full px-3 py-1 ${vue === "graphique" ? "bg-slate-700 font-semibold" : "text-slate-400"}`}
        >
          ⑂ Graphique
        </Link>
        <Link
          href="/?vue=liste"
          aria-current={vue === "liste" ? "page" : undefined}
          className={`rounded-full px-3 py-1 ${vue === "liste" ? "bg-slate-700 font-semibold" : "text-slate-400"}`}
        >
          ☰ Liste
        </Link>
      </div>
    </div>
  );
}
