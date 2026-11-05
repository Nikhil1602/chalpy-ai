"use client"

import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from "@/components/ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Separator } from '@/components/ui/separator';
import { usePathname } from 'next/navigation';
import { useSession } from "next-auth/react";
import { ChevronsUpDown, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useWorkspace } from "@/store/WorkspaceContext";
import { useAuth } from "@/store/AuthContext";
import { menuItems } from "@/lib/constants";

function initials(name?: string | null, email?: string | null) {
    const source = name?.trim() || email || "?";
    return source.split(/\s+/).map(p => p[0]).join("").slice(0, 2).toUpperCase();
}

export default function AppSidebar() {

    const pathname = usePathname();
    const { currentWorkspace } = useWorkspace();
    const { data: session } = useSession();
    const { logout } = useAuth();
    const user = session?.user;

    return (
        <Sidebar collapsible='icon' className="group">
            <SidebarContent>

                <div className="p-2 py-5 flex items-center transition-all">
                    <Link href="/dashboard" className='w-full flex gap-4 items-center'>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/logo.png" alt="Chalpy AI" width={30} height={30} />
                        <span className="text-orange-500 font-medium text-sm group-data-[collapsible=icon]:hidden truncate">
                            Chalpy AI
                        </span>
                    </Link>
                </div>

                <Separator className="bg-gray-800" />

                <div className="my-1 px-4 group-data-[collapsible=icon]:hidden">
                    <div className="text-xs text-gray-500">Workspace</div>
                    <div className="text-sm text-gray-300 mt-1 truncate" title={currentWorkspace?.name}>{currentWorkspace?.name ?? "…"}</div>
                </div>

                <Separator className="bg-gray-800 group-data-[collapsible=icon]:hidden" />

                <SidebarGroup>

                    <SidebarGroupLabel className="text-gray-500">Navigation</SidebarGroupLabel>

                    <SidebarGroupContent>
                        <SidebarMenu>

                            {menuItems.map((item) => {

                                const isActive = pathname === item.href || pathname.startsWith(item.href + "/");

                                return (
                                    <SidebarMenuItem key={item.id} data-active={isActive}>
                                        <SidebarMenuButton asChild tooltip={item.title} isActive={isActive} className="data-[active=true]:bg-orange-500/10 data-[active=true]:text-orange-500 transition-colors">
                                            <Link href={item.href}>
                                                <item.icon className="w-4 h-4" />
                                                <span>{item.title}</span>
                                            </Link>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                )
                            })}

                        </SidebarMenu>
                    </SidebarGroupContent>

                </SidebarGroup>

            </SidebarContent>

            <SidebarFooter>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <SidebarMenuButton size="lg" tooltip="Account" className="cursor-pointer data-[state=open]:bg-gray-800">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-orange-500/20 text-xs font-semibold text-orange-400">
                                        {user?.image
                                            // eslint-disable-next-line @next/next/no-img-element
                                            ? <img src={user.image} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                                            : initials(user?.name, user?.email)}
                                    </span>
                                    <span className="grid flex-1 text-left leading-tight min-w-0">
                                        <span className="truncate text-sm font-medium text-gray-200">{user?.name || "Account"}</span>
                                        <span className="truncate text-xs text-gray-500">{user?.email}</span>
                                    </span>
                                    <ChevronsUpDown className="ml-auto h-4 w-4 text-gray-500" />
                                </SidebarMenuButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent side="top" align="start" className="w-56 bg-gray-900 border-gray-800">
                                <DropdownMenuLabel className="text-xs font-normal text-gray-500 truncate">{user?.email}</DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-gray-800" />
                                <DropdownMenuItem asChild className="cursor-pointer text-gray-300 focus:bg-gray-800">
                                    <Link href="/settings"><Settings className="mr-2 h-4 w-4" /> Settings</Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => logout()} className="cursor-pointer text-red-400 focus:bg-red-500/10 focus:text-red-300">
                                    <LogOut className="mr-2 h-4 w-4" /> Sign out
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarFooter>
        </Sidebar>
    );

}
