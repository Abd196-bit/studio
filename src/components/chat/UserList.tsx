'use client';

import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, addDoc, where, query, getDocs, doc, updateDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '../ui/skeleton';
import { UserPlus, MessageSquarePlus, CheckCircle } from 'lucide-react';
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
    }, (error) => {
        console.error("Error loading users: ", error);
        toast({ variant: "destructive", title: "Could not load users." });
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
  }, [user, toast]);

  const handleInvite = async (targetUser: User) => {
    if (!user || !user.displayName) return;
    
    // Check if a DM room already exists
    const roomsRef = collection(db, 'rooms');
    const roomQuery = query(roomsRef, 
      where('isDM', '==', true),
      where('members', 'array-contains', user.uid)
    );
    
    const roomSnapshot = await getDocs(roomQuery);
    const existingRoomDoc = roomSnapshot.docs.find(doc => doc.data().members.includes(targetUser.id));

    if(existingRoomDoc) {
        const existingRoom = { id: existingRoomDoc.id, ...existingRoomDoc.data() } as Room;
        onSelectRoom(existingRoom);
        toast({ title: "Chat already exists.", description: "Opening your existing chat."});
        return;
    }

    // Check if an invite already exists either way
    const invitesRef = collection(db, 'invites');
    const inviteQuery = query(invitesRef, 
        where('members', 'array-contains-any', [user.uid, targetUser.id])
    );
    const inviteSnapshot = await getDocs(inviteQuery);
    
    const specificInvite = inviteSnapshot.docs.find(doc => {
        const members = doc.data().members;
        return members.includes(user.uid) && members.includes(targetUser.id);
    });

    if(specificInvite) {
        toast({ title: "Invite already sent.", description: "An invite is already pending with this user." });
        return;
    }

    try {
      await addDoc(collection(db, 'invites'), {
        from: user.uid,
        fromUsername: user.displayName,
        to: targetUser.id,
        toUsername: targetUser.username,
        members: [user.uid, targetUser.id], // For easier querying
        status: 'pending',
        createdAt: serverTimestamp()
      });
      toast({
        title: 'Invite Sent',
        description: `Your invite to ${targetUser.username} has been sent.`,
      });
    } catch (error) {
      console.error("Error sending invite: ", error);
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
        const newRoomData = {
            name: `DM between ${invite.fromUsername} and ${user.displayName}`,
            members: [invite.from, invite.to],
            memberUsernames: [invite.fromUsername, user.displayName],
            createdAt: serverTimestamp(),
            isDM: true,
        };
        const newRoomRef = await addDoc(collection(db, 'rooms'), newRoomData);

        await updateDoc(doc(db, 'invites', invite.id), {
            status: 'accepted'
        });
        
        onSelectRoom({ id: newRoomRef.id, ...newRoomData });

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
    <aside className="w-64 flex-shrink-0 bg-background p-2 flex flex-col border-l">
      <h2 className="text-lg font-semibold mb-2 text-primary p-2">Users</h2>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
           <div className="space-y-2 p-2">
             <Skeleton className="h-10 w-full" />
             <Skeleton className="h-10 w-full" />
             <Skeleton className="h-10 w-full" />
           </div>
        ) : (
          <ul className="space-y-1 p-2">
            {users.length > 0 ? users.map((targetUser) => {
                const receivedInvite = getInviteForUser(targetUser);
                return (
              <li key={targetUser.id} className='flex items-center group/user-item'>
                <span className='flex-1 text-sm truncate'>{targetUser.username}</span>
                {receivedInvite ? (
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" title={`Accept invite from ${receivedInvite.fromUsername}`}>
                                <CheckCircle className="h-5 w-5 text-green-500" />
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                            <AlertDialogTitle>Accept chat invite from {receivedInvite.fromUsername}?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This will create a private chat between you and {receivedInvite.fromUsername}.
                            </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleAcceptInvite(receivedInvite)}>Accept</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                ) : (
                    <Button variant="ghost" size="icon" onClick={() => handleInvite(targetUser)} title={`Invite ${targetUser.username} to chat`}>
                        <MessageSquarePlus className="h-5 w-5" />
                    </Button>
                )}
              </li>
            )}) : (
                <p className='text-sm text-center text-muted-foreground p-4'>No other users found.</p>
            )}
          </ul>
        )}
      </div>
    </aside>
  );
}
