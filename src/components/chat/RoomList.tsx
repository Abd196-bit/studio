'use client';

import React, { useEffect, useState } from 'react';
import { ref, onValue, push, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PlusCircle, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export interface Room {
  id: string;
  name: string;
}

interface RoomListProps {
  onSelectRoom: (room: Room) => void;
  activeRoomId?: string;
}

export default function RoomList({ onSelectRoom, activeRoomId }: RoomListProps) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [newRoomName, setNewRoomName] = useState('');
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const roomsRef = ref(db, 'rooms');
    const unsubscribe = onValue(roomsRef, (snapshot) => {
      const data = snapshot.val();
      const loadedRooms: Room[] = [];
      if (data) {
        for (const key in data) {
          loadedRooms.push({ id: key, name: data[key].name });
        }
      }
      setRooms(loadedRooms);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newRoomName.trim() === '') {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Room name cannot be empty.',
      });
      return;
    }
    setIsCreating(true);
    try {
      const newRoomRef = push(ref(db, 'rooms'));
      await set(newRoomRef, { name: newRoomName.trim() });
      setNewRoomName('');
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to create room',
        description: 'Please try again.',
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <aside className="w-64 flex-shrink-0 border-r bg-background p-4 flex flex-col">
      <h2 className="text-lg font-semibold mb-4 text-primary">Rooms</h2>
      
      <form onSubmit={handleCreateRoom} className="flex gap-2 mb-4">
        <Input
          placeholder="New room name..."
          value={newRoomName}
          onChange={(e) => setNewRoomName(e.target.value)}
          disabled={isCreating}
        />
        <Button type="submit" size="icon" variant="ghost" disabled={isCreating}>
            {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />}
        </Button>
      </form>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="space-y-2">
            <div className="h-8 w-full animate-pulse rounded-md bg-muted"></div>
            <div className="h-8 w-full animate-pulse rounded-md bg-muted"></div>
            <div className="h-8 w-full animate-pulse rounded-md bg-muted"></div>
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
                  # {room.name}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
