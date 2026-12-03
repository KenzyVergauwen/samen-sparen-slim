import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageHeader } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/instellingen")({
  head: () => ({ meta: [{ title: "Instellingen — Potjes" }, { name: "description", content: "Instellingen" }, { property: "og:title", content: "Instellingen — Potjes" }, { property: "og:description", content: "Instellingen" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (
    <>
      <PageHeader title="Instellingen" />
      <EmptyState title="Binnenkort beschikbaar" text="Dit scherm wordt nog gebouwd." />
    </>
  ),
});
