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

      const publicRooms = allRooms.filter(r => !r.isDM);
      const dmRooms = allRooms.filter(r => r.isDM);

      const processedDmRooms = dmRooms.map(room => {
        const otherMemberUsername = room.memberUsernames?.find(username => username !== user.displayName) || 'User';
        return { ...room, name: otherMemberUsername };
      });
      
      setPublicRooms(publicRooms);
      setDmRooms(processedDmRooms);
      setLoading(false);
      
      if (!activeRoomId && allRooms.length > 0) {
        const firstRoom = processedDmRooms.length > 0 ? processedDmRooms[0] : publicRooms[0];
        if (firstRoom) {
            onSelectRoom(firstRoom);
        }
      } else if (!activeRoomId && allRooms.length > 0) {
        const roomToSelect = allRooms.find(r => r.id === activeRoomId) || allRooms[0];
        onSelectRoom(roomToSelect);
      }

    }, (error) => {
        console.error("Error fetching rooms: ", error);
        toast({variant: 'destructive', title: "Error loading rooms"});
        setLoading(false);
    });

    return () => unsubscribe();
  }, [user, onSelectRoom]);

  const handleCreateRoom = async () => {
    if (newRoomName.trim() === '' || !user || !user.displayName) return;
    setIsCreating(true);

    try {
      const newRoomData = {
        name: newRoomName,
        members: [user.uid],
        memberUsernames: [user.displayName],
        createdAt: serverTimestamp(),
        isDM: false,
      };
      const newRoomRef = await addDoc(collection(db, 'rooms'), newRoomData);
      
      setNewRoomName('');
      setIsDialogOpen(false);
      onSelectRoom({ id: newRoomRef.id, ...newRoomData });
      toast({ title: 'Room created!' });
    } catch (error) {
      console.error("Error creating room: ", error);
      toast({ variant: 'destructive', title: 'Error creating room' });
    } finally {
      setIsCreating(false);
    }
  };
  
  const handleJoinAndSelectRoom = async (room: Room) => {
    if (!user || !user.displayName) return;
    
    // Always select the room first for immediate UI feedback
    onSelectRoom(room);

    // If user is not a member, join the room
    if (!room.members.includes(user.uid)) {
        try {
            const roomRef = doc(db, 'rooms', room.id);
            await updateDoc(roomRef, {
                members: arrayUnion(user.uid),
                memberUsernames: arrayUnion(user.displayName)
            });
            toast({ title: `Joined #${room.name}`});
        } catch (error) {
            console.error("Error joining room:", error);
            toast({ variant: 'destructive', title: 'Error joining room' });
        }
    }
  };

  const RoomButton = ({ room, isDM }: { room: Room, isDM: boolean}) => (
    <Button
      onClick={() => isDM ? onSelectRoom(room) : handleJoinAndSelectRoom(room)}
      variant="ghost"
      className={cn(
        'w-full justify-start text-left h-auto py-2 px-2',
        room.id === activeRoomId ? 'bg-accent text-accent-foreground' : ''
      )}
    >
      {isDM ? <span className='mr-2'>@</span> : <MessageSquare className="mr-2 h-4 w-4 flex-shrink-0" />}
      <span className="truncate">{room.name}</span>
    </Button>
  );

  return (
    <aside className="w-64 flex-shrink-0 bg-background p-2 flex flex-col border-r">
      <div className="flex items-center justify-between p-2">
        <h2 className="text-lg font-semibold text-primary">Chats</h2>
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
              <Button onClick={handleCreateRoom} disabled={isCreating || !newRoomName.trim()}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      
      <div className="flex-1 overflow-y-auto space-y-2">
        {loading ? (
          <div className="space-y-2 p-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : (
          <>
            {dmRooms.length > 0 && (
                <div>
                    <p className="text-xs text-muted-foreground px-2 pt-2 mb-1 font-semibold uppercase">Direct Messages</p>
                    <ul className="space-y-1 p-2">
                        {dmRooms.map((room) => (
                            <li key={room.id}><RoomButton room={room} isDM={true} /></li>
                        ))}
                    </ul>
                </div>
            )}
            {publicRooms.length > 0 && (
                <div>
                    <p className="text-xs text-muted-foreground px-2 pt-2 mb-1 font-semibold uppercase">Public Rooms</p>
                    <ul className="space-y-1 p-2">
                    {publicRooms.map((room) => (
                        <li key={room.id}><RoomButton room={room} isDM={false} /></li>
                    ))}
                    </ul>
                </div>
            )}
            {dmRooms.length === 0 && publicRooms.length === 0 && (
                <p className="text-sm text-muted-foreground text-center p-4">No chats yet. Create a room or start a chat with a user!</p>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
