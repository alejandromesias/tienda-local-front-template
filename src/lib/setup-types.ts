/**
 * What `npm run setup` asks for. A module with no imports: the setup script is type-checked by itself, and cannot
 * follow the imports of the rules (./setup-answers.ts).
 */
export interface SetupAnswers {
  readonly name: string;
  readonly project: string;
  readonly address: string;
  readonly worker: string;
  readonly repository: string;
  readonly skuPrefix: string;
  readonly orderPrefix: string;
  readonly phone: string;
  readonly city: string;
  readonly demo: boolean;
}

export type AnswerKey = keyof SetupAnswers;
