import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => ({
	playlistId: url.searchParams.get('id')
});
