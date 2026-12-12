import { goto } from '$app/navigation';

/**
 * Whether the current page was opened from the home screen inside the app. Then "back" can be a
 * real history step, so the phone's back button and the in-app button agree with each other.
 */
class NavigationState {
	cameFromHome = $state(false);
}

export const navigationState = new NavigationState();

/** Returns to the home screen without leaving a stray history entry behind. */
export const goHome = () => {
	if (navigationState.cameFromHome) {
		history.back();
		return Promise.resolve();
	}
	return goto('/', { replaceState: true });
};
