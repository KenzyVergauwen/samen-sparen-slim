import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageHeader } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/uitgaven")({
  head: () => ({ meta: [{ title: "Uitgaven & Verschuiven — Potjes" }, { name: "description", content: "Uitgaven & Verschuiven" }, { property: "og:title", content: "Uitgaven & Verschuiven — Potjes" }, { property: "og:description", content: "Uitgaven & Verschuiven" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (
    <>
      <PageHeader title="Uitgaven & Verschuiven" />
      <EmptyState title="Binnenkort beschikbaar" text="Dit scherm wordt nog gebouwd." />
    </>
  ),
});
