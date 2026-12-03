/**
 * `YYYY-MM-DD` in the visitor's local time zone, `days` from today. `toISOString()` would give the
 * UTC date, which in Ukraine is still yesterday between midnight and 02:00/03:00.
 */
export function localIsoDate(days = 0): string {
	const date = new Date();
	date.setDate(date.getDate() + days);

	return [
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, '0'),
		String(date.getDate()).padStart(2, '0'),
	].join('-');
}
