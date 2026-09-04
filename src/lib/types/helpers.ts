import type { IsoAutoDateString, RecordIdString } from '$lib/types';

/**
 * Brand a plain ISO date string as `IsoAutoDateString` for use in optimistic
 * inserts and test factories. Server-managed autodate fields are branded by
 * pocketbase-typegen; locally generated values have the same shape.
 */
export const asIso = (s: string): IsoAutoDateString => s as IsoAutoDateString;

/** Brand a plain string as a PocketBase record id. */
export const asRecordId = (s: string): RecordIdString => s as RecordIdString;
