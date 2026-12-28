// SPDX-License-Identifier: AGPL-3.0-or-later

const WORDS = `
	anchor animal answer arrow autumn avocado balloon banana basket battery beacon bicycle blanket blossom bottle bridge
	bubble bucket button cabbage cactus camera candle canyon carpet castle cavern cherry chimney cinnamon circus cloud
	coconut compass cookie copper corner cottage cotton cricket crystal curtain cushion desert diamond dinner doctor dolphin
	dragon dream eagle engine evening falcon feather fiddle flower forest fossil fountain galaxy garlic gentle ghost giraffe
	glacier goblin guitar hammer hammock harbor harvest hazel hedgehog helmet honey horizon hunter icicle island jacket jigsaw
	journey jungle kettle kitchen kitten knight ladder lantern lemon leopard library lizard lobster magnet mango marble market
	meadow melody mirror monkey monster morning mountain muffin museum mystery napkin needle nephew nickel ocean octopus
	orange orchard otter oyster paddle palace pancake parrot peanut pebble pencil penguin pepper piano pickle picnic pigeon
	pillow pirate planet pocket popcorn potato pretzel puddle pumpkin puppet puzzle pyramid quilt rabbit raccoon rainbow
	ribbon river robot rocket saddle sailor salmon sandwich scooter shadow shelter shovel silver sketch snowman spider
	spinach squirrel stadium starfish sunset swallow teapot temple thunder ticket tiger tomato tractor treasure trumpet tunnel
	turtle twilight umbrella unicorn valley vanilla velvet village violin volcano waffle walnut whisper whistle window winter
	wizard yogurt zebra zipper
`
	.trim()
	.split(/\s+/);

function lettersOf(text: string): string {
	return [...text.toLowerCase()].sort().join('');
}

const WORD_BY_LETTERS = new Map(WORDS.map((word) => [lettersOf(word), word]));

export function randomWord(random: () => number): string {
	return WORDS[Math.floor(random() * WORDS.length)];
}

/** The same letters in another order. */
export function scramble(word: string, random: () => number): string {
	const letters = [...word];
	for (let attempt = 0; attempt < 20; attempt++) {
		for (let index = letters.length - 1; index > 0; index--) {
			const other = Math.floor(random() * (index + 1));
			[letters[index], letters[other]] = [letters[other], letters[index]];
		}
		if (letters.join('') !== word) break;
	}
	return letters.join('').toUpperCase();
}

/** Everyone has the same words, so the letters are all it takes to know the answer. */
export function answerTo(letters: string): string | null {
	return WORD_BY_LETTERS.get(lettersOf(letters)) ?? null;
}

export function isSameWord(typed: string, word: string): boolean {
	return typed.trim().toLowerCase() === word;
}
