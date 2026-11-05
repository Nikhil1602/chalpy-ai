/* Auth pages always use the dark brand theme, whatever the dashboard theme is. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return <div className="dark min-h-screen bg-background text-foreground">{children}</div>;
}
