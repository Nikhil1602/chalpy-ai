"use client";

import { useId } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useIsDark } from '@/components/layout/ThemeToggle';
import { MetricChartProps } from '@/types';

export default function MetricChart({ title, data, type = 'area', color = '#f97316', emptyText = 'No data yet', loading = false }: MetricChartProps) {

    const isDark = useIsDark();
    const gradientId = `grad-${useId().replace(/:/g, '')}`;

    // Recharts draws SVG attributes, which can't read CSS variables, so pick theme colours here.
    const axis = isDark ? '#94a3b8' : '#64748b';
    const grid = isDark ? 'rgba(148,163,184,0.15)' : 'rgba(100,116,139,0.18)';
    const tooltip = {
        contentStyle: { backgroundColor: isDark ? '#1e2330' : '#ffffff', border: `1px solid ${isDark ? '#2d3342' : '#e2e8f0'}`, borderRadius: 8, fontSize: 12 },
        labelStyle: { color: isDark ? '#f1f5f9' : '#0f172a', fontWeight: 600 },
        itemStyle: { color: isDark ? '#e2e8f0' : '#334155' },
    };

    const isEmpty = data.every(d => d.value === 0);

    return (
        <Card className="gap-2">
            <CardHeader className="pb-0">
                <CardTitle className="text-base font-medium">{title}</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="h-[200px] relative">
                    {loading ? (
                        <Skeleton className="h-full w-full bg-muted" />
                    ) : (
                        <>
                            <ResponsiveContainer width="100%" height="100%">
                                {type === 'area' ? (
                                    <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
                                        <defs>
                                            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                                                <stop offset="100%" stopColor={color} stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                                        <XAxis dataKey="date" tick={{ fontSize: 12, fill: axis }} axisLine={false} tickLine={false} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axis }} axisLine={false} tickLine={false} />
                                        <Tooltip {...tooltip} />
                                        <Area type="monotone" dataKey="value" name="Messages" stroke={color} strokeWidth={2} fill={`url(#${gradientId})`} />
                                    </AreaChart>
                                ) : (
                                    <BarChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                                        <XAxis dataKey="date" tick={{ fontSize: 12, fill: axis }} axisLine={false} tickLine={false} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axis }} axisLine={false} tickLine={false} />
                                        <Tooltip cursor={{ fill: grid }} {...tooltip} />
                                        <Bar dataKey="value" name="Conversations" fill={color} radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                )}
                            </ResponsiveContainer>
                            {isEmpty && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground bg-card/70">
                                    <BarChart3 className="h-6 w-6 opacity-60" />
                                    {emptyText}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </CardContent>
        </Card>
    );

}
