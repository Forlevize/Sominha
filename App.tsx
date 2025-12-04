import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, SafeAreaView } from 'react-native';
import { useState } from 'react';
import { Lobby } from './src/screens/Lobby';
import GameScreen from './src/screens/GameScreen';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<'lobby' | 'game'>('lobby');
  const [roomId, setRoomId] = useState<string>('');
  const [isHost, setIsHost] = useState<boolean>(false);
  const [gameType, setGameType] = useState<string>('');
  const [isLocal, setIsLocal] = useState<boolean>(false);

  const handleJoinGame = (id: string, host: boolean, type: string, local: boolean) => {
    setRoomId(id);
    setIsHost(host);
    setGameType(type);
    setIsLocal(local);
    setCurrentScreen('game');
  };

  const handleLeaveGame = () => {
    setCurrentScreen('lobby');
    setRoomId('');
    setIsHost(false);
    setGameType('');
    setIsLocal(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {currentScreen === 'lobby' ? (
          <Lobby onJoinGame={handleJoinGame} />
        ) : (
          <GameScreen
            roomId={roomId}
            isHost={isHost}
            initialGameType={gameType}
            isLocal={isLocal}
            onLeave={handleLeaveGame}
          />
        )}
        <StatusBar style="light" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
