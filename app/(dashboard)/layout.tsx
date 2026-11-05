import { WorkspaceProvider } from "@/store/WorkspaceContext";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return <WorkspaceProvider>{children}</WorkspaceProvider>;
}
