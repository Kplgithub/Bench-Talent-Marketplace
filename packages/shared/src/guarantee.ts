/**
 * 48-hour replacement guarantee for clients who hire through the platform.
 * One place for the numbers, so the website copy and the API rules never drift apart.
 */
export const GUARANTEE = {
  /** The company has this many hours to offer a replacement developer. */
  replyHours: 48,
  /** The client can ask for a replacement within this many days of the hire. */
  windowDays: 14,
} as const;

export const REPLACEMENT_REASONS = {
  left: 'The developer left or stopped working',
  not_joined: 'The developer did not join',
  not_a_fit: 'The developer is not a fit for the work',
} as const;

export type ReplacementReason = keyof typeof REPLACEMENT_REASONS;

/** The guarantee terms, in plain words. Used on the website, in the shortlist and in the hire popup. */
export const GUARANTEE_TERMS: string[] = [
  `Covers every developer you hire through the platform, for ${GUARANTEE.windowDays} days from the day you press Hire.`,
  `If the developer leaves, does not join, or is not a fit, press "Ask for a replacement" in your chat with the company.`,
  `The company gets ${GUARANTEE.replyHours} hours to offer you a replacement developer with similar skills from its bench. The chat for that developer opens straight away, with no shortlist payment for the company.`,
  'Hiring the replacement costs you nothing: there is no new hiring fee.',
  `If the company does not offer a replacement within ${GUARANTEE.replyHours} hours, your next hire on the platform, from any company, has no hiring fee.`,
  'One replacement claim per hire. The guarantee does not cover a change in the work you asked for, or a developer you hired outside the platform.',
  'Refunds work as before: if you say "not hiring", the company gets its full held amount back.',
];
