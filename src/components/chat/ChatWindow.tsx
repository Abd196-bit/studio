'use client';

import MessageList from './MessageList';
import MessageInput from './MessageInput';
import { type Room } from './RoomList';

interface ChatWindowProps {
  room: Room;
}

export default function ChatWindow({ room }: ChatWindowProps) {
  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b p-4">
        <h2 className="text-xl font-bold"># {room.name}</h2>
      </div>
      <MessageList roomId={room.id} />
      <MessageInput roomId={room.id} />
    </div>
  );
}
