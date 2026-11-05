import { cookies } from "next/headers";
import { WorkspaceProvider } from "@/store/WorkspaceContext";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/layout/AppSidebar";

/*
  One sidebar for the whole dashboard. It lives in the layout, so it stays mounted (no flash or
  scroll reset) when moving between pages. The open/collapsed state is remembered in a cookie.
*/
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {

    const sidebarCookie = (await cookies()).get("sidebar_state")?.value;

    return (
        <WorkspaceProvider>
            <SidebarProvider defaultOpen={sidebarCookie !== "false"}>
                <AppSidebar />
                {children}
            </SidebarProvider>
        </WorkspaceProvider>
    );
}
