'use client';

import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, addDoc, serverTimestamp, doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '../ui/skeleton';
import { PlusCircle, MessageSquare } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '../ui/input';
import { useToast } from '@/hooks/use-toast';

export interface Room {
  id: string;
  name: string;
  members: string[];
  isDM: boolean;
  memberUsernames?: string[];
}

interface RoomListProps {
  onSelectRoom: (room: Room) => void;
  activeRoomId?: string;
}

export default function RoomList({ onSelectRoom, activeRoomId }: RoomListProps) {
  const [publicRooms, setPublicRooms] = useState<Room[]>([]);
  const [dmRooms, setDmRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [newRoomName, setNewRoomName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const roomsRef = collection(db, 'rooms');
    const q = query(roomsRef, where('members', 'array-contains', user.uid));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allRooms: Room[] = [];
      snapshot.forEach((doc) => {
        allRooms.push({
          id: doc.id,
          ...(doc.data() as Omit<Room, 'id'>),
        });
      });

      setPublicRooms(allRooms.filter(r => !r.isDM));
      
      const newDmRooms = allRooms
        .filter(r => r.isDM)
        .map(room => {
            const otherMemberUsername = room.memberUsernames?.find((username: string) => username !== user.displayName) || 'User';
            return { ...room, name: otherMemberUsername };
        });
      setDmRooms(newDmRooms);
      
      setLoading(false);
      
      if (!activeRoomId && allRooms.length > 0) {
        const firstRoom = newDmRooms.length > 0 ? newDmRooms[0] : publicRooms[0];
        if (firstRoom) {
            onSelectRoom(firstRoom);
        }
      }
    });

    return () => unsubscribe();
  }, [user, onSelectRoom, activeRoomId]);

  const handleCreateRoom = async () => {
    if (newRoomName.trim() === '' || !user) return;
    setIsCreating(true);

    try {
      const newRoom = await addDoc(collection(db, 'rooms'), {
        name: newRoomName,
        members: [user.uid],
        createdAt: serverTimestamp(),
        isDM: false,
        memberUsernames: [user.displayName],
      });
      setNewRoomName('');
      setIsDialogOpen(false);
      onSelectRoom({ id: newRoom.id, name: newRoomName, members: [user.uid], isDM: false, memberUsernames: [user.displayName] });
      toast({ title: 'Room created!' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error creating room' });
    } finally {
      setIsCreating(false);
    }
  };
  
  const handleJoinRoom = async (room: Room) => {
    if (!user) return;
    
    onSelectRoom(room);
    if (room.members.includes(user.uid)) {
        return;
    }

    try {
        const roomRef = doc(db, 'rooms', room.id);
        await updateDoc(roomRef, {
            members: arrayUnion(user.uid),
            memberUsernames: arrayUnion(user.displayName)
        });
    } catch (error) {
        console.error("Error joining room:", error);
        toast({ variant: 'destructive', title: 'Error joining room' });
    }
  };


  return (
    <aside className="w-64 flex-shrink-0 bg-background p-4 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold text-primary">Rooms</h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon">
              <PlusCircle className="h-5 w-5" />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a new room</DialogTitle>
              <DialogDescription>
                Enter a name for your new public chat room.
              </DialogDescription>
            </DialogHeader>
            <Input 
              placeholder="e.g. #gaming" 
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateRoom()}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateRoom} disabled={isCreating}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground px-2 pt-2">Public Rooms</p>
            <ul className="space-y-1 p-2">
              {publicRooms.map((room) => (
                <li key={room.id}>
                  <Button
                    onClick={() => handleJoinRoom(room)}
                    variant="ghost"
                    className={cn(
                      'w-full justify-start',
                      room.id === activeRoomId ? 'bg-accent text-accent-foreground' : ''
                    )}
                  >
                    <MessageSquare className="mr-2 h-4 w-4" />
                    {room.name}
                  </Button>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground px-2 pt-2">Direct Messages</p>
            <ul className="space-y-1 p-2">
              {dmRooms.map((room) => (
                <li key={room.id}>
                  <Button
                    onClick={() => onSelectRoom(room)}
                    variant="ghost"
                    className={cn(
                      'w-full justify-start',
                      room.id === activeRoomId ? 'bg-accent text-accent-foreground' : ''
                    )}
                  >
                    <span className='mr-2'>@</span>
                    {room.name}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
