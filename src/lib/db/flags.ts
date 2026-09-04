export function useDexieReads(): boolean {
	if (typeof localStorage === 'undefined') return true;
	const val = localStorage.getItem('paced:useDexieReads');
	return val === null ? true : val === 'true';
}
