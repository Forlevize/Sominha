import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, ImageBackground, Image, Platform, SafeAreaView, Modal, ActivityIndicator } from 'react-native';
import { socketService } from '../services/socket';
import { Deck, Card } from '../game/Deck';
import { SominhaHighRules } from '../game/SominhaHigh';
import { BotLogic } from '../game/BotLogic';
import { Ionicons } from '@expo/vector-icons';

interface Player {
    id: string;
    nickname: string;
    hand?: Card[];
    score?: number;
}

interface GameScreenProps {
    roomId: string;
    isHost: boolean;
    initialGameType: string;
    isLocal: boolean;
    onLeave: () => void;
}

export default function GameScreen({ roomId, isHost, initialGameType, isLocal, onLeave }: GameScreenProps) {
    const [players, setPlayers] = useState<Player[]>([]);
    const [myHand, setMyHand] = useState<Card[]>([]);
    const [myScore, setMyScore] = useState(0);
    const [currentTurnId, setCurrentTurnId] = useState('');
    const [gamePhase, setGamePhase] = useState<'waiting' | 'playing' | 'showdown'>('waiting');
    const [selectedCards, setSelectedCards] = useState<number[]>([]);
    const [round, setRound] = useState(1);
    const [gameType, setGameType] = useState(initialGameType);
    const [winnerMessage, setWinnerMessage] = useState('');
    const [showResultModal, setShowResultModal] = useState(false);
    const [isShuffling, setIsShuffling] = useState(false);

    // Local Game State
    const localDeck = useRef(new Deck());
    const [localTurnIndex, setLocalTurnIndex] = useState(0);

    useEffect(() => {
        if (isLocal) {
            setPlayers([
                { id: 'me', nickname: 'Você', score: 0 },
                { id: 'cpu', nickname: 'CPU', score: 0 }
            ]);
            setGameType(initialGameType);
            return;
        }

        const socket = socketService.socket;

        socket.on('player_joined', ({ players, gameType }) => {
            setPlayers(players);
            if (gameType) setGameType(gameType);
        });

        socket.on('game_started', ({ players, currentTurn, gameType }) => {
            setPlayers(players);
            setCurrentTurnId(currentTurn);
            setGameType(gameType);
            setGamePhase('playing');
            setWinnerMessage('');
            setShowResultModal(false);
            setIsShuffling(false);
        });

        socket.on('hand_update', ({ hand, score }) => {
            setMyHand(hand);
            setMyScore(score);
            setSelectedCards([]);
        });

        socket.on('turn_update', ({ currentTurn, round }) => {
            setCurrentTurnId(currentTurn);
            setRound(round);
        });

        socket.on('game_over', ({ players, message }) => {
            setPlayers(players);
            setGamePhase('showdown');
            setWinnerMessage(message);
            setShowResultModal(true);
        });

        return () => {
            socket.off('player_joined');
            socket.off('game_started');
            socket.off('hand_update');
            socket.off('turn_update');
            socket.off('game_over');
        };
    }, [isLocal]);

    useEffect(() => {
        if (!isLocal || gamePhase !== 'playing') return;

        const currentPlayer = players[localTurnIndex];
        setCurrentTurnId(currentPlayer.id);

        if (currentPlayer.id === 'cpu') {
            setTimeout(() => {
                const cpuHand = players.find(p => p.id === 'cpu')?.hand || [];
                const move = BotLogic.makeMove(cpuHand, gameType as any);

                if (move.action === 'exchange' && move.cardsToExchange) {
                    move.cardsToExchange.sort((a, b) => b - a);
                    move.cardsToExchange.forEach(idx => cpuHand.splice(idx, 1));
                    const newCards = localDeck.current.drawMultiple(3 - cpuHand.length);
                    cpuHand.push(...newCards);
                    const newScore = SominhaHighRules.calculateScore(cpuHand);
                    setPlayers(prev => prev.map(p => p.id === 'cpu' ? { ...p, hand: cpuHand, score: newScore } : p));
                }

                advanceLocalTurn();
            }, 4500);
        }
    }, [localTurnIndex, gamePhase, isLocal]);

    const advanceLocalTurn = () => {
        const nextIndex = (localTurnIndex + 1) % players.length;
        setLocalTurnIndex(nextIndex);

        if (nextIndex === 0) {
            const nextRound = round + 1;
            setRound(nextRound);
            if (nextRound > 2) {
                setGamePhase('showdown');
                determineLocalWinner();
            }
        }
    };

    const determineLocalWinner = () => {
        const myFinalScore = myScore;
        const cpuFinalScore = players.find(p => p.id === 'cpu')?.score || 0;

        // Update players state with my final score so it shows correctly in the modal
        setPlayers(prev => prev.map(p => p.id === 'me' ? { ...p, score: myFinalScore } : p));

        let winner = '';
        if (gameType === 'sominha_high') {
            winner = myFinalScore > cpuFinalScore ? 'Você Venceu!' : (myFinalScore < cpuFinalScore ? 'CPU Venceu!' : 'Empate!');
        } else {
            winner = myFinalScore < cpuFinalScore ? 'Você Venceu!' : (myFinalScore > cpuFinalScore ? 'CPU Venceu!' : 'Empate!');
        }
        setWinnerMessage(`${winner}`);
        setShowResultModal(true);
    };

    const handlePlayAgain = () => {
        setShowResultModal(false);
        setIsShuffling(true);

        // Fake shuffling delay
        setTimeout(() => {
            handleStartGame();
            setIsShuffling(false);
        }, 2500);
    };

    const handleStartGame = () => {
        if (isLocal) {
            localDeck.current.reset();
            const p1Hand = localDeck.current.drawMultiple(3);
            const cpuHand = localDeck.current.drawMultiple(3);

            setMyHand(p1Hand);
            setMyScore(SominhaHighRules.calculateScore(p1Hand));

            setPlayers([
                { id: 'me', nickname: 'Você', score: 0 }, // Score will be updated as game progresses, but 0 init is fine
                { id: 'cpu', nickname: 'CPU', hand: cpuHand, score: SominhaHighRules.calculateScore(cpuHand) }
            ]);

            setGamePhase('playing');
            setRound(1);
            setLocalTurnIndex(0);
            setWinnerMessage('');
        } else {
            socketService.socket.emit('start_game', { roomId });
        }
    };

    const toggleCardSelection = (index: number) => {
        if (gamePhase !== 'playing') return;
        if (selectedCards.includes(index)) {
            setSelectedCards(selectedCards.filter(i => i !== index));
        } else {
            setSelectedCards([...selectedCards, index]);
        }
    };

    const handleAction = (action: 'check' | 'exchange') => {
        if (isLocal) {
            if (currentTurnId !== 'me') return;

            if (action === 'exchange') {
                const newHand = [...myHand];
                selectedCards.sort((a, b) => b - a);
                selectedCards.forEach(idx => newHand.splice(idx, 1));
                const newCards = localDeck.current.drawMultiple(3 - newHand.length);
                newHand.push(...newCards);
                setMyHand(newHand);
                setMyScore(SominhaHighRules.calculateScore(newHand));
                setSelectedCards([]);
            }
            advanceLocalTurn();
        } else {
            if (socketService.socket.id !== currentTurnId) return;
            socketService.socket.emit('player_action', {
                roomId,
                action,
                cardsToExchange: action === 'exchange' ? selectedCards : null
            });
        }
    };

    const getSuitSymbol = (suit: string) => {
        switch (suit) {
            case 'hearts': return '♥';
            case 'diamonds': return '♦';
            case 'clubs': return '♣';
            case 'spades': return '♠';
            default: return '';
        }
    };

    const getSuitColor = (suit: string) => (suit === 'hearts' || suit === 'diamonds') ? '#e74c3c' : '#2c3e50';

    const isMyTurn = isLocal ? currentTurnId === 'me' : socketService.socket.id === currentTurnId;

    const getGameTitle = () => {
        if (gameType === 'sominha_high') {
            return (
                <View style={styles.titleContainer}>
                    <Text style={styles.title}>Sominha High</Text>
                    <Ionicons name="arrow-up-circle" size={32} color="#f1c40f" />
                </View>
            );
        }
        if (gameType === 'sominha_low') {
            return (
                <View style={styles.titleContainer}>
                    <Text style={styles.title}>Sominha Low</Text>
                    <Ionicons name="arrow-down-circle" size={32} color="#f1c40f" />
                </View>
            );
        }
        return <Text style={styles.title}>Sominha</Text>;
    };

    // Web-specific style for blend mode to hide black background on icons/logo if needed
    const logoStyle = Platform.OS === 'web'
        ? { width: 200, height: 100, marginBottom: 10, mixBlendMode: 'screen' } as any
        : { width: 200, height: 100, marginBottom: 10 };

    return (
        <ImageBackground source={require('../../assets/background.png')} style={styles.background} resizeMode="cover">
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.overlay}>

                    <View style={styles.header}>
                        <View style={styles.roomInfo}>
                            <Text style={styles.roomCode}>{isLocal ? 'Modo Offline' : `Sala: ${roomId}`}</Text>
                            <Text style={styles.roundText}>Rodada: {round}/2</Text>
                        </View>
                        <TouchableOpacity onPress={onLeave} style={styles.leaveButton}>
                            <Text style={styles.leaveText}>Sair</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Game Title with Icon */}
                    {getGameTitle()}

                    <View style={styles.opponentsContainer}>
                        {players.filter(p => p.id !== (isLocal ? 'me' : socketService.socket.id)).map((p, i) => (
                            <View key={i} style={[styles.opponent, p.id === currentTurnId && styles.activeOpponent]}>
                                <Text style={styles.opponentName}>{p.nickname}</Text>

                                <View style={styles.opponentHand}>
                                    {gamePhase === 'showdown' && p.hand ? (
                                        p.hand.map((c, idx) => (
                                            <View key={idx} style={styles.card}>
                                                <Text style={[styles.cardRank, { color: getSuitColor(c.suit) }]}>{c.rank}</Text>
                                                <Text style={[styles.cardSuit, { color: getSuitColor(c.suit) }]}>{getSuitSymbol(c.suit)}</Text>
                                            </View>
                                        ))
                                    ) : (
                                        [1, 2, 3].map((_, idx) => (
                                            <Image key={idx} source={require('../../assets/card_back_v2.png')} style={styles.cardBack} />
                                        ))
                                    )}
                                </View>

                                {gamePhase === 'showdown' && p.score !== undefined ? (
                                    <Text style={styles.opponentScore}>Pontos: {p.score}</Text>
                                ) : (
                                    <Text style={styles.opponentStatus}>{p.id === currentTurnId ? 'Pensando...' : 'Aguardando'}</Text>
                                )}
                            </View>
                        ))}
                    </View>

                    <View style={styles.content}>

                        {gamePhase === 'waiting' ? (
                            <View style={styles.waitingArea}>
                                <Text style={styles.waitingText}>Aguardando jogadores...</Text>
                                <Text style={styles.playerCount}>{players.length} Jogadores na sala</Text>
                                {(isHost || isLocal) && (
                                    <TouchableOpacity style={styles.startButton} onPress={handleStartGame}>
                                        <Text style={styles.buttonText}>Iniciar Jogo</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : (
                            <View style={styles.table}>
                                <Text style={styles.turnIndicator}>
                                    {gamePhase === 'showdown'
                                        ? 'Fim de Jogo'
                                        : (isMyTurn ? 'SUA VEZ' : `Vez de ${players.find(p => p.id === currentTurnId)?.nickname}`)}
                                </Text>

                                <View style={styles.handContainer}>
                                    {myHand.map((card, index) => (
                                        <TouchableOpacity
                                            key={index}
                                            onPress={() => toggleCardSelection(index)}
                                            activeOpacity={0.9}
                                            disabled={!isMyTurn}
                                        >
                                            <View style={[
                                                styles.card,
                                                selectedCards.includes(index) && styles.cardSelected
                                            ]}>
                                                <Text style={[styles.cardRank, { color: getSuitColor(card.suit) }]}>{card.rank}</Text>
                                                <Text style={[styles.cardSuit, { color: getSuitColor(card.suit) }]}>{getSuitSymbol(card.suit)}</Text>
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <Text style={styles.score}>Meus Pontos: {myScore}</Text>
                            </View>
                        )}

                        {gamePhase === 'playing' && isMyTurn && (
                            <View style={styles.controls}>
                                <TouchableOpacity style={styles.buttonSecondary} onPress={() => handleAction('check')}>
                                    <Text style={[styles.buttonText, { color: 'white' }]}>Check (Passar)</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.buttonPrimary} onPress={() => handleAction('exchange')}>
                                    <Text style={styles.buttonText}>Trocar ({selectedCards.length})</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>

                    {/* Game Over Modal */}
                    <Modal
                        animationType="fade"
                        transparent={true}
                        visible={showResultModal}
                        onRequestClose={() => { }}
                    >
                        <View style={styles.modalOverlay}>
                            <ImageBackground
                                source={require('../../assets/background.png')}
                                style={styles.modalBackground}
                                imageStyle={{ borderRadius: 20 }}
                            >
                                <View style={styles.modalContent}>
                                    <Image
                                        source={require('../../assets/logo.png')}
                                        style={logoStyle}
                                        resizeMode="contain"
                                    />

                                    <Text style={styles.modalTitle}>Fim de Jogo!</Text>

                                    <Text style={styles.winnerMessage}>{winnerMessage}</Text>

                                    <View style={styles.scoreBoard}>
                                        {players.map((p, i) => (
                                            <View key={i} style={styles.scoreRow}>
                                                <Text style={styles.scoreTextName}>{p.nickname}</Text>
                                                <Text style={styles.scoreTextPoints}>{p.score} pts</Text>
                                            </View>
                                        ))}
                                    </View>

                                    <View style={styles.modalButtons}>
                                        {(isHost || isLocal) && (
                                            <TouchableOpacity style={styles.modalButtonPrimary} onPress={handlePlayAgain}>
                                                <Text style={styles.buttonText}>Jogar Novamente</Text>
                                            </TouchableOpacity>
                                        )}
                                        <TouchableOpacity style={styles.modalButtonSecondary} onPress={onLeave}>
                                            <Text style={[styles.buttonText, { color: 'white' }]}>Sair da Sala</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </ImageBackground>
                        </View>
                    </Modal>

                    {/* Shuffling Overlay */}
                    <Modal
                        animationType="fade"
                        transparent={true}
                        visible={isShuffling}
                        onRequestClose={() => { }}
                    >
                        <View style={styles.modalOverlay}>
                            <View style={styles.shufflingContainer}>
                                <ActivityIndicator size="large" color="#f1c40f" />
                                <Text style={styles.shufflingText}>Embaralhando as cartas...</Text>
                            </View>
                        </View>
                    </Modal>

                </View>
            </SafeAreaView>
        </ImageBackground>
    );
}

const styles = StyleSheet.create({
    background: { flex: 1, width: '100%' },
    safeArea: { flex: 1, width: '100%' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', paddingBottom: 20 },

    header: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', padding: 20, marginTop: Platform.OS === 'web' ? 10 : 0 },
    roomInfo: { flexDirection: 'column' },
    roomCode: { color: '#f1c40f', fontSize: 16, fontWeight: 'bold' },
    roundText: { color: '#bdc3c7', fontSize: 14 },
    leaveButton: { backgroundColor: 'rgba(192, 57, 43, 0.8)', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 8 },
    leaveText: { color: 'white', fontWeight: 'bold' },

    titleContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 5, marginBottom: 10 },
    title: { fontSize: 32, fontWeight: 'bold', color: '#f1c40f', textShadowColor: 'black', textShadowRadius: 5, textAlign: 'center' },

    opponentsContainer: { flexDirection: 'row', justifyContent: 'center', gap: 15, marginBottom: 10 },
    opponent: { backgroundColor: 'rgba(0,0,0,0.5)', padding: 10, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    activeOpponent: { borderColor: '#f1c40f', borderWidth: 2 },
    opponentName: { color: 'white', fontWeight: 'bold', marginBottom: 5 },
    opponentHand: { flexDirection: 'row', gap: 5, marginBottom: 5 },
    cardBack: { width: 90, height: 135, borderRadius: 10 },
    opponentStatus: { color: '#bdc3c7', fontSize: 12, marginTop: 5 },
    opponentScore: { color: '#f1c40f', fontWeight: 'bold', fontSize: 12, marginTop: 5 },

    content: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10 },

    waitingArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    waitingText: { color: 'white', fontSize: 24, marginBottom: 10 },
    playerCount: { color: '#bdc3c7', fontSize: 16, marginBottom: 30 },
    startButton: { backgroundColor: '#27ae60', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 25 },

    table: { alignItems: 'center', marginBottom: 20 },
    turnIndicator: { color: '#f1c40f', fontSize: 20, fontWeight: 'bold', marginBottom: 15, textShadowColor: 'black', textShadowRadius: 5 },

    handContainer: { flexDirection: 'row', gap: 15 },
    card: { width: 90, height: 135, backgroundColor: 'white', borderRadius: 10, justifyContent: 'center', alignItems: 'center', elevation: 5 },
    cardSelected: { transform: [{ translateY: -25 }], borderColor: '#3498db', borderWidth: 3 },
    cardRank: { fontSize: 28, fontWeight: 'bold' },
    cardSuit: { fontSize: 36 },
    score: { color: 'white', fontSize: 20, marginTop: 15, fontWeight: 'bold', textShadowColor: 'black', textShadowRadius: 5 },

    controls: { flexDirection: 'row', gap: 20, width: '90%', marginBottom: 10 },
    buttonPrimary: { flex: 1, backgroundColor: '#f1c40f', padding: 15, borderRadius: 25, alignItems: 'center', shadowColor: '#f1c40f', shadowOpacity: 0.3, shadowRadius: 5 },
    buttonSecondary: { flex: 1, backgroundColor: '#34495e', padding: 15, borderRadius: 25, alignItems: 'center' },
    buttonText: { color: '#2c3e50', fontWeight: 'bold', fontSize: 16 },

    // Modal Styles
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
    modalBackground: { width: '85%', borderRadius: 20, overflow: 'hidden', borderWidth: 2, borderColor: '#f1c40f' },
    modalContent: { padding: 25, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' }, // Dark overlay on top of bg image
    modalTitle: { color: '#f1c40f', fontSize: 28, fontWeight: 'bold', marginBottom: 10, textTransform: 'uppercase', textShadowColor: 'black', textShadowRadius: 5 },
    winnerMessage: { color: 'white', fontSize: 22, textAlign: 'center', marginBottom: 20, fontWeight: 'bold' },
    scoreBoard: { width: '100%', marginBottom: 25, backgroundColor: 'rgba(0,0,0,0.4)', padding: 15, borderRadius: 10 },
    scoreRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
    scoreTextName: { color: 'white', fontSize: 18, fontWeight: 'bold' },
    scoreTextPoints: { color: '#f1c40f', fontSize: 18, fontWeight: 'bold' },
    modalButtons: { width: '100%', gap: 10 },
    modalButtonPrimary: { backgroundColor: '#f1c40f', padding: 15, borderRadius: 12, alignItems: 'center', width: '100%' },
    modalButtonSecondary: { backgroundColor: '#c0392b', padding: 15, borderRadius: 12, alignItems: 'center', width: '100%' },

    // Shuffling Styles
    shufflingContainer: { backgroundColor: 'rgba(0,0,0,0.9)', padding: 30, borderRadius: 20, alignItems: 'center' },
    shufflingText: { color: '#f1c40f', marginTop: 15, fontSize: 18, fontWeight: 'bold' },
});
