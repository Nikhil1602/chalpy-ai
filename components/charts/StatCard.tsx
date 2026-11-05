import { motion } from 'motion/react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { StatCardProps } from '@/types';

export default function StatCard({ title, value, change, changeType = 'neutral', icon: Icon, index = 0, loading = false }: StatCardProps & { loading?: boolean }) {

    const changeColors = {
        positive: 'text-emerald-600 dark:text-emerald-400',
        negative: 'text-red-600 dark:text-red-400',
        neutral: 'text-muted-foreground',
    };

    return (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: index * 0.05 }}>
            <Card className="h-full py-5">
                <CardContent className="px-5">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-sm text-muted-foreground mb-1">{title}</p>
                            {loading
                                ? <Skeleton className="h-9 w-16 bg-muted" />
                                : <p className="text-3xl font-bold text-foreground tabular-nums">{value}</p>}
                            {change && !loading && (
                                <p className={cn('text-xs mt-1.5', changeColors[changeType])}>{change}</p>
                            )}
                        </div>
                        <div className="w-11 h-11 shrink-0 rounded-xl bg-orange-500/15 flex items-center justify-center">
                            <Icon className="w-5 h-5 text-orange-500" />
                        </div>
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    );
}
