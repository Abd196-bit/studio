'use client';

import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';

const DuckIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <path d="M12 21a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2a3 3 0 0 1-3 3h-2Zm0-12c0-2.5 1-5 4-5s4 2.5 4 5c0 1.9-1.333 4-4 4s-4-2.1-4-4Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M7 14c-3 0-5-1.5-5-4s2-4 5-4c3 0 5 1.5 5 4s-2 4-5 4Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
)

export default function Header() {
  const { logout, user } = useAuth();

  return (
    <header className="flex items-center justify-between p-4 bg-background">
      <div className="flex items-center gap-2">
        <DuckIcon className="text-primary h-8 w-8" />
        <h1 className="text-xl font-bold text-primary">QuackChat</h1>
      </div>
      <div className='flex items-center gap-4'>
        {user && <span className='text-sm text-muted-foreground'>Hi, {user.displayName}</span>}
        <Button variant="ghost" size="icon" onClick={logout}>
          <LogOut className="h-5 w-5" />
          <span className="sr-only">Log out</span>
        </Button>
      </div>
    </header>
  );
}
