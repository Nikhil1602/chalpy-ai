import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import AppSidebar from "@/components/layout/AppSidebar";

export default function SidebarContainer({ children }: Readonly<{ children: React.ReactNode }>) {

    return (
        <SidebarProvider>
            <AppSidebar />
            {/* min-w-0 lets wide children (code blocks, step bars) scroll instead of stretching the page */}
            <main className="flex-1 min-w-0 p-3 sm:p-4">
                <SidebarTrigger className="h-9 w-9" aria-label="Toggle sidebar" />
                <div className="p-1 sm:p-2 mt-4 sm:mt-8">
                    {children}
                </div>
            </main>
        </SidebarProvider>
    );

}