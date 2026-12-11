import { Suspense } from "react";
import { after, connection } from "next/server";
import { ArrowLeft, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import AssetLogo from "@/components/portfolio/AssetLogo";
import AssetChart, { type ChartTrade } from "@/components/portfolio/AssetChart";
import { brandColors } from "@/components/portfolio/brandColors";
import HoldingsTable, { holdingsFrom } from "@/components/portfolio/HoldingsTable";
import Private from "@/components/portfolio/Private";
import { AssetSkeleton } from "@/components/portfolio/Skeletons";
import { card, secondaryButton, tdNumber, th } from "@/components/portfolio/styles";
import TransactionTable from "@/components/portfolio/TransactionTable";
import { computePosition, PortfolioError, utcDay, type Position } from "@/domain";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth";
import { formatQuantity, formatUsd } from "@/lib/format";
import { getProjects, getTimeZone, getTransactions, toLedger, type TransactionRow } from "@/lib/portfolio/data";
import { isUuid } from "@/lib/portfolio/parse";
import { fillLogos, getLogos } from "@/lib/prices/logos";
import { getPriceAssets, getPricesForUser } from "@/lib/prices/service";

/**
 * One asset across all the user's projects (decisions 133–135): its live
 * position (the same row as the holdings table), the price chart, one line
 * per project and every transaction in it. The URL holds the asset id,
 * because a symbol alone is not unique (a stock and a coin can share one).
 */
export default async function AssetPage({ params }: PageProps<"/[locale]/portfolio/assets/[id]">) {
  return (
    <Suspense fallback={<AssetSkeleton />}>
      {params.then(({ id }) => (
        <AssetDetail id={id} />
      ))}
    </Suspense>
  );
}

/** Each project's position in this asset; a ledger that can't be replayed is left out. */
function positionsByProject(transactions: TransactionRow[]): { projectId: string; position: Position }[] {
  const groups = new Map<string, TransactionRow[]>();
  for (const tx of transactions) groups.set(tx.projectId, [...(groups.get(tx.projectId) ?? []), tx]);
  const result: { projectId: string; position: Position }[] = [];
  for (const [projectId, rows] of groups) {
    try {
      result.push({ projectId, position: computePosition(rows.map(toLedger)) });
    } catch (error) {
      if (!(error instanceof PortfolioError)) throw error;
    }
  }
  return result;
}

async function AssetDetail({ id }: { id: string }) {
  const locale = await getLocale();
  const user = await requireUser(locale);
  const t = await getTranslations("Portfolio");
  await connection(); // prices are request-time data

  const transactions = isUuid(id) ? await getTransactions(user.id, { assetId: id }, 10_000) : [];
  if (transactions.length === 0) return <p className={card}>{t("asset.notFound")}</p>;

  const asset = transactions[0].asset;
  const priced = asset.assetClass !== "cash";
  const [projects, timeZone, priceAssets, { logos, missing }] = await Promise.all([
    getProjects(user.id, t("defaultProject")),
    getTimeZone(user.id),
    priced ? getPriceAssets([asset.id]) : Promise.resolve([]),
    getLogos([asset.id]),
  ]);
  if (missing.length > 0) after(() => fillLogos(missing));
  // The chart's last point is today's price; without one it ends yesterday.
  const price = priceAssets.length > 0 ? ((await getPricesForUser(priceAssets).catch(() => []))[0] ?? null) : null;

  const projectNames = new Map(projects.map((p) => [p.id, p.name]));
  const { rows, problemSymbols } = holdingsFrom(transactions);
  const perProject = positionsByProject(transactions).sort((a, b) => b.position.quantity.cmp(a.position.quantity));
  const [color] = brandColors([asset]);
  const avgCost = rows[0]?.holding.avgCost?.toFixed() ?? null;
  const trades: ChartTrade[] = transactions
    .filter((tx) => tx.type === "buy" || tx.type === "sell")
    .map((tx) => ({ day: utcDay(tx.executedAt), type: tx.type as ChartTrade["type"] }));

  return (
    <div className="space-y-10">
      <div>
        <Link href="/portfolio" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
          <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
          {t("asset.back")}
        </Link>
        <div className="mt-4 flex items-center gap-3">
          <AssetLogo url={logos[asset.id] ?? null} label={asset.symbol} color={color} size="md" />
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold text-fg">{asset.name}</h2>
            <p className="font-mono text-sm text-muted">
              {asset.symbol} · {t(`assetClasses.${asset.assetClass}`)}
            </p>
          </div>
        </div>
      </div>

      {problemSymbols.length > 0 && (
        <p role="alert" className="rounded-xl border border-down/40 px-4 py-3 text-sm text-down">
          {t("overview.problems", { assets: problemSymbols.join(", ") })}
        </p>
      )}

      {rows.length > 0 && priced && (
        <section aria-labelledby="asset-position" className="space-y-4">
          <h3 id="asset-position" className="text-lg font-semibold text-fg">
            {t("asset.position")}
          </h3>
          <HoldingsTable rows={rows} locale={locale} />
        </section>
      )}

      {priced && (
        <AssetChart
          assetId={asset.id}
          symbol={asset.symbol}
          price={price?.price ?? null}
          avgCost={avgCost}
          trades={trades}
          timeZone={timeZone ?? "UTC"}
        />
      )}

      {perProject.length > 0 && (
        <section aria-labelledby="asset-projects" className="space-y-4">
          <h3 id="asset-projects" className="text-lg font-semibold text-fg">
            {t("asset.byProject")}
          </h3>
          <div className="relative overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-line bg-surface">
                <tr>
                  <th scope="col" className={th}>{t("asset.project")}</th>
                  <th scope="col" className={`${th} text-right`}>{t("holdings.quantity")}</th>
                  <th scope="col" className={`${th} text-right`}>{t("holdings.avgCost")}</th>
                  <th scope="col" className={`${th} text-right`}>{t("asset.costBasis")}</th>
                  <th scope="col" className={`${th} text-right`}>{t("asset.realized")}</th>
                  <th scope="col" className={`${th} text-right`}>{t("asset.dividends")}</th>
                </tr>
              </thead>
              <tbody>
                {perProject.map(({ projectId, position }) => (
                  <tr key={projectId} className="border-b border-line last:border-0">
                    <th scope="row" className="px-3 py-3 text-left font-normal">
                      <Link
                        href={`/portfolio/projects/${projectId}`}
                        className="text-accent underline-offset-4 hover:underline"
                      >
                        {projectNames.get(projectId) ?? "?"}
                      </Link>
                    </th>
                    <td className={tdNumber}>
                      <Private>{formatQuantity(position.quantity, locale)}</Private>
                    </td>
                    <td className={tdNumber}>{position.avgCost ? formatUsd(position.avgCost, locale) : "—"}</td>
                    <td className={tdNumber}>
                      <Private>{formatUsd(position.costBasis, locale)}</Private>
                    </td>
                    <td className={tdNumber}>
                      <Private>{formatUsd(position.realized, locale)}</Private>
                    </td>
                    <td className={tdNumber}>
                      <Private>{formatUsd(position.income, locale)}</Private>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="asset-transactions" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="asset-transactions" className="text-lg font-semibold text-fg">
            {t("asset.transactions", { count: transactions.length })}
          </h3>
          <Link href={`/portfolio/transactions/new?asset=${asset.id}`} className={secondaryButton}>
            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
            {t("addTransaction")}
          </Link>
        </div>
        <TransactionTable
          rows={transactions}
          locale={locale}
          timeZone={timeZone ?? "UTC"}
          projectNames={projectNames}
        />
      </section>
    </div>
  );
}
