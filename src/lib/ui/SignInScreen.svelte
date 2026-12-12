<script lang="ts">
	import { goto } from '$app/navigation';
	import { withoutSpotify } from '$lib/app/without-spotify.svelte';
	import { spotifyApp } from '$lib/spotify/app-settings.svelte';
	import { session } from '$lib/spotify/auth.svelte';
	import Button from '$lib/ui/Button.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import TimelineArt from '$lib/ui/TimelineArt.svelte';
	import Brand from './Brand.svelte';
	import { toasts } from '$lib/ui/toasts.svelte';
	import type { SignInHint } from '$lib/app/report';

	let { data }: { data: { reason: string | null; hint: SignInHint | null; returnTo: string } } =
		$props();
	let connecting = $state(false);
	let clientIdInput = $state('');
	let clientIdError = $state('');

	const connect = async () => {
		connecting = true;
		withoutSpotify.disable();
		await session.signIn(data.returnTo);
	};

	/** YouTube and YouTube Music playlists only; scanning and printing cards need Spotify. */
	const playWithoutSpotify = () => {
		withoutSpotify.enable();
		void goto('/');
	};

	const shortId = (id: string) => `…${id.slice(-6)}`;

	const saveClientId = (event: SubmitEvent) => {
		event.preventDefault();
		try {
			spotifyApp.setCustomClientId(clientIdInput);
			clientIdInput = '';
			clientIdError = '';
			toasts.show('Die Anmeldung läuft jetzt über deine eigene Spotify-App.');
		} catch (e) {
			clientIdError = e instanceof Error ? e.message : 'Diese Client-ID ist ungültig.';
		}
	};

	const useDefaultApp = () => {
		spotifyApp.setCustomClientId(null);
		clientIdError = '';
		toasts.show('Die Anmeldung läuft wieder über die eingebaute Spotify-App.');
	};

	const copyRedirectUri = async () => {
		try {
			await navigator.clipboard.writeText(spotifyApp.redirectUri);
			toasts.show('Redirect URI kopiert.');
		} catch {
			toasts.error('Kopieren ist hier nicht möglich. Bitte die Adresse markieren und kopieren.');
		}
	};
</script>

