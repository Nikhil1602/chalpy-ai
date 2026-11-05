"use client";

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { signOut, useSession } from 'next-auth/react';
import axios from 'axios';
import { Eye, EyeOff, LoaderCircle, Moon, Sun, TriangleAlert } from 'lucide-react';
import SidebarContainer from '@/components/layout/SidebarContainer';
import { PageHeader } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useWorkspace } from '@/store/WorkspaceContext';
import { useStats, useToast } from '@/hooks';
import { apiError } from '@/hooks/useChatbot';
import { setTheme, useIsDark } from '@/components/layout/ThemeToggle';
import { cn } from '@/lib/utils';

type Account = {
    name: string | null;
    email: string;
    image: string | null;
    emailVerified: string | null;
    createdAt: string;
    hasPassword: boolean;
    providers: string[];
};

const PROVIDER_LABELS: Record<string, string> = { google: 'Google', github: 'GitHub' };

function SaveButton({ busy, disabled, children = 'Save' }: { busy: boolean; disabled?: boolean; children?: React.ReactNode }) {
    return (
        <Button type="submit" disabled={busy || disabled} className="bg-orange-500 text-white hover:bg-orange-600 cursor-pointer">
            {busy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            {children}
        </Button>
    );
}

export default function Settings() {

    const { showToast } = useToast();
    const queryClient = useQueryClient();
    const { update: updateSession } = useSession();
    const { currentWorkspace, setCurrentWorkspace } = useWorkspace();
    const { data: stats } = useStats();
    const isDark = useIsDark();

    const { data: account, isLoading } = useQuery({
        queryKey: ['account'],
        queryFn: async () => (await axios.get<Account>('/api/account')).data,
    });

    /* ---------- profile ---------- */
    // Only unsaved edits live in state; otherwise show the saved value.
    const [nameDraft, setNameDraft] = useState<string | null>(null);
    const name = nameDraft ?? account?.name ?? '';
    const setName = (v: string) => setNameDraft(v);
    const [savingName, setSavingName] = useState(false);

    const saveName = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return showToast('Name is required', 'error');
        setSavingName(true);
        try {
            const { data } = await axios.patch('/api/account', { name });
            queryClient.setQueryData(['account'], (prev: Account | undefined) => (prev ? { ...prev, name: data.name } : prev));
            await updateSession({ name: data.name });
            setNameDraft(null);
            showToast('Profile updated', 'success');
        } catch (err) {
            showToast(apiError(err, 'Could not update profile'), 'error');
        } finally {
            setSavingName(false);
        }
    };

    /* ---------- workspace ---------- */
    const [workspaceDraft, setWorkspaceDraft] = useState<string | null>(null);
    const workspaceName = workspaceDraft ?? currentWorkspace?.name ?? '';
    const setWorkspaceName = (v: string) => setWorkspaceDraft(v);
    const [savingWorkspace, setSavingWorkspace] = useState(false);

    const saveWorkspace = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!workspaceName.trim()) return showToast('Workspace name is required', 'error');
        setSavingWorkspace(true);
        try {
            const { data } = await axios.patch('/api/workspace', { name: workspaceName });
            setCurrentWorkspace(prev => (prev ? { ...prev, name: data.name } : prev));
            setWorkspaceDraft(null);
            showToast('Workspace renamed', 'success');
        } catch (err) {
            showToast(apiError(err, 'Could not rename workspace'), 'error');
        } finally {
            setSavingWorkspace(false);
        }
    };

    /* ---------- password ---------- */
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPasswords, setShowPasswords] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);

    const savePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword.length < 8) return showToast('New password must be at least 8 characters', 'error');
        if (newPassword !== confirmPassword) return showToast('New passwords do not match', 'error');
        setSavingPassword(true);
        try {
            const { data } = await axios.post('/api/account/password', { currentPassword, newPassword });
            showToast(data.message ?? 'Password updated', 'success');
            setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
            queryClient.setQueryData(['account'], (prev: Account | undefined) => (prev ? { ...prev, hasPassword: true } : prev));
        } catch (err) {
            showToast(apiError(err, 'Could not update password'), 'error');
        } finally {
            setSavingPassword(false);
        }
    };

    /* ---------- delete account ---------- */
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [confirmEmail, setConfirmEmail] = useState('');
    const [deleting, setDeleting] = useState(false);

    const deleteAccount = async () => {
        setDeleting(true);
        try {
            await axios.delete('/api/account', { data: { confirmEmail } });
            await signOut({ callbackUrl: '/' });
        } catch (err) {
            showToast(apiError(err, 'Could not delete account'), 'error');
            setDeleting(false);
        }
    };

    const memberSince = account ? new Date(account.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';

    return (
        <SidebarContainer>

            <PageHeader title="Settings" description="Manage your account and workspace" />

            <div className="mx-auto max-w-3xl space-y-6">

                {/* Profile */}
                <Card>
                    <CardHeader>
                        <CardTitle>Profile</CardTitle>
                        <CardDescription>{memberSince ? `Member since ${memberSince}` : 'Your account details'}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? <Skeleton className="h-24 w-full bg-muted" /> : (
                            <form onSubmit={saveName} className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="name">Full name</Label>
                                        <Input id="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="email">Email</Label>
                                        <Input id="email" value={account?.email ?? ''} readOnly disabled className="opacity-80" />
                                        <div className="flex flex-wrap gap-1.5">
                                            {account?.emailVerified && <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/40">Verified</Badge>}
                                            {account?.providers.map(p => <Badge key={p} variant="outline">{PROVIDER_LABELS[p] ?? p}</Badge>)}
                                            {account?.hasPassword && <Badge variant="outline">Email &amp; password</Badge>}
                                        </div>
                                    </div>
                                </div>
                                <SaveButton busy={savingName} disabled={name.trim() === (account?.name ?? '')} />
                            </form>
                        )}
                    </CardContent>
                </Card>

                {/* Workspace */}
                <Card>
                    <CardHeader>
                        <CardTitle>Workspace</CardTitle>
                        <CardDescription>Your chatbots, documents and guardrails live in this workspace.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={saveWorkspace} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                            <div className="flex-1 space-y-2">
                                <Label htmlFor="workspace-name">Workspace name</Label>
                                <Input id="workspace-name" value={workspaceName} maxLength={60} onChange={(e) => setWorkspaceName(e.target.value)} />
                            </div>
                            <SaveButton busy={savingWorkspace} disabled={!currentWorkspace || workspaceName.trim() === currentWorkspace.name} />
                        </form>
                    </CardContent>
                </Card>

                {/* Appearance */}
                <Card>
                    <CardHeader>
                        <CardTitle>Appearance</CardTitle>
                        <CardDescription>Choose how the dashboard looks on this device.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3 sm:max-w-sm">
                            {([['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([value, label, Icon]) => {
                                const selected = (value === 'dark') === isDark;
                                return (
                                    <button key={value} type="button" role="radio" aria-checked={selected} onClick={() => setTheme(value)}
                                        className={cn('flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors cursor-pointer',
                                            selected ? 'border-orange-500 bg-orange-500/10 text-orange-600 dark:text-orange-400' : 'border-border text-muted-foreground hover:bg-muted')}>
                                        <Icon className="h-4 w-4" /> {label}
                                    </button>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Password */}
                <Card>
                    <CardHeader>
                        <CardTitle>{account?.hasPassword === false ? 'Set a password' : 'Change password'}</CardTitle>
                        <CardDescription>
                            {account?.hasPassword === false
                                ? 'You signed up with a social account. Add a password to also sign in with your email.'
                                : 'Use at least 8 characters.'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={savePassword} className="space-y-4">
                            {account?.hasPassword !== false && (
                                <div className="space-y-2">
                                    <Label htmlFor="current-password">Current password</Label>
                                    <Input id="current-password" type={showPasswords ? 'text' : 'password'} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
                                </div>
                            )}
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="new-password">New password</Label>
                                    <Input id="new-password" type={showPasswords ? 'text' : 'password'} value={newPassword} minLength={8} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="confirm-password">Confirm new password</Label>
                                    <Input id="confirm-password" type={showPasswords ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <SaveButton busy={savingPassword} disabled={!newPassword}>{account?.hasPassword === false ? 'Set password' : 'Change password'}</SaveButton>
                                <Button type="button" variant="ghost" className="cursor-pointer text-muted-foreground" onClick={() => setShowPasswords(s => !s)}>
                                    {showPasswords ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
                                    {showPasswords ? 'Hide' : 'Show'} passwords
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Usage */}
                <Card>
                    <CardHeader>
                        <CardTitle>Usage</CardTitle>
                        <CardDescription>Chalpy AI is free to use. Each chatbot uses its own AI provider key, and document search runs locally at no cost.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                            {[
                                ['Chatbots', stats?.totals.chatbots],
                                ['Documents', stats?.totals.files],
                                ['Messages (7 days)', stats?.usage.messages],
                                ['Tokens (7 days)', stats?.usage.tokens],
                            ].map(([label, value]) => (
                                <div key={label as string} className="rounded-lg bg-muted p-3">
                                    <dt className="text-xs text-muted-foreground">{label}</dt>
                                    <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{value === undefined ? '…' : Number(value).toLocaleString()}</dd>
                                </div>
                            ))}
                        </dl>
                        <p className="mt-3 text-xs text-muted-foreground">Token counts are estimates (about 4 characters per token).</p>
                    </CardContent>
                </Card>

                {/* Danger zone */}
                <Card className="border-red-500/40">
                    <CardHeader>
                        <CardTitle className="text-red-600 dark:text-red-400">Delete account</CardTitle>
                        <CardDescription>Permanently deletes your account, workspace, chatbots, documents and usage history. Embedded chatbots stop working immediately. This cannot be undone.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button type="button" className="bg-red-600 text-white hover:bg-red-700 cursor-pointer" onClick={() => { setConfirmEmail(''); setDeleteOpen(true); }}>
                            Delete account
                        </Button>
                    </CardContent>
                </Card>

            </div>

            <Dialog open={deleteOpen} onOpenChange={(o) => !deleting && setDeleteOpen(o)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-foreground"><TriangleAlert className="h-5 w-5 text-red-500" /> Delete your account?</DialogTitle>
                        <DialogDescription>This removes everything permanently. Type <span className="font-medium text-foreground">{account?.email}</span> to confirm.</DialogDescription>
                    </DialogHeader>
                    <Input aria-label="Confirm your email" value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value)} placeholder={account?.email} autoComplete="off" />
                    <DialogFooter className="gap-2">
                        <Button type="button" disabled={deleting} className="bg-secondary text-secondary-foreground hover:bg-secondary/80 cursor-pointer" onClick={() => setDeleteOpen(false)}>Cancel</Button>
                        <Button type="button" disabled={deleting || confirmEmail.trim().toLowerCase() !== account?.email.toLowerCase()} className="bg-red-600 text-white hover:bg-red-700 cursor-pointer" onClick={deleteAccount}>
                            {deleting && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                            Delete forever
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </SidebarContainer>
    );
}
