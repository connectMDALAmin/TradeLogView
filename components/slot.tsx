'use client';
import { createContext, ReactNode } from 'react';
/** Lets full-screen pages (backtesting) place the app's profile menu in their own toolbar. */
export const ProfileSlot = createContext<ReactNode>(null);