<main class="sign-in">
	<header class="masthead">
		<Brand href="/sign-in" /><span class="eyebrow">Der Abend gehört euch.</span>
	</header>
	<section class="intro" aria-labelledby="welcome-heading">
		<p class="eyebrow text-marigold">Das Spiel für eure Lieblingssongs</p>
		<h1 id="welcome-heading" class="display">Gute Songs.<br /><span>Große Zeitreise.</span></h1>
		<p class="description">Ihr kennt den Song. Aber auch das Jahr?</p>
		<TimelineArt />
	</section>
	<section class="connect-panel" aria-label="Mit Spotify anmelden">
		<div class="steps" aria-label="So geht’s">
			<span><b>01</b> Playlist wählen</span><span><b>02</b> Song hören</span><span
				><b>03</b> Jahr raten</span
			>
		</div>
		<div class="flex flex-col gap-3">
			{#if data.hint === 'not-allowlisted'}
				<div
					class="flex flex-col gap-2 rounded-2xl bg-coral px-4 py-3 text-sm text-on-coral"
					role="alert"
				>
					<p class="font-medium">
						{data.reason ?? 'Dein Spotify-Account ist für diese App noch nicht freigeschaltet.'}
					</p>
					<p>
						Spotify lässt für diese App nur eingetragene Accounts zu. Schick der Person, die die App
						betreibt, die E-Mail-Adresse deines Spotify-Accounts. Nach dem Eintragen kann es bis zu
						15 Minuten dauern, bis die Anmeldung klappt.
					</p>
					<p>Oder du meldest dich gleich über eine eigene Spotify-App an, siehe unten.</p>
				</div>
			{:else if data.reason}
				<p class="rounded-2xl bg-coral px-4 py-3 text-sm text-on-coral" role="alert">
					{data.reason}
				</p>
			{/if}
			<Button variant="primary" size="lg" onclick={connect} loading={connecting}>
				Mit Spotify verbinden
			</Button>
			<Button variant="secondary" size="lg" onclick={playWithoutSpotify}>YouTube verwenden</Button>

			<details
				class="group mt-2 rounded-2xl border border-transparent open:border-line"
				open={data.hint === 'not-allowlisted'}
			>
				<summary
					class="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-sm text-muted hover:text-paper [&::-webkit-details-marker]:hidden"
				>
					<span>
						Anmeldung über
						{#if spotifyApp.usesCustomApp}
							deine eigene App ({shortId(spotifyApp.customClientId ?? '')})
						{:else}
							die eingebaute App
						{/if}
					</span>
					<Icon
						name="chevron"
						class="shrink-0 text-muted transition-transform group-open:rotate-180"
					/>
				</summary>

				<div class="flex flex-col gap-4 border-t border-line px-4 py-4 text-sm">
					<p class="text-muted">
						Die eingebaute App lässt nur wenige freigeschaltete Spotify-Accounts zu. Mit einer
						eigenen App aus dem Spotify Developer Dashboard klappt die Anmeldung ohne Freischaltung.
					</p>
					<ol class="flex list-decimal flex-col gap-2 pl-5 text-muted">
						<li>
							Auf <a
								href="https://developer.spotify.com/dashboard"
								target="_blank"
								rel="noreferrer"
								class="text-paper underline decoration-line underline-offset-4"
								>developer.spotify.com/dashboard</a
							> eine App anlegen und dabei Web API und Web Playback SDK auswählen.
						</li>
						<li>
							Diese Redirect URI in der App eintragen:
							<span class="mt-1 flex items-center gap-2">
								<code class="min-w-0 flex-1 rounded-lg bg-ink-2 px-2 py-1 break-all text-paper">
									{spotifyApp.redirectUri}
								</code>
								<Button
									type="button"
									variant="ghost"
									size="icon"
									onclick={copyRedirectUri}
									aria-label="Redirect URI kopieren"
								>
									<Icon name="copy" size={18} />
								</Button>
							</span>
						</li>
						<li>Die Client-ID der App hier einfügen.</li>
					</ol>

					<form onsubmit={saveClientId} class="flex flex-col gap-2">
						<label class="sr-only" for="client-id">Client-ID</label>
						<input
							id="client-id"
							type="text"
							autocomplete="off"
							spellcheck="false"
							placeholder="Client-ID (32 Zeichen)"
							bind:value={clientIdInput}
							required
							class="h-12 min-w-0 rounded-xl border border-line bg-ink-2 px-4 font-mono text-base text-paper placeholder:font-sans placeholder:text-muted/70 focus:border-muted focus:outline-none"
						/>
						{#if clientIdError}
							<p class="text-on-coral" role="alert">{clientIdError}</p>
						{/if}
						<div class="flex gap-2">
							<Button type="submit" variant="secondary" class="flex-1">Eigene App verwenden</Button>
							{#if spotifyApp.usesCustomApp}
								<Button type="button" variant="ghost" onclick={useDefaultApp}>Eingebaute App</Button
								>
							{/if}
						</div>
					</form>
					<p class="text-muted">Die Client-ID bleibt nur in diesem Browser gespeichert.</p>
				</div>
			</details>
		</div>
	</section>
</main>

<style>
	.sign-in {
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 30rem;
		min-height: 100svh;
		margin-inline: auto;
		padding: max(env(safe-area-inset-top), 1rem) 1.25rem max(env(safe-area-inset-bottom), 1rem);
	}
	.masthead {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
	}
	.masthead > span {
		font-size: 0.5625rem;
	}
	.intro {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding-top: 1.75rem;
	}
	.intro > .eyebrow {
		font-size: 0.625rem;
	}
	h1 {
		font-size: clamp(3.35rem, 14vw, 4.5rem);
		margin-top: 0.75rem;
		line-height: 0.98;
		letter-spacing: -0.025em;
	}
	h1 span {
		color: var(--color-marigold);
	}
	.description {
		margin-top: 1rem;
		font-size: 0.875rem;
		color: var(--color-muted);
		line-height: 1.65;
	}
	.intro :global(.timeline-art) {
		width: min(100%, 20rem);
		height: clamp(10rem, 25svh, 15rem);
		margin: 1.25rem auto 1.5rem;
	}
	.connect-panel {
		padding-top: 1rem;
		border-top: 1px solid var(--color-line);
	}
	.steps {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 1.25rem;
		font-size: 0.625rem;
		font-weight: 550;
	}
	.steps b {
		display: block;
		margin-bottom: 0.25rem;
		font-family: var(--font-display);
		font-size: 1.25rem;
		color: var(--color-marigold);
	}
	@media (max-height: 700px) {
		.intro {
			padding-top: 1rem;
		}
		.intro :global(.timeline-art) {
			height: 8rem;
			max-width: 13rem;
			margin-block: 0.75rem;
		}
		.steps {
			margin-bottom: 0.875rem;
		}
	}
	@media (max-width: 350px) {
		.sign-in {
			padding-inline: 1rem;
		}
		.masthead > span {
			letter-spacing: 0.08em;
		}
	}
</style>
