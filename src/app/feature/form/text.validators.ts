import { maxLength, PathKind, SchemaPath, SchemaPathRules, validate } from '@angular/forms/signals';

/**
 * Required text that is not just spaces (values are trimmed before saving, and the Firestore
 * rules reject empty strings), with the same length limit as the rules.
 */
export function requiredText<TPathKind extends PathKind = PathKind.Root>(
	path: SchemaPath<string, SchemaPathRules.Supported, TPathKind>,
	message: string,
	max: number,
) {
	validate(path, ({ value }) => (value().trim() ? undefined : { kind: 'required', message }));
	maxLength(path, max);
}
