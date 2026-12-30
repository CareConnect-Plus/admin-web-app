/** How a feature's tag is coloured on a plan card. */
export type FeatureTone = "neutral" | "orange" | "blue" | "teal";

export type PlanFeature = {
    /** What the API stores in `features`. */
    key: string;
    /** The row in the plan form. */
    label: string;
    /** The shorter name on a plan card. */
    tag: string;
    tone: FeatureTone;
};

/**
 * The features a plan can include, in the order of the Figma form.
 *
 * ASSUMED: the keys. The contract types `features` as plain strings and has no
 * endpoint that lists them. ASSUMED: the "Analytics" tag is the form's
 * "Advanced Reporting"; the Figma names the two differently.
 */
export const PLAN_FEATURES: readonly PlanFeature[] = [
    {
        key: "PATIENT_MANAGEMENT",
        label: "Patient Management",
        tag: "Patients",
        tone: "neutral",
    },
    {
        key: "VISIT_MANAGEMENT",
        label: "Visit Management",
        tag: "Visits",
        tone: "neutral",
    },
    { key: "EMAR", label: "eMAR", tag: "eMAR", tone: "neutral" },
    {
        key: "TRAINING_LMS",
        label: "Training & LMS",
        tag: "LMS",
        tone: "orange",
    },
    {
        key: "IOT_INTEGRATION",
        label: "IoT Integration",
        tag: "IoT",
        tone: "teal",
    },
    {
        key: "ADVANCED_REPORTING",
        label: "Advanced Reporting",
        tag: "Analytics",
        tone: "blue",
    },
    { key: "SUPPORT", label: "Support", tag: "Support", tone: "neutral" },
];

/** The Figma cards list Analytics before IoT, unlike the form. */
export const PLAN_TAG_ORDER: readonly string[] = [
    "PATIENT_MANAGEMENT",
    "VISIT_MANAGEMENT",
    "EMAR",
    "TRAINING_LMS",
    "ADVANCED_REPORTING",
    "IOT_INTEGRATION",
    "SUPPORT",
];
