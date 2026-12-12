/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { build, files, version } from '$service-worker';

const worker = self as unknown as ServiceWorkerGlobalScope;

const CACHE = `songs-timeline-${version}`;
const ASSETS = [...build, ...files];

worker.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(ASSETS))
			.then(() => worker.skipWaiting())
	);
});

worker.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
			)
			.then(() => worker.clients.claim())
	);
});

worker.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);

	// Spotify responses carry tokens and change constantly; never cache anything cross-origin.
	if (request.method !== 'GET' || url.origin !== worker.location.origin) {
		return;
	}

	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);

			// Installation metadata must see new icon URLs even while this worker is still active.
			const isManifest = url.pathname === '/manifest.json';
			if (!isManifest && ASSETS.includes(url.pathname)) {
				const cached = await cache.match(url.pathname);
				if (cached) {
					return cached;
				}
			}

			try {
				const response = await fetch(request, isManifest ? { cache: 'no-cache' } : undefined);
				if (response.ok && response.type === 'basic') {
					void cache.put(request, response.clone());
				}
				return response;
			} catch (error) {
				// Offline: serve what we have, and the app shell for navigations.
				const cached =
					(await cache.match(request)) ??
					(request.mode === 'navigate' ? await cache.match('/index.html') : undefined);
				if (cached) {
					return cached;
				}
				throw error;
			}
		})()
	);
});
