import type { Metadata } from 'next';
import './globals.css';
import './theme.css';
export const metadata: Metadata = { title: 'ClassPulse — Every class, in rhythm', description: 'Quick attendance and classroom notes, beautifully in sync.', manifest: '/manifest.webmanifest' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
