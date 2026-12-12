import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** Old address, kept so bookmarks and the installed app keep working. */
export const load: PageLoad = ({ url }) => {
	redirect(301, `/cards${url.search}`);
};
