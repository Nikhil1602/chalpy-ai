import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { PageHeaderProps } from '@/types';
import { Button } from '../ui/button';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function PageHeader({ title, description, children, className, back = false }: PageHeaderProps) {

    const router = useRouter();

    if (back) {

        return (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className={cn('flex flex-wrap items-center justify-between gap-4 mb-6 sm:mb-8', className)}>
                <div className='flex items-center gap-3 min-w-0'>
                    <Button aria-label="Go back" onClick={() => router.back()} className='bg-secondary cursor-pointer hover:bg-secondary/80 text-secondary-foreground shrink-0' size="icon">
                        <ArrowLeft className="w-5 h-5" />
                    </Button>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-foreground">{title}</h1>
                        {description && (<p className="text-muted-foreground text-sm">{description}</p>)}
                    </div>
                </div>
                {children && <div className="flex flex-wrap items-center gap-2 sm:gap-3">{children}</div>}
            </motion.div>
        );

    }

    return (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className={cn('flex flex-wrap items-center justify-between gap-4 mb-6 sm:mb-8', className)}>
            <div>
                <h1 className="text-xl sm:text-2xl font-bold text-foreground">{title}</h1>
                {description && (<p className="text-muted-foreground mt-1">{description}</p>)}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2 sm:gap-3">{children}</div>}
        </motion.div>
    );

}