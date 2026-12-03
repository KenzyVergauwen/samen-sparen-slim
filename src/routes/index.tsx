import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/overzicht" });
  },
  head: () => ({
    meta: [
      { title: "Potjes — Samen budgetteren" },
      { name: "description", content: "Envelopbudget voor koppels in euro." },
      { property: "og:title", content: "Potjes — Samen budgetteren" },
      { property: "og:description", content: "Envelopbudget voor koppels in euro." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
