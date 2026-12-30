import type { Ionicons } from '@expo/vector-icons';

type IconName = keyof typeof Ionicons.glyphMap;

export type OnboardingStep = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  icon: IconName;
};

/** The five-step introduction shown once after registration. */
export const onboardingSteps: OnboardingStep[] = [
  {
    id: 'portfolio',
    eyebrow: 'STEP 1 OF 5',
    title: 'Create your personal portfolio',
    description:
      'Add your personal, education, income and family details once. Every scheme is matched against this one profile.',
    icon: 'person-circle-outline',
  },
  {
    id: 'discover',
    eyebrow: 'STEP 2 OF 5',
    title: 'Discover suitable government schemes',
    description: 'Browse central and state schemes and scholarships that fit your profile and location.',
    icon: 'compass-outline',
  },
  {
    id: 'eligibility',
    eyebrow: 'STEP 3 OF 5',
    title: 'Check eligibility',
    description: 'See why you qualify, what might be missing, and what each scheme requires before you apply.',
    icon: 'checkmark-done-outline',
  },
  {
    id: 'documents',
    eyebrow: 'STEP 4 OF 5',
    title: 'Verify documents',
    description: 'Keep your documents in one secure vault and find missing, expiring or mismatched ones early.',
    icon: 'shield-checkmark-outline',
  },
  {
    id: 'track',
    eyebrow: 'STEP 5 OF 5',
    title: 'Track applications',
    description: 'Follow every application stage and get alerts for deadlines, status changes and payments.',
    icon: 'document-text-outline',
  },
];
