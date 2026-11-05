"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type ConfirmDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: React.ReactNode;
    confirmLabel?: string;
    /** May be async; the dialog shows a spinner and stays open until it settles. */
    onConfirm: () => unknown | Promise<unknown>;
    destructive?: boolean;
};

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Delete", onConfirm, destructive = true }: ConfirmDialogProps) {

    const [busy, setBusy] = useState(false);

    const handleConfirm = async () => {
        setBusy(true);
        try {
            await onConfirm();
            onOpenChange(false);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-gray-100">{title}</DialogTitle>
                    <DialogDescription className="text-gray-400">{description}</DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2 sm:gap-2">
                    <Button disabled={busy} className="bg-gray-700 text-white hover:bg-gray-800 cursor-pointer" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button disabled={busy} className={`${destructive ? "bg-red-600 hover:bg-red-700" : "bg-orange-500 hover:bg-orange-600"} text-white cursor-pointer`} onClick={handleConfirm}>
                        {busy && <LoaderCircle className="w-4 h-4 mr-2 animate-spin" />}
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
