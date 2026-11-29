export const NEWS_CATEGORIES = ["Official", "Community", "Opportunity", "Governance", "Transparency", "Security"] as const;
export const OPP_KINDS = ["employment", "supplier", "training", "business"] as const;
export const OPP_KIND_LABEL: Record<(typeof OPP_KINDS)[number], string> = { employment: "Job", supplier: "Supplier contract", training: "Training", business: "Business opportunity" };
