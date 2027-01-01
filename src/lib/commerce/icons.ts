/**
 * Names of the icons a category can show (the `icon` field of a category). Each name needs an
 * SVG with the same name in src/components/icons/. The list stays here, not with the components,
 * so the content schema can check a name without importing UI code.
 */
export const ICON_NAMES = [
  'dumbbell', // Weights
  'bolt', // Energy
  'flame', // Fire
  'curves', // Curves
  'capsule', // Capsules
  'heart', // Care
  'shield', // Protection
  'smile', // Children
  'leaf', // Default, for every other category
] as const;

export type IconName = (typeof ICON_NAMES)[number];
