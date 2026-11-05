"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { FontFamily, ChatbotPosition, LauncherIcon, ThemeCustomizerProps } from '@/types';
import { ChatPreview } from '@/components/chatbot/ChatPreview';
import { Upload, MousePointerClick, MessageSquare, Bot, Sparkles, Headphones, HelpCircle, X } from 'lucide-react';
import { defaultLauncher, fonts, gradientPresets, positions } from '@/lib/constants';
import { useToast } from '@/hooks';

// Logos are stored inline as data URLs; the API rejects anything over ~300KB.
const MAX_LOGO_BYTES = 250 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];

const launcherIcons: { value: LauncherIcon; label: string; icon: React.ReactNode }[] = [
    { value: 'message', label: 'Message', icon: <MessageSquare className="w-4 h-4" /> },
    { value: 'bot', label: 'Bot', icon: <Bot className="w-4 h-4" /> },
    { value: 'sparkles', label: 'Sparkles', icon: <Sparkles className="w-4 h-4" /> },
    { value: 'headphones', label: 'Support', icon: <Headphones className="w-4 h-4" /> },
    { value: 'help', label: 'Help', icon: <HelpCircle className="w-4 h-4" /> },
];

export function ThemeCustomizer({ theme, onChange, botName }: ThemeCustomizerProps) {

    const { showToast } = useToast();
    const launcher = theme.launcher || defaultLauncher;
    // Derived from the theme (not copied into state) so they stay correct when a saved bot loads.
    const logoPreview = theme.logoUrl || '';
    const launcherLogoPreview = launcher.logoUrl || '';
    const isNoGradient = theme.gradient === 'none';

    const readLogo = (e: React.ChangeEvent<HTMLInputElement>, apply: (url: string) => void) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (!LOGO_TYPES.includes(file.type)) {
            showToast('Please choose a PNG, JPG, GIF, WebP or SVG image', 'error');
            return;
        }
        if (file.size > MAX_LOGO_BYTES) {
            showToast('Logo must be smaller than 250KB', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onloadend = () => apply(reader.result as string);
        reader.readAsDataURL(file);
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) =>
        readLogo(e, (url) => onChange({ ...theme, logoUrl: url }));

    const handleLauncherLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) =>
        readLogo(e, (url) => onChange({ ...theme, launcher: { ...launcher, logoUrl: url } }));

    const setGradientPreset = (from: string, to: string) => {
        onChange({
            ...theme,
            gradient: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
            gradientFrom: from,
            gradientTo: to,
        });
    };

    const setNoGradient = () => {
        onChange({ ...theme, gradient: 'none', gradientFrom: '', gradientTo: '' });
    };

    const updateCustomGradient = (from: string, to: string) => {
        onChange({
            ...theme,
            gradient: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
            gradientFrom: from,
            gradientTo: to,
        });
    };

    return (
        <div className="grid gap-6 xl:grid-cols-2">
            {/* Controls */}
            <div className="space-y-4">
                {/* Colors & Gradient */}
                <Card>

                    <CardHeader>
                        <CardTitle className="text-base">
                            Colors & Gradient
                        </CardTitle>
                        <CardDescription className="text-muted-foreground">Customize the colors and header gradient of your chatbot</CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs">Background</Label>
                                <div className="flex items-center gap-2">
                                    <input type="color" aria-label="Background colour" value={theme.backgroundColor} onChange={(e) => onChange({ ...theme, backgroundColor: e.target.value })} className="w-10 h-10 outline-none border-none cursor-pointer shrink-0" />
                                    <Input aria-label="Background colour (hex)" value={theme.backgroundColor} onChange={(e) => onChange({ ...theme, backgroundColor: e.target.value })} className="font-mono text-muted-foreground text-xs h-8" />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs">Text Color</Label>
                                <div className="flex items-center gap-2">
                                    <input type="color" aria-label="Text colour" value={theme.textColor} onChange={(e) => onChange({ ...theme, textColor: e.target.value })} className="w-10 h-10 outline-none border-none cursor-pointer shrink-0" />
                                    <Input aria-label="Text colour (hex)" value={theme.textColor} onChange={(e) => onChange({ ...theme, textColor: e.target.value })} className="font-mono text-muted-foreground text-xs h-8" />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs">Accent / Header</Label>
                                <div className="flex items-center gap-2">
                                    <input type="color" aria-label="Accent and header colour" value={theme.headerColor} onChange={(e) => onChange({ ...theme, headerColor: e.target.value, accentColor: e.target.value })} className="w-10 h-10 outline-none border-none cursor-pointer shrink-0" />
                                    <Input aria-label="Accent and header colour (hex)" value={theme.headerColor} onChange={(e) => onChange({ ...theme, headerColor: e.target.value, accentColor: e.target.value })} className="font-mono text-muted-foreground text-xs h-8" />
                                </div>
                            </div>
                        </div>

                        {/* Gradient selection */}
                        <div className="space-y-2">
                            <Label className="text-xs">Header Gradient</Label>
                            <div className="flex flex-wrap gap-2">
                                {/* No gradient */}
                                <button onClick={setNoGradient} className={`w-9 h-9 cursor-pointer bg-transparent rounded-lg border-2 transition-all flex items-center justify-center text-xs font-medium ${isNoGradient ? 'border-white scale-110' : 'border'}`} title="No gradient (solid color)">
                                    <X className="w-3.5 h-3.5 text-foreground/80" />
                                </button>
                                {/* Presets */}
                                {gradientPresets.map((g, i) => (
                                    <button key={i} onClick={() => setGradientPreset(g.from, g.to)} className={`w-9 h-9 cursor-pointer rounded-lg border-2 transition-all ${!isNoGradient && theme.gradientFrom === g.from && theme.gradientTo === g.to ? 'border-white scale-110 shadow-lg' : 'border-border hover:border-white/50'}`} style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }} title={`Gradient ${i + 1}`} />
                                ))}
                            </div>
                            {/* Custom gradient builder */}
                            {!isNoGradient && (
                                <div className="flex items-center gap-2 pt-1">
                                    <Label className="text-xs shrink-0">Custom:</Label>
                                    <input type="color" aria-label="Gradient start colour" value={theme.gradientFrom || '#667eea'} onChange={(e) => updateCustomGradient(e.target.value, theme.gradientTo || '#764ba2')} className="w-8 h-8 rounded cursor-pointer" />
                                    <span className="text-xs text-muted-foreground">→</span>
                                    <input type="color" aria-label="Gradient end colour" value={theme.gradientTo || '#764ba2'} onChange={(e) => updateCustomGradient(theme.gradientFrom || '#667eea', e.target.value)} className="w-8 h-8 rounded cursor-pointer" />
                                    <div className="flex-1 h-7 rounded-sm" style={{ background: theme.gradient }} />
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Typography & Shape */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Typography & Shape</CardTitle>
                        <CardDescription className="text-muted-foreground">Customize the font and border radius of your chatbot</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label>Font Family</Label>
                                <Select value={theme.fontFamily} onValueChange={(v: FontFamily) => onChange({ ...theme, fontFamily: v })}>
                                    <SelectTrigger aria-label="Font family" className="h-9 w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {fonts.map((f) => (
                                            <SelectItem key={f.value} value={f.value}>
                                                <span style={{ fontFamily: f.value }}>{f.label}</span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Border Radius: <span className='text-orange-600'>{theme.borderRadius}px</span></Label>
                                <div className='h-9 flex'>
                                    <Slider aria-label="Border radius" value={[theme.borderRadius]} onValueChange={([v]: number[]) => onChange({ ...theme, borderRadius: v })} min={0} max={32} step={2} />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Logo & Position */}
                <Card>
                    <CardHeader >
                        <CardTitle className="text-base">Logo & Position</CardTitle>
                        <CardDescription className="text-muted-foreground">Upload a custom logo and choose where your chatbot appears on the screen</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 w-full flex gap-5">
                        <div className="space-y-2 w-full">
                            <Label>Chat Header Logo</Label>
                            <div className="flex items-center gap-3 flex-wrap">
                                {logoPreview && (
                                    // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL
                                    <img src={logoPreview} alt="Logo" className="w-9 h-9 rounded-lg object-contain border border-border" />
                                )}
                                <label className="cursor-pointer">
                                    <input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml" onChange={handleLogoUpload} className="hidden" />
                                    <Button className='bg-muted text-muted-foreground' size="sm" asChild>
                                        <span><Upload className="w-3.5 h-3.5 mr-1" /> Upload</span>
                                    </Button>
                                </label>
                                {logoPreview && (
                                    <Button className='hover:text-red-500 text-red-600 dark:text-red-300 cursor-pointer hover:underline' size="sm" onClick={() => onChange({ ...theme, logoUrl: '' })}>
                                        Remove
                                    </Button>
                                )}
                            </div>
                        </div>
                        <div className="space-y-2 w-full">
                            <Label>Widget Position</Label>
                            <Select value={theme.position} onValueChange={(v: ChatbotPosition) => onChange({ ...theme, position: v })}>
                                <SelectTrigger aria-label="Widget position" className="h-9 w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {positions.map((p) => (
                                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </CardContent>
                </Card>

                {/* Launcher Button Customization */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <MousePointerClick className="w-4 h-4 text-primary" />
                            Launcher Button
                        </CardTitle>
                        <CardDescription className="text-muted-foreground">Customize the floating button that opens your chatbot</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Button Color</Label>
                                <div className="flex items-center gap-2">
                                    <input type="color" aria-label="Launcher button colour" value={launcher.backgroundColor} onChange={(e) => onChange({ ...theme, launcher: { ...launcher, backgroundColor: e.target.value } })} className="w-10 h-10 cursor-pointer shrink-0" />
                                    <Input aria-label="Launcher button colour (hex)" value={launcher.backgroundColor} onChange={(e) => onChange({ ...theme, launcher: { ...launcher, backgroundColor: e.target.value } })} className="font-mono text-muted-foreground h-10" />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Roundness: {launcher.borderRadius}%</Label>
                                <div className='h-10 flex'>
                                    <Slider aria-label="Launcher roundness" value={[launcher.borderRadius]} onValueChange={([v]: number[]) => onChange({ ...theme, launcher: { ...launcher, borderRadius: v } })} min={0} max={50} step={5} />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Icon Style</Label>
                            <div className="flex flex-wrap gap-2">
                                {launcherIcons.map((item) => (
                                    <button key={item.value} onClick={() => onChange({ ...theme, launcher: { ...launcher, icon: item.value, logoUrl: '' } })} className={`flex cursor-pointer items-center gap-1.5 px-3 py-2 rounded-lg border text-xs transition-all ${launcher.icon === item.value && !launcher.logoUrl ? 'border-orange-500 bg-orange-500/10 text-orange-500' : 'border-border text-muted-foreground bg-muted hover:border-border/50'}`}>
                                        {item.icon}
                                        <span className="hidden sm:inline">{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className='flex w-full'>

                            <div className="space-y-2 w-full">
                                <Label>Or Upload Custom Icon</Label>
                                <div className="flex items-center gap-3 flex-wrap">
                                    {launcherLogoPreview && (
                                        // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL
                                        <img src={launcherLogoPreview} alt="Launcher" className="w-10 h-10 object-contain" />
                                    )}
                                    <label className="cursor-pointer">
                                        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml" onChange={handleLauncherLogoUpload} className="hidden" />
                                        <Button className='bg-muted text-muted-foreground' asChild>
                                            <span><Upload className="w-3.5 h-3.5 mr-1" /> Upload</span>
                                        </Button>
                                    </label>
                                    {launcherLogoPreview && (
                                        <Button className='text-red-600 dark:text-red-300 hover:text-red-500 hover:underline cursor-pointer' onClick={() => onChange({ ...theme, launcher: { ...launcher, logoUrl: '' } })}>
                                            Remove
                                        </Button>
                                    )}
                                </div>
                            </div>


                            <div className="space-y-2 w-full">
                                <Label>Size: <span className="text-orange-600">{launcher.size}px</span></Label>
                                <div className='h-8 flex'>
                                    <Slider aria-label="Launcher size" value={[launcher.size]} onValueChange={([v]: number[]) => onChange({ ...theme, launcher: { ...launcher, size: v } })} min={40} max={72} step={4} />
                                </div>
                            </div>


                        </div>
                        <div className="space-y-2 w-full">
                            <Label>Padding: <span className="text-orange-600">{launcher.padding ?? 12}px</span></Label>
                            <div className='h-8 flex'>
                                <Slider aria-label="Launcher padding" value={[launcher.padding ?? 12]} onValueChange={([v]) => onChange({ ...theme, launcher: { ...launcher, padding: v } })} min={4} max={18} step={2} />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Live Preview */}
            <div className="lg:sticky lg:top-6 self-start">
                <Card className="overflow-hidden">
                    <CardHeader>
                        <CardTitle className="text-sm flex items-center gap-3"><div className='w-2 h-2 bg-green-500 rounded-full' />Live Preview</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <ChatPreview theme={theme} botName={botName} />
                    </CardContent>
                </Card>
            </div>

        </div>
    );
}