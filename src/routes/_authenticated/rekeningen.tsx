import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageHeader } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/rekeningen")({
  head: () => ({ meta: [{ title: "Rekeningen & Potjes — Potjes" }, { name: "description", content: "Rekeningen & Potjes" }, { property: "og:title", content: "Rekeningen & Potjes — Potjes" }, { property: "og:description", content: "Rekeningen & Potjes" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => (
    <>
      <PageHeader title="Rekeningen & Potjes" />
      <EmptyState title="Binnenkort beschikbaar" text="Dit scherm wordt nog gebouwd." />
    </>
  ),
});
