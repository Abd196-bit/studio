'use client';

import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '../ui/skeleton';

export interface Room {
  id: string;
  name: string;
  members: string[];
}

interface RoomListProps {
  onSelectRoom: (room: Room) => void;
  activeRoomId?: string;
}

export default function RoomList({ onSelectRoom, activeRoomId }: RoomListProps) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const roomsRef = collection(db, 'rooms');
    const q = query(roomsRef, where('members', 'array-contains', user.uid));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedRooms: Room[] = [];
      snapshot.forEach((doc) => {
        const roomData = doc.data();
        const otherMemberUsername = roomData.memberUsernames.find((username: string) => username !== user.displayName);
        loadedRooms.push({
          id: doc.id,
          name: otherMemberUsername ? `# ${otherMemberUsername}` : `# ${roomData.name}`,
          members: roomData.members,
        });
      });
      setRooms(loadedRooms);
      setLoading(false);
      if (loadedRooms.length > 0 && !activeRoomId) {
        onSelectRoom(loadedRooms[0]);
      }
    });

    return () => unsubscribe();
  }, [user, activeRoomId, onSelectRoom]);

  return (
    <aside className="w-64 flex-shrink-0 border-r bg-background p-4 flex flex-col">
      <h2 className="text-lg font-semibold mb-4 text-primary">Chats</h2>
      
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : (
          <ul className="space-y-1">
            {rooms.map((room) => (
              <li key={room.id}>
                <Button
                  onClick={() => onSelectRoom(room)}
                  variant="ghost"
                  className={cn(
                    'w-full justify-start',
                    room.id === activeRoomId ? 'bg-accent text-accent-foreground' : ''
                  )}
                >
                  {room.name}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
