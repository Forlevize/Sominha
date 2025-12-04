import { Card, Deck } from './Deck';

export type GamePhase = 'dealing' | 'exchange_1' | 'exchange_2' | 'showdown';

export class SominhaHighRules {
    static calculateScore(hand: Card[]): number {
        if (!hand || hand.length === 0) return 0;
        return hand.reduce((sum, card) => sum + card.value, 0);
    }

    static getHandDescription(hand: Card[]): string {
        const score = this.calculateScore(hand);
        return `Score: ${score}`;
    }
}

export class SominhaHighGame {
    deck: Deck;
    hand: Card[];
    phase: GamePhase;
    round: number;

    constructor() {
        this.deck = new Deck();
        this.hand = [];
        this.phase = 'dealing';
        this.round = 0;
    }

    start() {
        this.deck.reset();
        this.hand = this.deck.drawMultiple(3);
        this.phase = 'exchange_1';
        this.round = 1;
    }

    exchange(indicesToDiscard: number[]) {
        if (this.phase !== 'exchange_1' && this.phase !== 'exchange_2') return;

        // Remove cards at specified indices
        // We sort indices descending to remove from back to front to avoid shifting issues
        indicesToDiscard.sort((a, b) => b - a);

        for (const index of indicesToDiscard) {
            if (index >= 0 && index < this.hand.length) {
                this.hand.splice(index, 1);
            }
        }

        // Draw new cards to replace them
        const cardsNeeded = 3 - this.hand.length;
        const newCards = this.deck.drawMultiple(cardsNeeded);
        this.hand.push(...newCards);

        this.advancePhase();
    }

    check() {
        this.advancePhase();
    }

    private advancePhase() {
        if (this.phase === 'exchange_1') {
            this.phase = 'exchange_2';
            this.round = 2;
        } else if (this.phase === 'exchange_2') {
            this.phase = 'showdown';
            this.round = 3;
        }
    }

    getScore(): number {
        return SominhaHighRules.calculateScore(this.hand);
    }
}
