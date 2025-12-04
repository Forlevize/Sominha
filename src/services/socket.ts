import { io, Socket } from 'socket.io-client';

// Replace with your machine's IP if testing on a physical device
// Using the detected LAN IP for mobile testing
const SERVER_URL = 'http://192.168.0.4:3000';

class SocketService {
    public socket: Socket;

    constructor() {
        this.socket = io(SERVER_URL, {
            autoConnect: false,
        });
    }

    connect() {
        this.socket.connect();
    }

    disconnect() {
        this.socket.disconnect();
    }

    createRoom(nickname: string, gameType: string) {
        this.socket.emit('create_room', { nickname, gameType });
    }

    joinRoom(roomId: string, nickname: string) {
        this.socket.emit('join_room', { roomId, nickname });
    }
}

export const socketService = new SocketService();
