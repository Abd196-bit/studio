'use client';

import React, { useState } from 'react';
import { ref, push, set, serverTimestamp } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SendHorizonal, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface MessageInputProps {
  roomId: string;
}

export default function MessageInput({ roomId }: MessageInputProps) {
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() === '' || !user) return;
    setIsSending(true);

    try {
      const messagesRef = ref(db, `messages/${roomId}`);
      const newMessageRef = push(messagesRef);
      await set(newMessageRef, {
        text: message.trim(),
        timestamp: serverTimestamp(),
        userId: user.uid,
        username: user.displayName,
      });
      setMessage('');
    } catch (error) {
        toast({
            variant: 'destructive',
            title: 'Failed to send message',
            description: 'Please try again.'
        });
    } finally {
        setIsSending(false);
    }
  };

  return (
    <form onSubmit={handleSendMessage} className="border-t p-4 bg-background">
      <div className="flex items-center gap-2">
        <Input
          placeholder="Type your message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={isSending}
          autoComplete="off"
        />
        <Button type="submit" size="icon" disabled={isSending || message.trim() === ''}>
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <SendHorizonal className="h-4 w-4" />
          )}
          <span className="sr-only">Send</span>
        </Button>
      </div>
    </form>
  );
}
