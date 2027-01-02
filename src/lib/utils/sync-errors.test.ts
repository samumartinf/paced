import { describe, it, expect } from 'vitest';
import { classifySyncError, fieldErrors, hasFieldError } from './sync-errors';

describe('classifySyncError', () => {
	it('flags a create whose reference does not exist (habit deleted)', () => {
		// Shape captured from PocketBase 0.40 for a habit_completion create with a
		// habitId that no longer exists.
		const err = {
			status: 400,
			message: 'Failed to create record.',
			data: {
				habitId: {
					code: 'validation_missing_rel_records',
					message: 'Failed to find all relation records with the provided ids.'
				}
			}
		};
		expect(classifySyncError(err)).toEqual({
			kind: 'missing_relation',
			detail: 'habitId: validation_missing_rel_records'
		});
	});

	it('reads the field map out of the SDK response wrapper', () => {
		// What `ClientResponseError.data` actually holds in this repo's PB SDK:
		// the whole response body, with the field map one level down.
		const err = {
			status: 400,
			message: 'Failed to create record.',
			data: {
				data: {
					habitId: { code: 'validation_missing_rel_records', message: 'no such habit' },
					id: {
						code: 'validation_min_text_constraint',
						message: 'Must be at least 15 character(s).'
					}
				},
				message: 'Failed to create record.',
				status: 400
			}
		};
		expect(classifySyncError(err)).toEqual({
			kind: 'missing_relation',
			detail: 'habitId: validation_missing_rel_records, id: validation_min_text_constraint'
		});
	});

	it('recognises a wrapped rule rejection (empty field map) as not allowed', () => {
		const err = {
			status: 400,
			message: 'Failed to create record.',
			data: { data: {}, message: 'Failed to create record.', status: 400 }
		};
		expect(classifySyncError(err).kind).toBe('not_allowed');
	});

	it('flags a rule rejection (400 with an empty data map) as not allowed', () => {
		// Measured: a habit_completion whose userId != auth user answers 400 with
		// data: {} — the createRule did not match.
		const err = { status: 400, message: 'Failed to create record.', data: {} };
		expect(classifySyncError(err)).toEqual({
			kind: 'not_allowed',
			detail: 'Failed to create record.'
		});
	});

	it('flags a 403 as not allowed', () => {
		const err = { status: 403, message: 'Forbidden.', data: {} };
		expect(classifySyncError(err).kind).toBe('not_allowed');
	});

	it('flags a taken id as duplicate', () => {
		const err = {
			status: 400,
			message: 'Failed to create record.',
			data: { id: { code: 'validation_not_unique', message: 'Value must be unique.' } }
		};
		expect(classifySyncError(err).kind).toBe('duplicate');
	});

	it('flags a taken id as duplicate in the SDK response wrapper too', () => {
		// ClientResponseError.data is the whole body: the id error is at data.data.id.
		const err = {
			status: 400,
			message: 'Failed to create record.',
			data: {
				status: 400,
				message: 'Failed to create record.',
				data: { id: { code: 'validation_not_unique', message: 'Value must be unique.' } }
			}
		};
		expect(classifySyncError(err).kind).toBe('duplicate');
		expect(hasFieldError(err, 'id', 'validation_not_unique')).toBe(true);
		expect(hasFieldError(err, 'name', 'validation_not_unique')).toBe(false);
	});

	it('fieldErrors reads the field map from either shape', () => {
		expect(fieldErrors({ data: { name: { code: 'validation_required' } } })).toEqual({
			name: { code: 'validation_required' }
		});
		expect(
			fieldErrors({ data: { data: { habitId: { code: 'validation_missing_rel_records' } } } })
		).toEqual({ habitId: { code: 'validation_missing_rel_records' } });
		expect(fieldErrors(new Error('boom'))).toEqual({});
	});

	it('flags other field validation errors as invalid', () => {
		const err = {
			status: 400,
			message: 'Failed to create record.',
			data: { name: { code: 'validation_required', message: 'Cannot be blank.' } }
		};
		expect(classifySyncError(err)).toEqual({
			kind: 'invalid',
			detail: 'name: validation_required'
		});
	});

	it('falls back to unknown with the message for a bare error', () => {
		expect(classifySyncError(new Error('boom'))).toEqual({ kind: 'unknown', detail: 'boom' });
		expect(classifySyncError(null)).toEqual({ kind: 'unknown', detail: 'Unknown error' });
	});
});
