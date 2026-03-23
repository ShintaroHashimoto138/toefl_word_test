"use client";

import { createContext, useContext, useEffect, useState } from "react";

import { USER_STORAGE_KEY } from "@/lib/constants";

type UserContextValue = {
  userId: string | null;
  userName: string | null;
  setSelectedUser: (user: { id: string; name: string } | null) => void;
  ready: boolean;
};

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(USER_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as { id: string; name: string };
        setUserId(parsed.id);
        setUserName(parsed.name);
      } catch {
        window.localStorage.removeItem(USER_STORAGE_KEY);
      }
    }
    setReady(true);
  }, []);

  const setSelectedUser = (user: { id: string; name: string } | null) => {
    if (!user) {
      setUserId(null);
      setUserName(null);
      window.localStorage.removeItem(USER_STORAGE_KEY);
      return;
    }

    setUserId(user.id);
    setUserName(user.name);
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  };

  return (
    <UserContext.Provider value={{ userId, userName, setSelectedUser, ready }}>
      {children}
    </UserContext.Provider>
  );
}

export function useSelectedUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("UserProvider is missing.");
  }

  return context;
}
