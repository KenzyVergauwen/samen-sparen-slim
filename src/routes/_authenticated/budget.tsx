import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageHeader } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/budget")({
  head: () => ({ meta: [{ title: "Inkomsten & Budget — Potjes" }, { name: "description", content: "Inkomsten & Budget" }, { property: "og:title", content: "Inkomsten & Budget — Potjes" }, { property: "og:description", content: "Inkomsten & Budget" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (
    <>
      <PageHeader title="Inkomsten & Budget" />
      <EmptyState title="Binnenkort beschikbaar" text="Dit scherm wordt nog gebouwd." />
    </>
  ),
});
