<script lang="ts">
	import Sheet from '$lib/ui/Sheet.svelte';

	interface Props {
		open: boolean;
	}

	let { open = $bindable() }: Props = $props();

	const steps = [
		'Ein Song läuft. Alle raten gleichzeitig, aus welchem Jahr er ist: auf drei laut sagen oder heimlich auf einen Zettel schreiben.',
		'Aufdecken. Wer am nächsten am richtigen Jahr liegt, gewinnt die Runde und bekommt einen Punkt. Liegen mehrere gleich nah, bekommen alle einen.',
		'Weiter zum nächsten Song. Spielt, solange ihr Lust habt, oder bis jemand zehn Punkte hat.'
	];

	const timelineSteps = [
		'Alle schreiben zum Start dasselbe Jahr auf einen Zettel, passend zur Playlist, zum Beispiel 2000. Das ist der Anfang jeder Zeitleiste.',
		'Ein Song läuft. Wer dran ist, sagt, wo der Song in der eigenen Zeitleiste liegt, zum Beispiel „zwischen 1985 und 2000“.',
		'Aufdecken. Stimmt die Stelle, kommt das Jahr auf einen Zettel und der an genau diese Stelle. Stimmt sie nicht, gibt es keinen Zettel.',
		'Nächster Song, nächste Person.',
		'Wer zuerst zehn Zettel in der richtigen Reihenfolge liegen hat, gewinnt.'
	];
</script>

{#snippet stepList(items: string[])}
	<ol class="mt-4 flex flex-col gap-3">
		{#each items as step, index (index)}
			<li class="flex gap-3">
				<span class="display w-6 shrink-0 text-2xl leading-6 text-marigold">{index + 1}</span>
				<span>{step}</span>
			</li>
		{/each}
	</ol>
{/snippet}

<Sheet bind:open title="So wird gespielt">
	<p class="text-muted">
		Das Handy spielt die Songs und deckt sie auf. Wer am nächsten am Jahr liegt, gewinnt.
	</p>
	{@render stepList(steps)}

	<h3 class="display mt-8 text-xl text-marigold">Variante: Zeitleiste</h3>
	<p class="mt-2 text-muted">Ihr baut Zeitleisten aus Zetteln. Passt auch zu gedruckten Karten.</p>
	{@render stepList(timelineSteps)}

	<h4 class="mt-6 font-semibold">Joker</h4>
	<p class="mt-2">
		Wer beim Aufdecken zusätzlich Titel und Interpret richtig hatte, bekommt einen Jokerpunkt.
	</p>
	<p class="mt-2">
		Einen Joker setzt man ein, wenn eine andere Person schlecht legt: Dann darf man selbst tippen,
		wo der Song hingehört. Stimmt der eigene Tipp, geht der Zettel an die eigene Zeitleiste.
	</p>
</Sheet>
