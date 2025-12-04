import { Card } from './Deck';
import { SominhaHighRules } from './SominhaHigh';

export class BotLogic {
    static makeMove(hand: Card[], gameType: 'sominha_high' | 'sominha_low'): { action: 'check' | 'exchange', cardsToExchange?: number[] } {
        const score = SominhaHighRules.calculateScore(hand);

        if (gameType === 'sominha_high') {
            // Strategy for High:
            // If score is good (e.g. > 30), Check.
            // Else, exchange low cards.
            if (score >= 30) {
                return { action: 'check' };
            }

            // Exchange cards with value < 10
            const indicesToExchange = hand
                .map((card, index) => ({ val: card.value, index }))
                .filter(item => item.val < 10)
                .map(item => item.index);

            if (indicesToExchange.length === 0) return { action: 'check' }; // Hand is decent (all >= 10) but sum < 30? Rare but possible.

            return { action: 'exchange', cardsToExchange: indicesToExchange };
        } else {
            // Strategy for Low:
            // If score is good (e.g. < 10), Check.
            // Else, exchange high cards.
            if (score <= 10) {
                return { action: 'check' };
            }

            // Exchange cards with value > 5
            const indicesToExchange = hand
                .map((card, index) => ({ val: card.value, index }))
                .filter(item => item.val > 5)
                .map(item => item.index);

            if (indicesToExchange.length === 0) return { action: 'check' };

            return { action: 'exchange', cardsToExchange: indicesToExchange };
        }
    }
}
