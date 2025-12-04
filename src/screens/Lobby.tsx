import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ImageBackground, Image, Platform } from 'react-native';
import { socketService } from '../services/socket';
import { Ionicons } from '@expo/vector-icons';

interface LobbyProps {
    onJoinGame: (roomId: string, isHost: boolean, gameType: string, isLocal: boolean) => void;
}

export const Lobby: React.FC<LobbyProps> = ({ onJoinGame }) => {
    const [nickname, setNickname] = useState('');
    const [roomId, setRoomId] = useState('');
    const [selectedMode, setSelectedMode] = useState<'sominha_high' | 'sominha_low'>('sominha_high');

    useEffect(() => {
        socketService.connect();

        socketService.socket.on('room_created', ({ roomId }) => {
            onJoinGame(roomId, true, selectedMode, false);
        });

        socketService.socket.on('player_joined', ({ players, gameType }) => {
            // Handled in GameScreen
        });

        socketService.socket.on('error', ({ message }) => {
            Alert.alert('Erro', message);
        });

        return () => {
            socketService.socket.off('room_created');
            socketService.socket.off('player_joined');
            socketService.socket.off('error');
        };
    }, [selectedMode]);

    const handleCreate = () => {
        if (!nickname) return Alert.alert('Erro', 'Por favor, digite seu apelido');
        socketService.createRoom(nickname, selectedMode);
    };

    const handleJoin = () => {
        if (!nickname) return Alert.alert('Erro', 'Por favor, digite seu apelido');
        if (!roomId) return Alert.alert('Erro', 'Por favor, digite o código da sala');
        socketService.joinRoom(roomId, nickname);
        onJoinGame(roomId, false, 'unknown', false);
    };

    const handleLocalGame = () => {
        if (!nickname) return Alert.alert('Erro', 'Por favor, digite seu apelido');
        onJoinGame('LOCAL', true, selectedMode, true);
    };

    return (
        <ImageBackground source={require('../../assets/background.png')} style={styles.background} resizeMode="cover">
            <View style={styles.overlay}>
                <View style={styles.container}>

                    {/* Logo Image - Now using the transparent one */}
                    <Image
                        source={require('../../assets/logo.png')}
                        style={styles.logo}
                        resizeMode="contain"
                    />

                    <View style={styles.card}>
                        <View style={styles.inputContainer}>
                            <Text style={styles.label}>Seu Apelido</Text>
                            <TextInput
                                style={styles.input}
                                value={nickname}
                                onChangeText={setNickname}
                                placeholder="Digite seu nome"
                                placeholderTextColor="#bdc3c7"
                            />
                        </View>

                        <View style={styles.modeContainer}>
                            <Text style={styles.label}>Modo de Jogo</Text>
                            <View style={styles.modeButtons}>
                                <TouchableOpacity
                                    style={[styles.modeButton, selectedMode === 'sominha_high' && styles.modeButtonActive]}
                                    onPress={() => setSelectedMode('sominha_high')}
                                >
                                    <View style={styles.modeContent}>
                                        <Text style={[styles.modeText, selectedMode === 'sominha_high' && styles.modeTextActive]}>High</Text>
                                        <Ionicons name="arrow-up-circle" size={24} color={selectedMode === 'sominha_high' ? '#2c3e50' : '#f1c40f'} />
                                    </View>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.modeButton, selectedMode === 'sominha_low' && styles.modeButtonActive]}
                                    onPress={() => setSelectedMode('sominha_low')}
                                >
                                    <View style={styles.modeContent}>
                                        <Text style={[styles.modeText, selectedMode === 'sominha_low' && styles.modeTextActive]}>Low</Text>
                                        <Ionicons name="arrow-down-circle" size={24} color={selectedMode === 'sominha_low' ? '#2c3e50' : '#f1c40f'} />
                                    </View>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <TouchableOpacity style={styles.buttonCpu} onPress={handleLocalGame}>
                            <Text style={styles.buttonText}>Jogar vs CPU (Offline)</Text>
                        </TouchableOpacity>

                        <View style={styles.divider}>
                            <Text style={styles.dividerText}>ONLINE</Text>
                        </View>

                        <TouchableOpacity style={styles.buttonPrimary} onPress={handleCreate}>
                            <Text style={styles.buttonText}>Criar Sala</Text>
                        </TouchableOpacity>

                        <View style={styles.joinContainer}>
                            <TextInput
                                style={[styles.input, styles.joinInput]}
                                value={roomId}
                                onChangeText={setRoomId}
                                placeholder="Código da Sala"
                                placeholderTextColor="#bdc3c7"
                                autoCapitalize="characters"
                            />
                            <TouchableOpacity style={styles.buttonSecondary} onPress={handleJoin}>
                                <Text style={styles.buttonText}>Entrar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </View>
        </ImageBackground>
    );
};

const styles = StyleSheet.create({
    background: {
        flex: 1,
        width: '100%',
    },
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    container: {
        width: '90%',
        maxWidth: 400,
        alignItems: 'center',
    },
    logo: {
        width: 300,
        height: 150,
        marginBottom: 20,
    },
    card: {
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 20,
        padding: 20,
        width: '100%',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
    },
    inputContainer: {
        width: '100%',
        marginBottom: 15,
    },
    label: {
        color: '#ecf0f1',
        marginBottom: 8,
        marginLeft: 5,
        fontWeight: '600',
        fontSize: 14,
        textTransform: 'uppercase',
    },
    input: {
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        color: 'white',
        padding: 15,
        borderRadius: 12,
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    modeContainer: {
        width: '100%',
        marginBottom: 20,
    },
    modeButtons: {
        flexDirection: 'row',
        gap: 10,
    },
    modeButton: {
        flex: 1,
        padding: 15,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    modeButtonActive: {
        backgroundColor: '#f1c40f',
        borderColor: '#f1c40f',
    },
    modeContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    modeText: {
        color: '#bdc3c7',
        fontWeight: 'bold',
    },
    modeTextActive: {
        color: '#2c3e50',
    },
    buttonCpu: {
        backgroundColor: '#8e44ad',
        paddingVertical: 15,
        borderRadius: 12,
        width: '100%',
        alignItems: 'center',
        marginBottom: 15,
        shadowColor: "#8e44ad",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
    },
    buttonPrimary: {
        backgroundColor: '#f1c40f',
        paddingVertical: 15,
        borderRadius: 12,
        width: '100%',
        alignItems: 'center',
        marginBottom: 15,
        shadowColor: "#f1c40f",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
    },
    buttonSecondary: {
        backgroundColor: '#3498db',
        paddingVertical: 15,
        paddingHorizontal: 20,
        borderRadius: 12,
        alignItems: 'center',
        flex: 0.4,
    },
    buttonText: {
        color: '#2c3e50',
        fontSize: 16,
        fontWeight: 'bold',
    },
    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 15,
        width: '100%',
        justifyContent: 'center',
    },
    dividerText: {
        color: 'rgba(255,255,255,0.5)',
        fontWeight: 'bold',
        fontSize: 12,
        letterSpacing: 1,
    },
    joinContainer: {
        flexDirection: 'row',
        gap: 10,
    },
    joinInput: {
        flex: 0.6,
    },
});
