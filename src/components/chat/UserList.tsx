'use client';

import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, addDoc, where, query, getDocs, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '../ui/skeleton';
import { PlusCircle, CheckCircle } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../ui/alert-dialog';
import type { Room } from './RoomList';

interface User {
  id: string;
  username: string;
  email?: string;
}

interface Invite {
  id: string;
  from: string;
  fromUsername: string;
  to: string;
  status: 'pending' | 'accepted';
}

interface UserListProps {
    onSelectRoom: (room: Room) => void;
}

export default function UserList({ onSelectRoom }: UserListProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const usersRef = collection(db, 'users');
    const unsubscribeUsers = onSnapshot(usersRef, (snapshot) => {
      const loadedUsers: User[] = [];
      snapshot.forEach((doc) => {
        if (doc.id !== user.uid) {
          const data = doc.data();
          loadedUsers.push({ id: doc.id, username: data.username, email: data.email });
        }
      });
      setUsers(loadedUsers);
      setLoading(false);
    });

    const invitesQuery = query(collection(db, 'invites'), where('to', '==', user.uid), where('status', '==', 'pending'));
    const unsubscribeInvites = onSnapshot(invitesQuery, (snapshot) => {
        const loadedInvites: Invite[] = [];
        snapshot.forEach((doc) => {
            loadedInvites.push({ id: doc.id, ...doc.data() } as Invite);
        });
        setInvites(loadedInvites);
    });


    return () => {
        unsubscribeUsers();
        unsubscribeInvites();
    };
  }, [user]);

  const handleInvite = async (targetUser: User) => {
    if (!user || !user.displayName) return;
    
    // Check if a DM room already exists
    const roomsRef = collection(db, 'rooms');
    const roomQuery = query(roomsRef, 
      where('isDM', '==', true),
      where('members', 'array-contains', user.uid)
    );
    
    const roomSnapshot = await getDocs(roomQuery);
    const existingRoom = roomSnapshot.docs.find(doc => doc.data().members.includes(targetUser.id));

    if(existingRoom) {
        onSelectRoom({ id: existingRoom.id, ...existingRoom.data() } as Room);
        toast({ title: "Chat already exists.", description: "Opening your existing chat."});
        return;
    }

    // Check if an invite already exists
    const invitesRef = collection(db, 'invites');
    const inviteQuery = query(invitesRef, 
        where('from', 'in', [user.uid, targetUser.id]),
        where('to', 'in', [user.uid, targetUser.id])
    );
    const inviteSnapshot = await getDocs(inviteQuery);

    if(!inviteSnapshot.empty) {
        toast({ title: "Invite already sent.", description: "An invite is already pending with this user." });
        return;
    }

    try {
      await addDoc(collection(db, 'invites'), {
        from: user.uid,
        fromUsername: user.displayName,
        to: targetUser.id,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      toast({
        title: 'Invite Sent',
        description: `Your invite to ${targetUser.username} has been sent.`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to send invite',
        description: 'Please try again.',
      });
    }
  };
  
  const handleAcceptInvite = async (invite: Invite) => {
    if (!user || !user.displayName) return;
    try {
        const newRoomRef = await addDoc(collection(db, 'rooms'), {
            name: `DM between ${invite.fromUsername} and ${user.displayName}`,
            members: [invite.from, invite.to],
            memberUsernames: [invite.fromUsername, user.displayName],
            createdAt: serverTimestamp(),
            isDM: true,
        });

        await updateDoc(doc(db, 'invites', invite.id), {
            status: 'accepted'
        });
        
        const newRoomData = {
            id: newRoomRef.id,
            name: invite.fromUsername,
            members: [invite.from, invite.to],
            isDM: true,
            memberUsernames: [invite.fromUsername, user.displayName]
        };
        onSelectRoom(newRoomData as Room);

        toast({
            title: 'Invite Accepted!',
            description: `You can now chat with ${invite.fromUsername}.`
        });

    } catch (error) {
        console.error("Error accepting invite:", error)
        toast({
            variant: 'destructive',
            title: 'Failed to accept invite',
        });
    }
  }

  const getInviteForUser = (targetUser: User) => {
    if (!user) return null;
    return invites.find(inv => inv.from === targetUser.id && inv.to === user.uid);
  }

  return (
    <aside className="w-64 flex-shrink-0 bg-background p-4 flex flex-col">
      <h2 className="text-lg font-semibold mb-4 text-primary">Users & Invites</h2>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
           <div className="space-y-2">
             <Skeleton className="h-8 w-full" />
             <Skeleton className="h-8 w-full" />
           </div>
        ) : (
          <ul className="space-y-1">
            {users.map((targetUser) => {
                const receivedInvite = getInviteForUser(targetUser);
                return (
              <li key={targetUser.id} className='flex items-center'>
                <span className='flex-1 text-sm'>{targetUser.username}</span>
                {receivedInvite ? (
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" title="Accept Invite"><CheckCircle className="h-4 w-4 text-green-500" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                            <AlertDialogTitle>Accept chat invite from {receivedInvite.fromUsername}?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This will create a private chat room between you and {receivedInvite.fromUsername}.
                            </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleAcceptInvite(receivedInvite)}>Accept</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                ) : (
                    <Button variant="ghost" size="icon" onClick={() => handleInvite(targetUser)} title="Send Invite">
                        <PlusCircle className="h-4 w-4" />
                    </Button>
                )}
              </li>
            )})}
          </ul>
        )}
      </div>
    </aside>
  );
}
