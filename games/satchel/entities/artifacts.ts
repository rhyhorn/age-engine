/** Артефакт действует всю партию и меняет правило, а не занимает клетку на поле. */
export const ARTIFACT_IDS = ['tide', 'fullMoon', 'scarecrow', 'longWick', 'kindSpade', 'charonHand'] as const;

export type ArtifactId = (typeof ARTIFACT_IDS)[number];
