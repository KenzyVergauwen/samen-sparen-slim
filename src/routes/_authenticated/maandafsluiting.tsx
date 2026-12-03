import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageHeader } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/maandafsluiting")({
  head: () => ({ meta: [{ title: "Maandafsluiting — Potjes" }, { name: "description", content: "Maandafsluiting" }, { property: "og:title", content: "Maandafsluiting — Potjes" }, { property: "og:description", content: "Maandafsluiting" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (
    <>
      <PageHeader title="Maandafsluiting" />
      <EmptyState title="Binnenkort beschikbaar" text="Dit scherm wordt nog gebouwd." />
    </>
  ),
});
